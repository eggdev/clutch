// Activity terrain: a week of hourly activity as a 3D terrain on a canvas. Drag
// to turn it, pinch, wheel (with the canvas focused) or the buttons to zoom,
// click a column to fly in to that hour, or flatten the terrain into a heatmap.
// Keyboard: arrows move the highlighted hour, Shift and arrows turn, plus and
// minus zoom, Enter flies in, Escape shows the whole week. The projection is
// our own (see `_charts-3d.ts`); the table under the canvas is the plain-text
// version of the same numbers.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Icon, ArrowUp } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  clamp,
  HEAT_CSS,
  HEAT_STOPS,
  inPolygon,
  makeProjector,
  mixRgb,
  ramp,
  rgba,
  rotateNormal,
  type RGB,
  shade,
  Stage,
  StageCanvas,
  type Vec3,
  type View,
  ZoomControls
} from "./_charts-3d"
import { DAY_SHORT, DAYS, type Figure, type FigureId, figureIds, figures, hourLabel, isOpen, OPEN } from "./_terrain-data"
import { fmtInt, fmtPct, RangePicker } from "./_metrics"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Geometry
// -----------------------------------------------------------------------------

/** World x of an hour (the axis runs 0 to 23, centered) and z of a day (Monday at the back). */
const wx = (hour: number) => hour - 11.5
const wz = (day: number) => day - 3
const HEIGHT = 6.6
const SIZE = 0.72
const DIST = 60

const HEAT_VIEW: View = { yaw: 0, pitch: Math.PI / 2, zoom: 1, x: 0, y: 0 }
const TERRAIN_VIEW: View = { yaw: 0.74, pitch: 0.52, zoom: 1, x: 0, y: 0 }
const FLY_ZOOM = 3.4

interface Cell {
  readonly day: number
  readonly hour: number
  readonly value: number
  readonly n: number
  readonly color: RGB
}

const cellsOf = (figure: Figure): ReadonlyArray<Cell> => {
  const out: Cell[] = []
  figure.grid.forEach((row, day) => {
    row.forEach((value, hour) => {
      if (isOpen(day, hour)) out.push({ day, hour, value, n: value / figure.max, color: ramp(HEAT_STOPS, Math.pow(value / figure.max, 0.8)) })
    })
  })
  return out
}

const LIGHT: Vec3 = (() => {
  const l = Math.hypot(-0.5, 0.75, 0.45)
  return [-0.5 / l, 0.75 / l, 0.45 / l]
})()

/** Faces of a column: the outward normal, and the four corners as (x side, y level, z side) picks. */
const FACES: ReadonlyArray<{ readonly n: Vec3; readonly pts: ReadonlyArray<readonly [number, number, number]> }> = [
  { n: [0, 1, 0], pts: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
  { n: [1, 0, 0], pts: [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [-1, 0, 0], pts: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 0, 1], pts: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], pts: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]] }
]

// -----------------------------------------------------------------------------
// Messages
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  SetMode: { mode: Schema.String },
  SetFigure: { figure: Schema.String },
  /** The hour under the pointer or the keyboard, as `day,hour`; empty for none. */
  Highlight: { cell: Schema.String },
  FlyIn: { cell: Schema.String },
  Reset: {},
  Zoom: { dir: Schema.String }
})

const cellKey = (day: number, hour: number) => `${day},${hour}`
const parseCell = (cell: string): { day: number; hour: number } | null => {
  if (cell === "") return null
  const [d, h] = cell.split(",").map(Number)
  return d === undefined || h === undefined ? null : { day: d, hour: h }
}

// -----------------------------------------------------------------------------
// The canvas
// -----------------------------------------------------------------------------

interface TerrainArgs {
  readonly figure: string
  readonly mode: string
  readonly cell: string
  readonly flown: boolean
  readonly seq: number
  readonly cmd: string
}

interface Hit {
  readonly day: number
  readonly hour: number
  readonly polys: ReadonlyArray<ReadonlyArray<readonly [number, number]>>
}

const TerrainMount = Mount.makeStream(
  "ActivityTerrainCanvas",
  {
    args: {
      figure: Schema.String,
      mode: Schema.String,
      cell: Schema.String,
      flown: Schema.Boolean,
      seq: Schema.Number,
      cmd: Schema.String
    }
  },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLCanvasElement)) return
        let cur: TerrainArgs = first
        let figure = figures[first.figure as FigureId]
        let cells = cellsOf(figure)
        let flatTarget = first.mode === "heatmap" ? 1 : 0
        let flat = flatTarget
        let hits: Hit[] = []
        let hover = ""
        const send = (m: typeof Message.Type) => Queue.offerUnsafe(queue, m)

        const flyTo = (stage: Stage, cell: string) => {
          const c = parseCell(cell)
          if (c === null) return
          stage.go({ zoom: FLY_ZOOM, x: wx(c.hour), y: wz(c.day) })
        }

        const stage = yield* Effect.acquireRelease(
          Effect.sync(
            () =>
              new Stage({
                canvas: node,
                view: first.mode === "heatmap" ? HEAT_VIEW : TERRAIN_VIEW,
                zoomRange: [0.5, 7],
                pitchRange: [0.12, Math.PI / 2],
                canRotate: () => cur.mode !== "heatmap",
                busy: () => Math.abs(flatTarget - flat) > 0.002,
                onHover: (x, y) => {
                  const hit = x === null ? null : pick(x, y)
                  const key = hit === null ? "" : cellKey(hit.day, hit.hour)
                  if (key === hover) return
                  hover = key
                  send(Message.Highlight({ cell: key }))
                },
                onClick: (x, y) => {
                  const hit = pick(x, y)
                  if (hit === null) {
                    if (cur.flown) send(Message.Reset())
                    return
                  }
                  const key = cellKey(hit.day, hit.hour)
                  send(cur.mode === "heatmap" ? Message.Highlight({ cell: key }) : Message.FlyIn({ cell: key }))
                },
                onKey: (e) => {
                  if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return false
                  if (e.key === "Escape") {
                    send(Message.Reset())
                    return true
                  }
                  const at = parseCell(cur.cell) ?? { day: 0, hour: figure.peakHour }
                  if (e.key === "Enter" || e.key === " ") {
                    const key = cellKey(at.day, at.hour)
                    send(cur.mode === "heatmap" ? Message.Highlight({ cell: key }) : Message.FlyIn({ cell: key }))
                    return true
                  }
                  let { day, hour } = at
                  if (parseCell(cur.cell) === null && e.key.startsWith("Arrow")) {
                    // The first arrow lands on the busiest hour.
                    const key = cellKey(day, hour)
                    send(cur.flown ? Message.FlyIn({ cell: key }) : Message.Highlight({ cell: key }))
                    return true
                  }
                  if (e.key === "ArrowLeft") hour -= 1
                  else if (e.key === "ArrowRight") hour += 1
                  else if (e.key === "ArrowUp") day -= 1
                  else if (e.key === "ArrowDown") day += 1
                  else return false
                  day = clamp(day, 0, 6)
                  hour = clamp(hour, OPEN[day]![0], OPEN[day]![1])
                  if (!isOpen(day, hour)) return true
                  const key = cellKey(day, hour)
                  send(cur.flown ? Message.FlyIn({ cell: key }) : Message.Highlight({ cell: key }))
                  return true
                },
                draw: (g, s, now, dt) => drawTerrain(g, s, dt),
                spin: () => 0
              })
          ),
          (s) => Effect.sync(() => s.dispose())
        )

        function pick(x: number, y: number): Hit | null {
          for (let i = hits.length - 1; i >= 0; i--) {
            const hit = hits[i]!
            if (hit.polys.some((poly) => inPolygon(x, y, poly))) return hit
          }
          return null
        }

        function drawTerrain(g: CanvasRenderingContext2D, s: Stage, dt: number) {
          const colors = s.colors
          const rate = s.reduced ? 1 : 1 - Math.exp(-6 * dt)
          flat += (flatTarget - flat) * rate
          if (Math.abs(flatTarget - flat) < 0.002) flat = flatTarget
          const unit = Math.min(s.width / 29, s.height / 13.5)
          const project = makeProjector(s.view, s.width / 2, s.height / 2 + 4, unit, DIST)
          const normals = FACES.map((f) => rotateNormal(f.n, s.view))
          const dim = cur.flown && cur.mode === "terrain"
          const sel = parseCell(cur.cell)

          // Far columns first.
          const order = cells.map((c) => ({ c, z: project(wx(c.hour), 0, wz(c.day)).depth })).sort((a, b) => a.z - b.z)

          hits = []
          const outline: Array<{ poly: ReadonlyArray<readonly [number, number]>; bold: boolean }> = []
          const label = cssFont()
          g.lineJoin = "round"
          for (const { c } of order) {
            const hgt = (0.06 + HEIGHT * c.n) * (1 - flat)
            const x0 = wx(c.hour) - SIZE / 2
            const z0 = wz(c.day) - SIZE / 2
            const isSel = sel !== null && sel.day === c.day && sel.hour === c.hour
            const polys: Array<Array<readonly [number, number]>> = []
            const base = dim && !isSel ? mixRgb(c.color, [16, 17, 20], 0.74) : c.color
            FACES.forEach((f, fi) => {
              const n = normals[fi]!
              if (fi > 0 && hgt < 0.03) return
              if (n[2] <= 0.001) return
              const pts = f.pts.map(([px, py, pz]) => project(x0 + px * SIZE, py * hgt, z0 + pz * SIZE))
              const poly = pts.map((p) => [p.sx, p.sy] as const)
              polys.push(poly)
              const lit = fi === 0 ? 0.9 + 0.1 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) : 0.55 + 0.42 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])
              g.beginPath()
              poly.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py)))
              g.closePath()
              g.fillStyle = rgba(shade(base, lit))
              g.fill()
              if (fi === 0 && (isSel || (hover !== "" && hover === cellKey(c.day, c.hour)))) outline.push({ poly, bold: isSel })
            })
            hits.push({ day: c.day, hour: c.hour, polys })
          }

          g.strokeStyle = colors.foreground
          for (const { poly, bold } of outline) {
            g.lineWidth = bold ? 2 : 1.5
            g.beginPath()
            poly.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py)))
            g.closePath()
            g.stroke()
          }

          // Axis labels at the foot of the grid.
          g.font = label
          g.fillStyle = colors.muted
          g.globalAlpha = dim ? 0.4 : 1
          g.textBaseline = "middle"
          g.textAlign = "right"
          DAY_SHORT.forEach((name, d) => {
            const p = project(wx(-1.4), 0, wz(d))
            g.fillText(name, p.sx, p.sy)
          })
          g.textAlign = "center"
          for (const h of [0, 6, 12, 18, 23]) {
            const p = project(wx(h), 0, wz(6) + 1.9)
            g.fillText(hourLabel(h), p.sx, p.sy)
          }
          g.globalAlpha = 1
        }

        const cssFont = () => "400 14px Inter Variable, Inter, system-ui, sans-serif"

        const apply = (next: TerrainArgs) => {
          const prev = cur
          cur = next
          if (next.figure !== prev.figure) {
            figure = figures[next.figure as FigureId]
            cells = cellsOf(figure)
          }
          if (next.mode !== prev.mode) {
            flatTarget = next.mode === "heatmap" ? 1 : 0
            stage.go(next.mode === "heatmap" ? HEAT_VIEW : TERRAIN_VIEW)
          }
          if (next.flown !== prev.flown || (next.flown && next.cell !== prev.cell)) {
            if (next.flown) flyTo(stage, next.cell)
            else stage.go({ zoom: 1, x: 0, y: 0 })
          }
          if (next.seq !== prev.seq) {
            if (next.cmd === "zoom-in") stage.zoomBy(1.3)
            else if (next.cmd === "zoom-out") stage.zoomBy(1 / 1.3)
            else if (next.cmd === "reset") stage.go(next.mode === "heatmap" ? HEAT_VIEW : TERRAIN_VIEW)
          }
          stage.requestDraw()
        }
        if (first.flown) flyTo(stage, first.cell)
        stage.requestDraw()
        yield* Stream.runForEach(changes, (next) => Effect.sync(() => apply(next)))
      })
    )
)

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const GOOD = "text-[oklch(0.8_0.13_152)]"
const BAD = "text-[oklch(0.8_0.12_45)]"

export const ActivityTerrain = Html.component({
  name: "ActivityTerrain",
  model: Schema.Struct({
    mode: Schema.String,
    figure: Schema.String,
    cell: Schema.String,
    flown: Schema.Boolean,
    seq: Schema.Number,
    cmd: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ mode: "terrain", figure: "bookings", cell: "", flown: false, seq: 0, cmd: "" }),
  update: {
    SetMode: ($, { mode }) => $.evolve({ mode, ...(mode === "heatmap" ? { flown: false } : {}) }),
    SetFigure: ($, { figure }) => $.evolve({ figure }),
    Highlight: ($, { cell }) => ($.model.flown && cell === "" ? $.model : $.evolve({ cell })),
    FlyIn: ($, { cell }) => ($.model.mode === "heatmap" ? $.evolve({ cell }) : $.evolve({ cell, flown: true })),
    Reset: ($) => $.evolve({ cell: "", flown: false, cmd: "reset", seq: $.model.seq + 1 }),
    Zoom: ($, { dir }) => $.evolve({ cmd: dir === "in" ? "zoom-in" : "zoom-out", seq: $.model.seq + 1 })
  },
  view: (h, model) => {
    const figure = figures[model.figure as FigureId]
    const sel = parseCell(model.cell)
    const peak = `${hourLabel(figure.peakHour)} to ${hourLabel(figure.peakHour + 1)}`
    const day = DAYS[figure.busiestDay]!
    const status =
      sel !== null
        ? `${DAYS[sel.day]}, ${hourLabel(sel.hour)}: ${fmtInt(figure.grid[sel.day]![sel.hour]!)} ${figure.noun}.`
        : `Showing the whole week of ${figure.noun}.`

    const stat = (id: string, label: string, ...value: unknown[]) =>
      h.div
        .key(id)
        .attr("class", cn("flex flex-col gap-1 px-5 py-4", id !== "busiest" && "border-r border-border"))
        .children(
          h.span.attr("class", "text-sm leading-5 text-muted-foreground").children(label),
          h.div.attr("class", "flex items-baseline gap-2").children(...(value as any[]))
        )

    return h.section
      .attr("class", "w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .attr("aria-labelledby", "activity-terrain-title")
      .children(
        h.header
          .attr("class", "flex items-start justify-between gap-6 px-5 pt-5")
          .children(
            h.div
              .attr("class", "min-w-0")
              .children(
                h.h2.attr("id", "activity-terrain-title").attr("class", "text-base font-semibold leading-6 text-foreground").children("When the clinics are busy"),
                h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("Week of 26 October 2026, every Fernhill clinic, hour by hour.")
              ),
            RangePicker(h, {
              key: "activity-terrain-view",
              label: "View",
              options: [
                { value: "terrain", label: "Terrain" },
                { value: "heatmap", label: "Heatmap" }
              ],
              value: model.mode,
              onChange: (mode) => Message.SetMode({ mode })
            })
          ),
        h.div
          .attr("class", "flex items-center justify-between gap-4 px-6 pt-5")
          .children(
            RangePicker(h, {
              key: "activity-terrain-figure",
              label: "Figure",
              options: figureIds.map((id) => ({ value: id, label: figures[id].label })),
              value: model.figure,
              onChange: (value) => Message.SetFigure({ figure: value })
            }),
            h.div
              .attr("class", "flex items-center gap-2 text-xs text-muted-foreground")
              .attr("aria-hidden", "true")
              .children(
                "Fewer",
                ...HEAT_CSS.map((color, i) =>
                  h.span.key(`legend-${i}`).attr("class", "size-3 rounded-[0.25rem]").style({ background: color })
                ),
                "More"
              )
          ),
        h.div
          .attr("class", "relative mx-5 mt-2 h-[33rem]")
          .children(
            StageCanvas(h, {
              label: `${figure.label} by day and hour. Arrows move the highlighted hour, Shift and arrows turn, plus and minus zoom, Enter flies in, Escape shows the whole week.`
            }).onMount(
              TerrainMount({
                figure: model.figure,
                mode: model.mode,
                cell: model.cell,
                flown: model.flown,
                seq: model.seq,
                cmd: model.cmd
              })
            ),
            h.p
              .attr("class", "pointer-events-none absolute bottom-1 left-1 text-[0.6875rem] leading-4 text-muted-foreground")
              .children("Drag to turn, pinch to zoom, click a column to fly in."),
            ZoomControls(h, {
              zoomOut: Message.Zoom({ dir: "out" }),
              zoomIn: Message.Zoom({ dir: "in" }),
              fit: Message.Reset(),
              fitLabel: "Show the whole week",
              className: "absolute bottom-0 right-0"
            })
          ),
        h.p
          .attr("class", "mx-5 mt-4 pb-4 text-sm leading-5 text-muted-foreground")
          .attr("role", "status")
          .children(status),
        h.table
          .attr("class", "sr-only")
          .children(
            h.caption.children(`${figure.label} by day, ${fmtInt(figure.total)} in total`),
            h.thead.children(h.tr.children(h.th.attr("scope", "col").children("Day"), h.th.attr("scope", "col").children("Total"), h.th.attr("scope", "col").children("Busiest hour"))),
            h.tbody.children(
              ...DAYS.map((name, d) =>
                h.tr
                  .key(name)
                  .children(
                    h.th.attr("scope", "row").children(name),
                    h.td.children(String(figure.dayTotals[d])),
                    h.td.children(`${hourLabel(figure.busiest[d]!.hour)}, ${figure.busiest[d]!.value}`)
                  )
              )
            )
          ),
        h.div
          .attr("class", "grid grid-cols-3 border-t border-border")
          .children(
            stat(
              "total",
              `${figure.label} this week`,
              h.span
                .attr("class", "text-[1.75rem] font-semibold leading-9 text-foreground")
                .children(RollingNumber(h, { key: "terrain-total", text: fmtInt(figure.total) })),
              h.span
                .attr("class", cn("inline-flex items-center gap-1 text-xs font-medium tabular-nums", figure.delta >= 0 ? GOOD : BAD))
                .children(
                  figure.delta >= 0
                    ? Icon(h, ArrowUp, { className: "size-3" })
                    : Icon(h, ArrowUp, { className: "size-3 rotate-180" }),
                  h.span.attr("class", "sr-only").children(figure.delta >= 0 ? "Up" : "Down"),
                  fmtPct(Math.abs(figure.delta), 1)
                )
            ),
            stat(
              "peak",
              "Peak hour",
              h.span
                .attr("class", "text-[1.5rem] font-semibold leading-9 text-foreground")
                .children(RollingNumber(h, { key: "terrain-peak", text: peak }))
            ),
            stat(
              "busiest",
              "Busiest day",
              h.span.attr("class", "text-[1.5rem] font-semibold leading-9 text-foreground").children(day),
              h.span.attr("class", "text-xs text-muted-foreground").children(`${fmtInt(figure.dayTotals[figure.busiestDay]!)} ${figure.noun}`)
            )
          )
      )
  }
})

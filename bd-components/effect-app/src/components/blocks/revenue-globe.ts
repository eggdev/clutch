// Revenue globe: payments from 22 cities arriving at one head office, on a dotted
// globe drawn on a canvas. Drag to turn it, the buttons, a pinch or ctrl and the
// wheel to zoom, click a city (or its name in the list) to turn to it. Arrows turn
// it from the keyboard, plus and minus zoom, Escape clears the chosen city. The
// globe turns on its own until you pick a city, press pause, or ask for less
// motion. "Replay today" runs the day from 00:00 at an hour a second.
//
// The projection is our own (see `_charts-3d.ts`); the lists beside the globe are
// the plain-text version of the same numbers. The land is a rough hand-drawn
// outline in `_globe-data.ts`; the cities and payments are made up.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { define, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import PauseNode from "lucide/dist/esm/icons/pause.js"
import PlayNode from "lucide/dist/esm/icons/play.js"
import RotateCwNode from "lucide/dist/esm/icons/rotate-cw.js"
import { angleDelta, clamp, hex, type RGB, rgba, rotate, Stage, StageCanvas, type Vec3, ZoomControls } from "./_charts-3d"
import { cities, clock, HEAD_OFFICE, hourly, landDots, NOW, payments, REGIONS, tally, unit } from "./_globe-data"
import { fmtInt } from "./_metrics"
import { RollingNumber } from "./_roll"

const PlayIcon = define("play", PlayNode)
const PauseIcon = define("pause", PauseNode)
const ReplayIcon = define("rotate-cw", RotateCwNode)

const usd = (n: number) => `$${fmtInt(n)}`
const REGION_RGB = Object.fromEntries(Object.entries(REGIONS).map(([k, v]) => [k, hex(v.color)])) as Record<string, RGB>

const HOME = { yaw: -0.05, pitch: 0.5, zoom: 1, x: 0, y: 0 }
const FOCUS_ZOOM = 1.35
const SPIN = 0.13
const ARC_MS = 1500

const Message = UiSchema.TaggedEnum({
  Select: { city: Schema.String },
  Replay: {},
  Clock: { t: Schema.Number },
  ReplayEnded: {},
  Seek: { to: Schema.Number },
  ToggleSpin: {},
  Zoom: { dir: Schema.String },
  Reset: {}
})

const cityIndex = (name: string) => cities.findIndex((c) => c.name === name)
const HQ = unit(HEAD_OFFICE.lon, HEAD_OFFICE.lat)

// -----------------------------------------------------------------------------
// The canvas
// -----------------------------------------------------------------------------

interface GlobeArgs {
  readonly city: string
  readonly spin: boolean
  readonly t: number
  readonly replaying: boolean
  readonly replaySeq: number
  readonly seq: number
  readonly cmd: string
}

interface Arc {
  readonly from: Vec3
  readonly color: RGB
  readonly start: number
}

const slerp = (a: Vec3, b: Vec3, s: number): Vec3 => {
  const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)
  const w = Math.acos(dot)
  if (w < 1e-4) return a
  const sa = Math.sin((1 - s) * w) / Math.sin(w)
  const sb = Math.sin(s * w) / Math.sin(w)
  return [a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb, a[2] * sa + b[2] * sb]
}

const GlobeMount = Mount.makeStream(
  "RevenueGlobeCanvas",
  {
    args: {
      city: Schema.String,
      spin: Schema.Boolean,
      t: Schema.Number,
      replaying: Schema.Boolean,
      replaySeq: Schema.Number,
      seq: Schema.Number,
      cmd: Schema.String
    }
  },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLCanvasElement)) return
        let cur: GlobeArgs = first
        let totals = tally(first.t)
        let hover = -1
        const send = (m: typeof Message.Type) => Queue.offerUnsafe(queue, m)
        const dots = landDots(1.7)
        const arcs: Arc[] = []
        const pending: Array<{ readonly at: number; readonly arc: Arc }> = []
        let ripples: number[] = []
        const landed = new WeakSet<Arc>()
        // Cities as last drawn: screen position, for hit tests.
        let spots: Array<{ readonly i: number; readonly x: number; readonly y: number }> = []
        const replay = { on: false, t0: 0, pi: 0, sent: -99 }
        let tip: HTMLElement | null = null

        const spawn = (ci: number, now: number) => {
          const c = cities[ci]!
          arcs.push({ from: unit(c.lon, c.lat), color: REGION_RGB[c.region]!, start: now })
          if (arcs.length > 60) arcs.shift()
        }

        const showTip = (i: number, clientX: number, clientY: number) => {
          if (tip === null) {
            tip = document.createElement("div")
            tip.setAttribute("aria-hidden", "true")
            tip.style.cssText =
              "position:fixed;z-index:60;pointer-events:none;padding:8px 10px;border-radius:10px;font:12px/16px Inter Variable,Inter,system-ui,sans-serif;background:var(--popover);color:var(--popover-foreground);border:1px solid var(--border);box-shadow:0 8px 24px rgb(0 0 0 / 0.35);white-space:nowrap"
            document.body.append(tip)
          }
          const c = cities[i]!
          const local = clock(cur.t + c.offset * 60)
          const row = totals.byCity[i]!
          tip.innerHTML = `<div style="font-weight:600;margin-bottom:2px">${c.name}, ${local} there</div><div style="color:var(--muted-foreground)">Revenue today <span style="color:var(--foreground);font-variant-numeric:tabular-nums">${usd(row.revenue)}</span></div><div style="color:var(--muted-foreground)">Payments <span style="color:var(--foreground);font-variant-numeric:tabular-nums">${row.count}</span></div>`
          tip.style.left = `${clientX + 14}px`
          tip.style.top = `${clientY + 14}px`
        }
        const hideTip = () => {
          tip?.remove()
          tip = null
        }

        const pick = (x: number, y: number) => {
          let best = -1
          let bestD = 13
          for (const s of spots) {
            const d = Math.hypot(s.x - x, s.y - y)
            if (d < bestD) {
              best = s.i
              bestD = d
            }
          }
          return best
        }

        const focusOn = (stage: Stage, name: string) => {
          const ci = cityIndex(name)
          if (ci < 0) {
            stage.go({ zoom: 1 })
            return
          }
          const c = cities[ci]!
          const yaw = stage.target.yaw + angleDelta(stage.target.yaw, (-c.lon * Math.PI) / 180)
          stage.go({ yaw, pitch: (clamp(c.lat, -60, 60) * Math.PI) / 180, zoom: FOCUS_ZOOM })
        }

        const stage = yield* Effect.acquireRelease(
          Effect.sync(
            () =>
              new Stage({
                canvas: node,
                view: HOME,
                maxFps: 45,
                zoomRange: [0.8, 3],
                pitchRange: [-1.25, 1.25],
                spin: () => (cur.spin && cur.city === "" && hover < 0 ? SPIN : 0),
                busy: () => replay.on || arcs.length > 0 || pending.length > 0 || ripples.length > 0,
                onHover: (x, y) => {
                  const i = x === null ? -1 : pick(x, y)
                  if (i !== hover) {
                    hover = i
                    node.style.cursor = i >= 0 ? "pointer" : ""
                    stage.requestDraw()
                  }
                  if (i < 0) hideTip()
                  else {
                    const box = node.getBoundingClientRect()
                    showTip(i, box.left + (x ?? 0), box.top + y)
                  }
                },
                onClick: (x, y) => {
                  const i = pick(x, y)
                  if (i >= 0) send(Message.Select({ city: cities[i]!.name === cur.city ? "" : cities[i]!.name }))
                },
                onKey: (e) => {
                  if (e.altKey || e.ctrlKey || e.metaKey) return false
                  if (e.key === "Escape") {
                    send(Message.Select({ city: "" }))
                    return true
                  }
                  const step = e.shiftKey ? 0.28 : 0.14
                  if (e.key === "ArrowLeft") stage.turnBy(-step, 0)
                  else if (e.key === "ArrowRight") stage.turnBy(step, 0)
                  else if (e.key === "ArrowUp") stage.turnBy(0, step * 0.7)
                  else if (e.key === "ArrowDown") stage.turnBy(0, -step * 0.7)
                  else return false
                  return true
                },
                onDrag: (on) => {
                  if (on) hideTip()
                },
                draw: (g, s, now) => draw(g, s, now)
              })
          ),
          (s) =>
            Effect.sync(() => {
              hideTip()
              s.dispose()
            })
        )

        function draw(g: CanvasRenderingContext2D, s: Stage, now: number) {
          const reduced = s.reduced
          // The replay clock: an hour a second, from 00:00 to now.
          if (replay.on) {
            const t = ((now - replay.t0) / 1000) * 60
            while (replay.pi < payments.length && payments[replay.pi]!.at <= t) {
              if (!reduced) pending.push({ at: now, arc: { from: unit(cities[payments[replay.pi]!.city]!.lon, cities[payments[replay.pi]!.city]!.lat), color: REGION_RGB[cities[payments[replay.pi]!.city]!.region]!, start: now } })
              replay.pi++
            }
            if (t >= NOW) {
              replay.on = false
              send(Message.Clock({ t: NOW }))
              send(Message.ReplayEnded())
            } else if (Math.floor(t) - replay.sent >= 6) {
              replay.sent = Math.floor(t)
              send(Message.Clock({ t: replay.sent }))
            }
          }
          while (pending.length > 0 && pending[0]!.at <= now) {
            const p = pending.shift()!
            arcs.push({ ...p.arc, start: now })
            if (arcs.length > 60) arcs.shift()
          }

          const W = s.width
          const H = s.height
          const cx = W / 2
          const cy = H / 2
          const scale = Math.min(W, H) * 0.44 * s.view.zoom
          const { yaw, pitch } = s.view
          const proj = (p: Vec3, lift = 1) => {
            const [rx, ry, rz] = rotate(p[0] * lift, p[1] * lift, p[2] * lift, yaw, pitch)
            return { x: cx + rx * scale, y: cy - ry * scale, z: rz }
          }

          // The ocean disc.
          const grad = g.createRadialGradient(cx - scale * 0.3, cy - scale * 0.35, scale * 0.1, cx, cy, scale)
          grad.addColorStop(0, "rgb(30,38,50)")
          grad.addColorStop(1, "rgb(17,22,30)")
          g.fillStyle = grad
          g.beginPath()
          g.arc(cx, cy, scale, 0, Math.PI * 2)
          g.fill()
          g.strokeStyle = "rgba(150,180,230,0.14)"
          g.lineWidth = 1
          g.stroke()

          // A faint grid of latitude and longitude.
          g.strokeStyle = "rgba(180,200,240,0.05)"
          for (let lat = -60; lat <= 60; lat += 30) {
            g.beginPath()
            let pen = false
            for (let lon = -180; lon <= 180; lon += 6) {
              const p = proj(unit(lon, lat))
              if (p.z <= 0) {
                pen = false
                continue
              }
              if (pen) g.lineTo(p.x, p.y)
              else g.moveTo(p.x, p.y)
              pen = true
            }
            g.stroke()
          }
          for (let lon = -180; lon < 180; lon += 30) {
            g.beginPath()
            let pen = false
            for (let lat = -84; lat <= 84; lat += 6) {
              const p = proj(unit(lon, lat))
              if (p.z <= 0) {
                pen = false
                continue
              }
              if (pen) g.lineTo(p.x, p.y)
              else g.moveTo(p.x, p.y)
              pen = true
            }
            g.stroke()
          }

          // Land, as dots.
          const dotSize = Math.max(1.1, 1.5 * Math.min(s.view.zoom, 1.8))
          for (let i = 0; i < dots.length; i += 3) {
            const [rx, ry, rz] = rotate(dots[i]!, dots[i + 1]!, dots[i + 2]!, yaw, pitch)
            if (rz <= 0.03) continue
            g.fillStyle = `rgba(196,206,222,${(0.16 + 0.62 * Math.pow(rz, 0.7)).toFixed(3)})`
            g.fillRect(cx + rx * scale - dotSize / 2, cy - ry * scale - dotSize / 2, dotSize, dotSize)
          }

          // Payments in flight, from a city to the head office.
          const hq = proj(HQ)
          arcs.forEach((arc, ai) => {
            const age = (now - arc.start) / ARC_MS
            if (age >= 1.25) {
              arcs[ai] = { ...arc, start: -1e9 }
              return
            }
            const head = Math.min(1, age)
            const tail = Math.max(0, head - 0.4)
            g.lineWidth = 1.6
            g.lineCap = "round"
            let prev: { x: number; y: number; z: number } | null = null
            const steps = 18
            for (let k = 0; k <= steps; k++) {
              const sA = tail + ((head - tail) * k) / steps
              const p = proj(slerp(arc.from, HQ, sA), 1 + 0.16 * Math.sin(Math.PI * sA))
              if (prev !== null && p.z > 0 && prev.z > 0) {
                g.strokeStyle = rgba(arc.color, (k / steps) * 0.9 * (age > 1 ? 1 - (age - 1) / 0.25 : 1))
                g.beginPath()
                g.moveTo(prev.x, prev.y)
                g.lineTo(p.x, p.y)
                g.stroke()
              }
              prev = p
            }
            if (prev !== null && prev.z > 0 && age < 1) {
              g.fillStyle = rgba(arc.color, 1)
              g.beginPath()
              g.arc(prev.x, prev.y, 2.4, 0, Math.PI * 2)
              g.fill()
            }
            if (age >= 1 && !landed.has(arc)) {
              landed.add(arc)
              ripples.push(now)
            }
          })
          for (let i = arcs.length - 1; i >= 0; i--) if (arcs[i]!.start < -1e8) arcs.splice(i, 1)
          ripples = ripples.filter((t0) => now - t0 < 700)
          if (hq.z > 0) {
            for (const t0 of ripples) {
              const k = (now - t0) / 700
              g.strokeStyle = `rgba(255,255,255,${(0.5 * (1 - k)).toFixed(3)})`
              g.lineWidth = 1.5
              g.beginPath()
              g.arc(hq.x, hq.y, 5 + k * 16, 0, Math.PI * 2)
              g.stroke()
            }
          }

          // Cities, sized by what they have sent so far.
          const most = Math.max(1, ...totals.byCity.map((c) => c.revenue))
          spots = []
          const colors = s.colors
          cities.forEach((c, i) => {
            const p = proj(unit(c.lon, c.lat))
            if (p.z <= 0.04) return
            const sentSoFar = totals.byCity[i]!.revenue
            const r = 2.6 + 2.6 * Math.sqrt(sentSoFar / most)
            const chosen = cur.city === c.name
            const dim = cur.city !== "" && !chosen
            g.globalAlpha = dim ? 0.35 : 1
            g.fillStyle = rgba(REGION_RGB[c.region]!, 1)
            g.beginPath()
            g.arc(p.x, p.y, r, 0, Math.PI * 2)
            g.fill()
            if (chosen || hover === i) {
              g.strokeStyle = colors.foreground
              g.lineWidth = chosen ? 2 : 1.25
              g.beginPath()
              g.arc(p.x, p.y, r + 3.5, 0, Math.PI * 2)
              g.stroke()
            }
            if (chosen) {
              g.font = "500 13px Inter Variable, Inter, system-ui, sans-serif"
              g.fillStyle = colors.foreground
              g.textBaseline = "middle"
              g.textAlign = p.x > cx ? "right" : "left"
              g.fillText(c.name, p.x + (p.x > cx ? -(r + 9) : r + 9), p.y)
            }
            g.globalAlpha = 1
            spots.push({ i, x: p.x, y: p.y })
          })

          // The head office.
          if (hq.z > 0) {
            g.strokeStyle = "#fff"
            g.lineWidth = 2
            g.beginPath()
            g.arc(hq.x, hq.y, 6, 0, Math.PI * 2)
            g.stroke()
            g.fillStyle = "#fff"
            g.beginPath()
            g.arc(hq.x, hq.y, 2.2, 0, Math.PI * 2)
            g.fill()
          }
        }

        // Live: the last hour and a half of payments arrive once, a little apart.
        const settle = performance.now()
        if (!stage.reduced) {
          const recent = payments.filter((p) => p.at > NOW - 90)
          recent.forEach((p, k) =>
            pending.push({ at: settle + 250 + (k * 2600) / Math.max(1, recent.length), arc: { from: unit(cities[p.city]!.lon, cities[p.city]!.lat), color: REGION_RGB[cities[p.city]!.region]!, start: 0 } })
          )
        }

        const apply = (next: GlobeArgs) => {
          const prev = cur
          cur = next
          if (next.t !== prev.t) totals = tally(next.t)
          if (next.city !== prev.city) focusOn(stage, next.city)
          if (next.replaySeq !== prev.replaySeq) {
            replay.on = true
            replay.t0 = performance.now()
            replay.pi = 0
            replay.sent = -99
            arcs.length = 0
            pending.length = 0
          } else if (!next.replaying && replay.on) replay.on = false
          if (next.seq !== prev.seq) {
            if (next.cmd === "zoom-in") stage.zoomBy(1.3)
            else if (next.cmd === "zoom-out") stage.zoomBy(1 / 1.3)
            else if (next.cmd === "reset") {
              const yaw = stage.target.yaw + angleDelta(stage.target.yaw, HOME.yaw)
              stage.go({ yaw, pitch: HOME.pitch, zoom: 1 })
            }
          }
          stage.requestDraw()
        }
        if (first.city !== "") focusOn(stage, first.city)
        stage.requestDraw()
        yield* Stream.runForEach(changes, (next) => Effect.sync(() => apply(next)))
      })
    )
)

/** The slider thumb's name and value text, which the slider does not set itself. */
const Labels = behavior("RevenueGlobeLabels", { label: Schema.String, value: Schema.String }, ({ node, args }) => {
  const thumb = node.querySelector<HTMLElement>("[role=slider]")
  thumb?.setAttribute("aria-label", args.label)
  thumb?.setAttribute("aria-valuetext", args.value)
})

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

export const RevenueGlobe = Html.component({
  name: "RevenueGlobe",
  model: Schema.Struct({
    t: Schema.Number,
    replaying: Schema.Boolean,
    replaySeq: Schema.Number,
    spin: Schema.Boolean,
    city: Schema.String,
    seq: Schema.Number,
    cmd: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ t: NOW, replaying: false, replaySeq: 0, spin: true, city: "", seq: 0, cmd: "" }),
  update: {
    Select: ($, { city }) => $.evolve({ city }),
    Replay: ($) => $.evolve({ t: 0, replaying: true, replaySeq: $.model.replaySeq + 1 }),
    Clock: ($, { t }) => ($.model.replaying ? $.evolve({ t }) : $.model),
    ReplayEnded: ($) => $.evolve({ replaying: false, t: NOW }),
    Seek: ($, { to }) => $.evolve({ t: clamp(Math.round(to), 0, NOW), replaying: false }),
    ToggleSpin: ($) => $.evolve({ spin: !$.model.spin }),
    Zoom: ($, { dir }) => $.evolve({ cmd: dir === "in" ? "zoom-in" : "zoom-out", seq: $.model.seq + 1 }),
    Reset: ($) => $.evolve({ city: "", cmd: "reset", seq: $.model.seq + 1 })
  },
  view: (h, model) => {
    const t = model.t
    const totals = tally(t)
    const ranked = cities.map((c, i) => ({ c, i, ...totals.byCity[i]! })).sort((a, b) => b.revenue - a.revenue || a.i - b.i)
    const top = ranked.slice(0, 6)
    const topMax = Math.max(1, top[0]!.revenue)
    const hours = hourly(t)
    const hourMax = Math.max(1, ...hourly(NOW).sums)
    const chosen = cityIndex(model.city)
    const inReplay = model.replaying || t < NOW

    const status =
      chosen >= 0
        ? `${model.city} selected. ${usd(totals.byCity[chosen]!.revenue)} from ${totals.byCity[chosen]!.count} payments by ${clock(t)}.`
        : totals.count === 0
          ? `No payments yet at ${clock(t)}.`
          : `${top[0]!.c.name} has sent the most so far. ${usd(totals.revenue)} by ${clock(t)}.`

    const cityButton = (r: (typeof ranked)[number], extra: string, children: ReadonlyArray<unknown>) =>
      h.button
        .attr("type", "button")
        .attr("aria-pressed", model.city === r.c.name ? "true" : "false")
        .attr("class", cn("w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60", extra))
        .on("click", Message.Select({ city: model.city === r.c.name ? "" : r.c.name }))
        .children(...(children as any[]))

    return h.section
      .attr("aria-labelledby", "revenue-globe-title")
      .attr("class", "w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .children(
        h.header
          .attr("class", "flex items-start justify-between gap-6 px-5 pt-5")
          .children(
            h.div
              .attr("class", "min-w-0")
              .children(
                h.h2.attr("id", "revenue-globe-title").attr("class", "text-base font-semibold leading-6 text-foreground").children("Payments arriving in Larkfield"),
                h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("22 cities settle to one head office. Wednesday 11 November.")
              ),
            h.div
              .attr("class", "flex items-center gap-2")
              .children(
                h.span
                  .attr("class", "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium")
                  .style({
                    background: `color-mix(in oklch, ${inReplay ? REGIONS.mea.color : REGIONS.americas.color} 16%, transparent)`,
                    color: inReplay ? REGIONS.mea.color : REGIONS.americas.color
                  })
                  .children(h.span.attr("aria-hidden", "true").attr("class", "size-1.5 rounded-full").style({ background: "currentColor" }), inReplay ? "Replay" : "Live"),
                h.span.attr("class", "px-1 text-sm tabular-nums text-foreground").children(RollingNumber(h, { key: "rg-clock", text: clock(t) })),
                Button(h, { variant: "outline" })
                  .attr("aria-label", "Replay today")
                  .class("h-9 gap-2 rounded-lg px-3 text-sm font-medium")
                  .on("click", Message.Replay())
                  .children(Icon(h, ReplayIcon, { className: "size-4" }), "Replay today"),
                Button(h, { variant: "outline", size: "icon" })
                  .attr("aria-label", model.spin ? "Pause rotation" : "Resume rotation")
                  .attr("aria-pressed", model.spin ? "false" : "true")
                  .class("size-9 rounded-lg")
                  .on("click", Message.ToggleSpin())
                  .children(Icon(h, model.spin ? PauseIcon : PlayIcon, { className: "size-4" }))
              )
          ),
        h.div
          .attr("class", "grid grid-cols-[1fr_17.5rem] items-center gap-2 px-5")
          .children(
            h.div
              .attr("class", "relative h-[27rem]")
              .children(
                StageCanvas(h, { label: "Globe of payments to Larkfield. Arrows spin it, Escape clears the chosen city." }).onMount(
                  GlobeMount({
                    city: model.city,
                    spin: model.spin,
                    t: model.t,
                    replaying: model.replaying,
                    replaySeq: model.replaySeq,
                    seq: model.seq,
                    cmd: model.cmd
                  })
                ),
                h.p
                  .attr("class", "pointer-events-none absolute bottom-1 left-1 text-[0.6875rem] leading-4 text-muted-foreground")
                  .children("Drag to turn, click a city to look at it."),
                ZoomControls(h, {
                  zoomOut: Message.Zoom({ dir: "out" }),
                  zoomIn: Message.Zoom({ dir: "in" }),
                  fit: Message.Reset(),
                  fitLabel: "Show the whole globe",
                  className: "absolute bottom-0 right-0"
                })
              ),
            h.div
              .attr("class", "flex flex-col gap-5 pl-4")
              .children(
                h.div
                  .attr("class", "flex gap-8")
                  .children(
                    h.div.children(
                      h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("Revenue today"),
                      h.p.attr("class", "text-2xl font-semibold leading-8 text-foreground").children(RollingNumber(h, { key: "rg-revenue", text: usd(totals.revenue) }))
                    ),
                    h.div.children(
                      h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("Payments"),
                      h.p.attr("class", "text-2xl font-semibold leading-8 text-foreground").children(RollingNumber(h, { key: "rg-count", text: fmtInt(totals.count) }))
                    )
                  ),
                h.ul
                  .attr("class", "flex flex-col gap-1")
                  .attr("aria-label", "Top six cities by revenue")
                  .children(
                    ...top.map((r) =>
                      h.li.key(r.c.name).children(
                        cityButton(r, "px-1 py-1.5 hover:bg-muted/50", [
                          h.span.attr("class", "flex items-baseline justify-between gap-3 text-sm leading-5").children(
                            h.span.attr("class", cn("truncate", model.city === r.c.name ? "font-semibold text-foreground" : "text-foreground")).children(r.c.name),
                            h.span.attr("class", "tabular-nums text-foreground").children(RollingNumber(h, { key: `rg-top-${r.c.name}`, text: usd(r.revenue) }))
                          ),
                          h.span
                            .attr("aria-hidden", "true")
                            .attr("class", "mt-1.5 block h-[3px] rounded-full motion-safe:transition-[width] motion-safe:duration-300")
                            .style({ width: `${(r.revenue / topMax) * 100}%`, background: REGIONS[r.c.region].color })
                        ])
                      )
                    )
                  ),
                h.details
                  .attr("class", "group -mt-2 text-sm")
                  .children(
                    h.summary
                      .attr("class", "cursor-pointer rounded-md px-1 py-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60")
                      .children("All 22 cities"),
                    h.ul
                      .attr("class", "mt-1 flex max-h-40 flex-col overflow-y-auto")
                      .children(
                        ...ranked.map((r) =>
                          h.li.key(`all-${r.c.name}`).children(
                            cityButton(r, "flex items-baseline justify-between gap-3 px-1 py-1 text-xs hover:bg-muted/50", [
                              h.span.attr("class", cn(model.city === r.c.name ? "font-semibold text-foreground" : "text-foreground")).children(r.c.name),
                              h.span.attr("class", "tabular-nums text-muted-foreground").children(`${usd(r.revenue)}, ${r.count}`)
                            ])
                          )
                        )
                      )
                  )
              )
          ),
        h.p.attr("role", "status").attr("class", "mx-5 mt-3 text-sm leading-5 text-muted-foreground").children(status),
        h.div
          .attr("class", "px-5 pb-5 pt-4")
          .children(
            h.div
              .attr("class", "relative h-[4.75rem]")
              .attr("data-timeline", "")
              .onMount(Labels({ label: "Time of day", value: clock(t) }))
              .children(
                h.div
                  .attr("class", "absolute inset-0 flex items-end gap-[3px]")
                  .attr("aria-hidden", "true")
                  .children(
                    ...hours.sums.map((sum, hr) =>
                      h.div
                        .key(`bar-${hr}`)
                        .attr("class", "flex-1 rounded-t-[0.25rem]")
                        .style({
                          height: `${(sum / hourMax) * 100}%`,
                          background: REGIONS[hours.lead[hr]!].color,
                          opacity: sum === 0 ? "0" : "0.92"
                        })
                    )
                  ),
                h.div.attr("class", "pointer-events-none absolute inset-y-0 w-px bg-white").attr("aria-hidden", "true").style({ left: `${(t / 1440) * 100}%` }),
                inReplay
                  ? h.div.key("now").attr("class", "pointer-events-none absolute inset-y-0 w-px").attr("aria-hidden", "true").style({ left: `${(NOW / 1440) * 100}%`, background: REGIONS.mea.color })
                  : null,
                Slider(h, {
                  key: "revenue-globe-time",
                  className:
                    "absolute inset-0 h-full cursor-pointer [&>span:first-child]:opacity-0 [&_[role=slider]]:opacity-0 [&_[role=slider]]:focus-visible:opacity-100 [&_[role=slider]]:size-4",
                  value: [Math.min(t, 1440)],
                  min: 0,
                  max: 1440,
                  step: 10,
                  onValueChange: (v) => Message.Seek({ to: v[0] ?? 0 })
                })
              ),
            h.div
              .attr("class", "relative mt-2 h-4 text-xs tabular-nums text-muted-foreground")
              .attr("aria-hidden", "true")
              .children(
                ...[0, 6, 12, 18, 24].map((hr) =>
                  h.span
                    .key(`lbl-${hr}`)
                    .attr("class", cn("absolute leading-4", hr === 24 ? "-translate-x-full" : hr === 0 ? "" : "-translate-x-1/2"))
                    .style({ left: `${(hr / 24) * 100}%` })
                    .children(`${String(hr).padStart(2, "0")}:00`)
                )
              )
          )
      )
  }
})

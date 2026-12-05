// Region map: compare fourteen service regions on a shaded map beside a
// ranked list, then open one region's clinics. The map is a small GeoJSON
// written here (abstract hexagon regions, so it needs no network) drawn with
// d3-geo. Figures switch between bookings, no-shows and wait; the legend's
// steps pick out the regions in a band; pointer or the list's arrow keys
// highlight a region and Enter or a click opens it, zooming the map in.
import { geoIdentity, geoPath } from "d3-geo"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  ArrowLeftIcon,
  clamp,
  FloatingTip,
  FocusOn,
  fmt,
  fmtDec,
  Panel,
  PanelHeader,
  pointerTrack,
  rng
} from "./_charts-kit"
import { RangePicker } from "./_metrics"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Data
// -----------------------------------------------------------------------------

type MetricId = "bookings" | "noshows" | "wait"

interface Clinic {
  readonly name: string
  readonly bookings: number
  readonly noShows: number
  readonly wait: number
}

interface Region {
  readonly name: string
  readonly bookings: number
  /** Percent of bookings. */
  readonly noShows: number
  /** Days. */
  readonly wait: number
  /** Where its hexagon sits: column and row of the map's grid. */
  readonly col: number
  readonly row: number
  readonly clinics: ReadonlyArray<Clinic>
}

const roster: ReadonlyArray<readonly [string, number, number, number, number, number]> = [
  // name, bookings, no-show %, wait days, column, row
  ["Kestrel Down", 1926, 8.1, 4.1, 2.5, 0],
  ["Brackenmoor", 1840, 5.9, 3.7, 2.5, 2],
  ["Greyholm", 1487, 8.4, 4.6, 3.5, 0],
  ["Calder Reach", 1467, 7.5, 3.8, 2, 1],
  ["Eastfold", 1464, 7.6, 4.0, 4, 1],
  ["Larchfield", 1435, 6.8, 3.4, 3.5, 2],
  ["Pennant Hill", 1323, 8.4, 4.4, 3, 1],
  ["Marrow Bay", 1122, 8.8, 4.9, 4.5, 2],
  ["Fenshore", 1096, 9.3, 5.2, 4, 3],
  ["Aldervale", 991, 7.0, 3.6, 1.5, 0],
  ["Nethercombe", 931, 5.3, 2.9, 1, 1],
  ["Dunmere", 858, 6.6, 3.3, 1.5, 2],
  ["Harrowmead", 834, 5.6, 3.1, 2, 3],
  ["Oakhaven", 527, 7.3, 3.9, 3, 3]
]

const first = ["Copper", "Heron", "Foundry", "Linden", "Marsh", "Quarry", "Willow", "Harbor", "Cedar", "Ash", "Mill", "Bridge", "Ridge", "Stone", "Fern", "Cobble"]
const second = ["Row", "Court", "Yard", "Lane", "Gate", "Walk", "Green", "Place", "Square", "Cross"]

/** Splits a region's figures over its clinics so the clinics add up to the region. */
const clinicsOf = (seed: number, name: string, bookings: number, noShows: number, wait: number): ReadonlyArray<Clinic> => {
  if (name === "Brackenmoor") {
    return [
      { name: "Copper Row", bookings: 579, noShows: 11.36, wait: 4.9 },
      { name: "Heron Court", bookings: 596, noShows: 3.44, wait: 2.2 },
      { name: "Foundry Yard", bookings: 665, noShows: 3.36, wait: 3.9 }
    ]
  }
  const next = rng(seed * 104729)
  const count = 2 + Math.floor(next() * 3)
  const shares = Array.from({ length: count }, () => 0.6 + next() * 0.8)
  const total = shares.reduce((a, b) => a + b, 0)
  const counts = shares.map((s) => Math.round((s / total) * bookings))
  counts[count - 1] = bookings - counts.slice(0, -1).reduce((a, b) => a + b, 0)
  const names = new Set<string>()
  while (names.size < count) names.add(`${first[Math.floor(next() * first.length)]} ${second[Math.floor(next() * second.length)]}`)
  const nsNoise = counts.map(() => (next() - 0.5) * 6)
  const waitNoise = counts.map(() => (next() - 0.5) * 2.4)
  const shift = (noise: ReadonlyArray<number>) => noise.reduce((a, n, i) => a + n * counts[i]!, 0) / bookings
  const nsShift = shift(nsNoise)
  const waitShift = shift(waitNoise)
  return [...names].map((n, i) => ({
    name: n,
    bookings: counts[i]!,
    noShows: Math.max(1, noShows + nsNoise[i]! - nsShift),
    wait: Math.max(0.8, wait + waitNoise[i]! - waitShift)
  }))
}

const regions: ReadonlyArray<Region> = roster.map(([name, bookings, noShows, wait, col, row], i) => ({
  name,
  bookings,
  noShows,
  wait,
  col,
  row,
  clinics: clinicsOf(i + 1, name, bookings, noShows, wait)
}))

const totalBookings = regions.reduce((a, r) => a + r.bookings, 0)
const weighted = (pick: (r: Region) => number) => regions.reduce((a, r) => a + pick(r) * r.bookings, 0) / totalBookings

interface Metric {
  readonly id: MetricId
  readonly label: string
  readonly pick: (r: Region | Clinic) => number
  readonly format: (n: number) => string
  /** The header's line of context. */
  readonly subtitle: () => string
  readonly list: string
}

const metrics: Record<MetricId, Metric> = {
  bookings: {
    id: "bookings",
    label: "Bookings",
    pick: (r) => r.bookings,
    format: (n) => fmt(n),
    subtitle: () => `${fmt(totalBookings)} bookings, last 30 days`,
    list: "Bookings by region"
  },
  noshows: {
    id: "noshows",
    label: "No-shows",
    pick: (r) => r.noShows,
    format: (n) => `${fmtDec(n)}%`,
    subtitle: () => `${fmtDec(weighted((r) => r.noShows))}% of bookings were no-shows`,
    list: "No-shows by region"
  },
  wait: {
    id: "wait",
    label: "Wait",
    pick: (r) => r.wait,
    format: (n) => `${fmtDec(n)} days`,
    subtitle: () => `${fmtDec(weighted((r) => r.wait))} days average wait`,
    list: "Wait by region"
  }
}

const STEPS = 5
/** Colors of the five steps: the blue mixed into the page from faint to full. */
const stepColor = (step: number) => `color-mix(in oklch, oklch(0.72 0.12 250) ${[16, 33, 56, 77, 100][step]}%, var(--background))`

// -----------------------------------------------------------------------------
// The map: a GeoJSON of hexagons, projected with d3-geo
// -----------------------------------------------------------------------------

/** A hexagon's width and height step, and its radius shrunk to leave a gap between regions. */
const HEX_W = 17.32
const ROW_STEP = 15
const HEX_R = 9.4

const hexagon = (col: number, row: number): Array<[number, number]> => {
  // Planar coordinates, y up, as a map of longitude and latitude would be.
  const cx = col * HEX_W
  const cy = (3 - row) * ROW_STEP + HEX_R
  const ring: Array<[number, number]> = Array.from({ length: 6 }, (_, k) => {
    const angle = (Math.PI / 180) * (60 * k - 30)
    return [cx + HEX_R * Math.cos(angle), cy + HEX_R * Math.sin(angle)]
  })
  return [...ring, ring[0]!]
}

const geojson = {
  type: "FeatureCollection" as const,
  features: regions.map((r, i) => ({
    type: "Feature" as const,
    id: i,
    properties: { name: r.name },
    geometry: { type: "Polygon" as const, coordinates: [hexagon(r.col, r.row)] }
  }))
}

const VIEW = { width: 77.94, height: 65 }
const projection = geoIdentity().reflectY(true).fitExtent(
  [
    [0, 0],
    [VIEW.width, VIEW.height]
  ],
  geojson as never
)
const toPath = geoPath(projection)

const shapes = geojson.features.map((f) => {
  const [[x0, y0], [x1, y1]] = toPath.bounds(f as never)
  return { d: toPath(f as never) ?? "", cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, top: y0 }
})

/** Clinic markers inside a hexagon, as shares of its half width and height. */
const markerSpots: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [],
  [[0, 0]],
  [[-0.32, -0.28], [0.3, 0.28]],
  [[-0.35, -0.35], [0.3, -0.08], [-0.05, 0.45]],
  [[-0.35, -0.4], [0.35, -0.2], [-0.3, 0.3], [0.25, 0.48]]
]

const ZOOM = 2.1

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedMetric: { value: Schema.String },
  Hovered: { index: Schema.Number },
  Opened: { index: Schema.Number },
  Back: {},
  ToggledStep: { step: Schema.Number },
  ListKey: { key: Schema.String },
  ListFocused: {}
})

const MapTrack = pointerTrack<typeof Message.Type>("RegionMapTrack", {
  move: ({ hit }) => Message.Hovered({ index: hit?.startsWith("r:") ? Number(hit.slice(2)) : -1 }),
  leave: () => Message.Hovered({ index: -1 }),
  click: ({ hit }) => (hit?.startsWith("r:") ? Message.Opened({ index: Number(hit.slice(2)) }) : undefined)
})

const ListTrack = pointerTrack<typeof Message.Type>("RegionListTrack", {
  move: ({ hit }) => Message.Hovered({ index: hit?.startsWith("r:") ? Number(hit.slice(2)) : -1 }),
  leave: () => Message.Hovered({ index: -1 })
})

const optionId = (i: number) => `choropleth-region-${i}`

export const ChoroplethExplorer = Html.component({
  name: "ChoroplethExplorer",
  model: Schema.Struct({
    metric: Schema.String,
    hovered: Schema.Number,
    active: Schema.Number,
    selected: Schema.Number,
    step: Schema.Number,
    /** Counts the returns from a region, to put focus back on the list. */
    returned: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ metric: "bookings", hovered: -1, active: -1, selected: -1, step: -1, returned: 0 }),
  update: {
    PickedMetric: ($, { value }) => $.evolve({ metric: value in metrics ? value : "bookings" }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Opened: ($, { index }) => $.evolve({ selected: index, active: index, hovered: -1 }),
    Back: ($) => $.evolve({ selected: -1, returned: $.model.returned + 1 }),
    ToggledStep: ($, { step }) => $.evolve({ step: $.model.step === step ? -1 : step }),
    ListFocused: ($) => ($.model.active >= 0 ? $.model : $.evolve({ active: ranked($.model.metric)[0]! })),
    ListKey: ($, { key }) => {
      const order = ranked($.model.metric)
      const at = order.indexOf($.model.active)
      if (key === "Enter" || key === " ") return $.model.active < 0 ? $.model : $.evolve({ selected: $.model.active })
      const next =
        key === "ArrowDown" || key === "ArrowRight" ? at + 1 : key === "ArrowUp" || key === "ArrowLeft" ? at - 1 : key === "Home" ? 0 : key === "End" ? order.length - 1 : at
      return $.evolve({ active: order[clamp(next, 0, order.length - 1)]!, hovered: -1 })
    }
  },
  view: (h, model) => {
    const metric = metrics[(model.metric in metrics ? model.metric : "bookings") as MetricId]
    const values = regions.map((r) => metric.pick(r))
    const lo = Math.min(...values)
    const hi = Math.max(...values)
    const stepOf = (v: number) => clamp(Math.floor(((v - lo) / (hi - lo || 1)) * STEPS), 0, STEPS - 1)
    const order = ranked(metric.id)
    const highest = regions[order[0]!]!
    const lowest = regions[order[order.length - 1]!]!
    const selected = model.selected >= 0 ? regions[model.selected]! : null
    const focus = model.hovered >= 0 ? model.hovered : model.selected >= 0 ? model.selected : model.active
    const dimmed = (i: number) => (model.step >= 0 ? stepOf(values[i]!) !== model.step : false) || (selected !== null && i !== model.selected)
    const rankOf = (i: number) => order.indexOf(i) + 1

    // Zoom: the map is scaled about the opened region's center.
    const zoom = selected === null ? null : shapes[model.selected]!
    const transform =
      zoom === null
        ? "translate(0px, 0px) scale(1)"
        : `translate(${VIEW.width / 2 - ZOOM * zoom.cx}px, ${VIEW.height / 2 - ZOOM * zoom.cy}px) scale(${ZOOM})`

    const hovered = model.hovered >= 0 ? model.hovered : -1
    const tipIndex = selected !== null ? model.selected : hovered
    const tipShape = tipIndex >= 0 ? shapes[tipIndex]! : null

    const hex = (i: number) => {
      const shape = shapes[i]!
      const r = regions[i]!
      const isSelected = model.selected === i
      const isFocus = focus === i && (model.hovered === i || (selected === null && model.active === i))
      return h.g
        .key(`hex-${i}`)
        .attr("data-hit", `r:${i}`)
        .attr("class", "cursor-pointer motion-safe:transition-opacity motion-safe:duration-200")
        .attr("opacity", dimmed(i) && !isSelected ? "0.28" : "1")
        .children(
          h.path.key("fill").attrs({
            d: shape.d,
            fill: stepColor(stepOf(metric.pick(r))),
            stroke: isSelected ? "var(--foreground)" : isFocus ? "color-mix(in oklch, var(--foreground) 70%, transparent)" : "none",
            "stroke-width": isSelected ? "0.5" : "0.35",
            "stroke-linejoin": "round"
          }),
          isSelected
            ? h.g.key("markers").children(
              ...r.clinics.map((c, k) => {
                const spot = (markerSpots[Math.min(4, r.clinics.length)] ?? [])[k] ?? [0, 0]
                return h.circle.key(`m-${c.name}`).attrs({
                  cx: String(shape.cx + spot[0] * HEX_W * 0.47),
                  cy: String(shape.cy + spot[1] * HEX_R * 0.9),
                  r: "0.5",
                  fill: "var(--foreground)",
                  stroke: "var(--background)",
                  "stroke-width": "0.15"
                })
              })
            )
            : ""
        )
    }

    const legend = Array.from({ length: STEPS }, (_, s) => {
      const from = lo + ((hi - lo) / STEPS) * s
      const to = lo + ((hi - lo) / STEPS) * (s + 1)
      const count = values.filter((v) => stepOf(v) === s).length
      const pressed = model.step === s
      return h.button
        .key(`step-${s}`)
        .attr("type", "button")
        .attr("aria-pressed", pressed ? "true" : "false")
        .attr("aria-label", `From ${metric.format(from)} to ${metric.format(to)}, ${count} ${count === 1 ? "region" : "regions"}`)
        .attr("class", "group flex min-w-0 flex-col gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card")
        .on("click", Message.ToggledStep({ step: s }))
        .children(
          h.span
            .attr("class", cn("block h-2 w-full rounded-full motion-safe:transition-opacity", model.step >= 0 && !pressed ? "opacity-40" : "opacity-100"))
            .style({ background: stepColor(s) }),
          h.span.attr("class", "text-xs tabular-nums text-muted-foreground").attr("aria-hidden", "true").children(metric.format(from).replace(" days", ""))
        )
    })

    const listRow = (i: number, position: number) => {
      const r = regions[i]!
      const isActive = focus === i
      return h.div
        .key(`row-${i}`)
        .attr("id", optionId(i))
        .attr("role", "option")
        .attr("aria-selected", model.selected === i ? "true" : "false")
        .attr("data-hit", `r:${i}`)
        .attr("aria-label", `${r.name}: ${metric.format(metric.pick(r))}, ranked ${position + 1} of ${regions.length}`)
        .attr("class", cn("flex h-[38px] cursor-pointer items-center gap-3 rounded-md px-2 text-sm motion-safe:transition-colors", isActive ? "bg-secondary" : "", dimmed(i) ? "opacity-40" : ""))
        .on("click", Message.Opened({ index: i }))
        .children(
          h.span.attr("aria-hidden", "true").attr("class", "w-4 text-right text-xs tabular-nums text-muted-foreground").children(String(position + 1)),
          h.span.attr("aria-hidden", "true").attr("class", "size-2.5 shrink-0 rounded-[3px]").style({ background: stepColor(stepOf(metric.pick(r))) }),
          h.span.attr("aria-hidden", "true").attr("class", "min-w-0 flex-1 truncate text-foreground").children(r.name),
          h.span.attr("aria-hidden", "true").attr("class", "tabular-nums text-muted-foreground").children(metric.format(metric.pick(r)))
        )
    }

    const detail = (r: Region, index: number) =>
      h.div
        .key("detail")
        .attr("class", "p-5")
        .children(
          Button(h, { variant: "outline" })
            .class("h-8 gap-2 px-3 text-sm")
            .onMount(FocusOn({ seq: 1 }) as never)
            .on("click", Message.Back())
            .children(Icon(h, ArrowLeftIcon, { className: "size-4" }), "All regions"),
          h.h3.attr("class", "mt-5 text-sm font-medium text-foreground").children(r.name),
          h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children(`Ranked ${rankOf(index)} of ${regions.length} for ${metric.label.toLowerCase()}`),
          h.table
            .attr("class", "mt-5 w-full text-sm")
            .children(
              h.thead.children(
                h.tr.attr("class", "border-b border-border text-left text-muted-foreground").children(
                  h.th.attr("scope", "col").attr("class", "py-3 pr-2 font-normal").children("Clinic"),
                  h.th.attr("scope", "col").attr("class", "px-2 py-3 text-right font-normal").children("Bookings"),
                  h.th.attr("scope", "col").attr("class", "px-2 py-3 text-right font-normal").children("No-shows"),
                  h.th.attr("scope", "col").attr("class", "py-3 pl-2 text-right font-normal").children("Wait")
                )
              ),
              h.tbody.children(
                ...r.clinics.map((c) =>
                  h.tr.key(`clinic-${c.name}`).attr("class", "border-b border-border").children(
                    h.th.attr("scope", "row").attr("class", "py-3 pr-2 text-left font-normal text-foreground").children(c.name),
                    h.td.attr("class", "px-2 py-3 text-right tabular-nums").children(fmt(c.bookings)),
                    h.td.attr("class", "px-2 py-3 text-right tabular-nums").children(`${fmtDec(c.noShows)}%`),
                    h.td.attr("class", "py-3 pl-2 text-right tabular-nums").children(fmtDec(c.wait))
                  )
                ),
                h.tr.key("region-total").attr("class", "font-medium text-foreground").children(
                  h.th.attr("scope", "row").attr("class", "py-3 pr-2 text-left font-medium").children("Region"),
                  h.td.attr("class", "px-2 py-3 text-right tabular-nums").children(fmt(r.bookings)),
                  h.td.attr("class", "px-2 py-3 text-right tabular-nums").children(`${fmtDec(r.noShows)}%`),
                  h.td.attr("class", "py-3 pl-2 text-right tabular-nums").children(fmtDec(r.wait))
                )
              )
            )
        )

    return Panel(h, { labelledBy: "choropleth-explorer-title" }).children(
      PanelHeader(
        h,
        {
          id: "choropleth-explorer-title",
          title: "Service regions",
          subtitle: metric.subtitle()
        },
        RangePicker(h, {
          key: "choropleth-metric",
          label: "Figure on the map",
          options: [
            { value: "bookings", label: "Bookings" },
            { value: "noshows", label: "No-shows" },
            { value: "wait", label: "Wait" }
          ],
          value: metric.id,
          onChange: (value) => Message.PickedMetric({ value })
        })
      ),
      h.div
        .key("body")
        .attr("class", "grid grid-cols-[1fr_21rem]")
        .children(
          h.div
            .key("map")
            .attr("class", "min-w-0 p-5")
            .children(
              h.p.attr("class", "text-sm text-muted-foreground").children(`${highest.name} is highest, ${lowest.name} lowest.`),
              h.div
                .key("map-wrap")
                .attr("class", "relative mx-auto mt-8 max-w-[37.125rem]")
                .onMount(MapTrack({ on: "1" }) as never)
                .children(
                  h.div
                    .attr("class", "relative overflow-hidden rounded-xl")
                    .style({ aspectRatio: `${VIEW.width} / ${VIEW.height}` })
                    .children(
                      h.svg
                        .attrs({ viewBox: `0 0 ${VIEW.width} ${VIEW.height}`, "aria-hidden": "true", class: "absolute inset-0 size-full overflow-visible" })
                        .children(
                          h.g
                            .key("scene")
                            .attr("class", "motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out")
                            .style({ transform, transformOrigin: "0 0" })
                            .children(...regions.map((_, i) => hex(i)))
                        )
                    ),
                  tipShape === null || tipIndex < 0
                    ? ""
                    : FloatingTip(h, {
                      leftPct: selected !== null ? 50 : (tipShape.cx / VIEW.width) * 100,
                      top: selected !== null ? `${((VIEW.height / 2 - (HEX_R * ZOOM) * 0.95) / VIEW.height) * 100}%` : `${(tipShape.top / VIEW.height) * 100}%`,
                      place: "above",
                      width: 108,
                      className: "text-center"
                    })
                      .key("tip")
                      .children(
                        h.div
                          .attr("class", "px-3 py-1.5")
                          .children(
                            h.p.attr("class", "truncate text-xs text-popover-foreground").children(regions[tipIndex]!.name),
                            h.p.attr("class", "text-xs tabular-nums text-muted-foreground").children(metric.format(metric.pick(regions[tipIndex]!)))
                          )
                      )
                ),
              h.div
                .key("legend")
                .attr("role", "group")
                .attr("aria-label", "Scale. A stronger blue is higher. Press a step to pick out its regions.")
                .attr("class", "mx-auto mt-10 grid max-w-[37.125rem] grid-cols-5 gap-3 pb-2")
                .children(...legend)
            ),
          selected === null
            ? h.div
              .key("ranking")
              .attr("class", "border-l border-border p-5")
              .onMount(ListTrack({ on: "1" }) as never)
              .children(
                h.h3.attr("id", "choropleth-list-title").attr("class", "text-sm font-medium text-foreground").children(metric.list),
                h.div
                  .key("list")
                  .attr("role", "listbox")
                  .attr("tabindex", "0")
                  .attr("aria-labelledby", "choropleth-list-title")
                  .attr("aria-activedescendant", model.active >= 0 ? optionId(model.active) : "")
                  .attr("class", "-mx-2 mt-3 flex flex-col rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring")
                  .attr("aria-description", "Regions by figure, highest first. Use the arrow keys to walk the regions and Enter to open one.")
                  .onMount(FocusOn({ seq: model.returned }) as never)
                  .on("focus", Message.ListFocused())
                  .on(
                    "keydown",
                    ({ key }) =>
                      ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " "].includes(key) ? Message.ListKey({ key }) : undefined,
                    { preventDefault: true }
                  )
                  .children(...order.map((i, position) => listRow(i, position)))
              )
            : detail(selected, model.selected)
        ),
      h.p
        .key("status")
        .attr("role", "status")
        .attr("class", "sr-only")
        .children(selected === null ? "" : `${selected.name}: ${metric.format(metric.pick(selected))}, ranked ${rankOf(model.selected)} of ${regions.length} for ${metric.label.toLowerCase()}.`)
    )
  }
})

/** Region indexes from highest to lowest for a figure. */
function ranked(metric: string): ReadonlyArray<number> {
  const m = metrics[(metric in metrics ? metric : "bookings") as MetricId]
  return regions.map((_, i) => i).sort((a, b) => m.pick(regions[b]!) - m.pick(regions[a]!))
}

export { RollingNumber }

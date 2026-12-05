// Horizon chart: twelve daily series at once, each folded into bands above
// and below its own average. A day above the average fills blue bands from
// the bottom; a day below fills coral bands; each further band means a bigger
// gap. One crosshair crosses every row, by pointer or by keyboard (left and
// right a day, shift a week, up and down a row), and the right column reads
// the chosen day. Rows sort by name, peak or latest; one to four bands.
import { area, curveLinear } from "d3-shape"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Icon, ArrowUp } from "@/lib/icons"
import {
  addDays,
  ArrowDownIcon,
  BubbleRow,
  clamp,
  FloatingTip,
  hue,
  fmt,
  fmtMonthDay,
  fmtWeekdayMonthDay,
  MINUS,
  Panel,
  PanelHeader,
  pointerTrack,
  rng
} from "./_charts-kit"
import { RangePicker } from "./_metrics"

// -----------------------------------------------------------------------------
// Data: 84 days (9 August to 31 October 2026) of bookings for twelve types
// -----------------------------------------------------------------------------

const DAYS = 84
const START = new Date(2026, 7, 9)

interface Spec {
  readonly name: string
  /** Bookings on the last day. */
  readonly last: number
  /** The last day's gap to the average, in percent. */
  readonly gap: number
}

const specs: ReadonlyArray<Spec> = [
  { name: "Blood test", last: 21, gap: 5 },
  { name: "Check-up", last: 17, gap: -26 },
  { name: "Counselling", last: 14, gap: -9 },
  { name: "Dental hygiene", last: 25, gap: 2 },
  { name: "Eye test", last: 27, gap: 22 },
  { name: "Follow-up", last: 52, gap: 4 },
  { name: "Hearing test", last: 16, gap: -16 },
  { name: "Nutrition", last: 13, gap: -23 },
  { name: "Physiotherapy", last: 19, gap: -50 },
  { name: "Podiatry", last: 14, gap: 16 },
  { name: "Skin check", last: 8, gap: -43 },
  { name: "Vaccination", last: 11, gap: -48 }
]

interface Series {
  readonly name: string
  readonly values: ReadonlyArray<number>
  readonly average: number
  /** Each day's gap to the average as a fraction (0.1 is 10% above). */
  readonly gap: ReadonlyArray<number>
}

const build = (spec: Spec, seed: number): Series => {
  const next = rng(seed * 7919)
  const p1 = 18 + next() * 12
  const p2 = 7 + next() * 5
  const a1 = 0.2 + next() * 0.12
  const a2 = 0.07 + next() * 0.06
  const f1 = next() * Math.PI * 2
  const f2 = next() * Math.PI * 2
  const base = spec.last / (1 + spec.gap / 100)
  const values: number[] = []
  for (let i = 0; i < DAYS - 1; i++) {
    const dev = a1 * Math.sin((i / p1) * Math.PI * 2 + f1) + a2 * Math.sin((i / p2) * Math.PI * 2 + f2) + (next() - 0.5) * 0.2
    values.push(Math.max(1, Math.round(base * (1 + dev))))
  }
  // The last day is fixed, and the other days are nudged one booking at a
  // time until the average is the one that gives the last day its gap.
  const target = Math.round(spec.last * (DAYS / (1 + spec.gap / 100) - 1))
  let diff = target - values.reduce((a, b) => a + b, 0)
  let at = 3
  while (diff !== 0) {
    const step = diff > 0 ? 1 : -1
    if (values[at]! + step >= 1) {
      values[at] = values[at]! + step
      diff -= step
    }
    at = (at + 7) % (DAYS - 1)
  }
  values.push(spec.last)
  const average = values.reduce((a, b) => a + b, 0) / DAYS
  return { name: spec.name, values, average, gap: values.map((v) => v / average - 1) }
}

const series: ReadonlyArray<Series> = specs.map((s, i) => build(s, i + 1))

type SortId = "name" | "peak" | "latest"

const sorted = (by: SortId): ReadonlyArray<Series> => {
  const list = [...series]
  if (by === "name") return list.sort((a, b) => a.name.localeCompare(b.name))
  if (by === "peak") return list.sort((a, b) => Math.max(...b.gap) - Math.max(...a.gap))
  return list.sort((a, b) => b.gap[DAYS - 1]! - a.gap[DAYS - 1]!)
}

// -----------------------------------------------------------------------------
// Geometry and color
// -----------------------------------------------------------------------------

const ROW_H = 28
const ROW_GAP = 4
const PITCH = ROW_H + ROW_GAP
/** The gap in percent that fills every band. */
const FULL = 60

const above = { dark: "oklch(0.36 0.05 250)", bright: "oklch(0.63 0.09 250)" }
const below = { dark: "oklch(0.36 0.06 40)", bright: "oklch(0.66 0.11 40)" }

const bandColor = (side: typeof above, i: number, count: number) =>
  `color-mix(in oklch, ${side.bright} ${count === 1 ? 0 : Math.round((i / (count - 1)) * 100)}%, ${side.dark})`

const bandLabel = (i: number, count: number) => {
  const width = FULL / count
  const lo = Math.round(i * width)
  return i === count - 1 ? `${lo}%+` : `${lo}–${Math.round((i + 1) * width)}%`
}

const folded = area<number>()
  .curve(curveLinear)
  .x((_, i) => i)
  .y0(ROW_H)

/** The path of one band of one side: the part of each day's gap that falls inside it. */
const bandPath = (gaps: ReadonlyArray<number>, sign: 1 | -1, i: number, count: number) => {
  const width = FULL / count / 100
  const fill = gaps.map((g) => clamp((Math.max(0, g * sign) - i * width) / width, 0, 1))
  return folded.y1((d) => ROW_H - d * ROW_H)(fill) ?? ""
}

const signed = (gap: number) => {
  const pct = Math.round(gap * 100)
  return `${pct < 0 ? MINUS : "+"}${Math.abs(pct)}%`
}
const spoken = (gap: number) => {
  const pct = Math.round(Math.abs(gap) * 100)
  return pct === 0 ? "at its average" : `${pct}% ${gap > 0 ? "above" : "below"} its average`
}

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedSort: { value: Schema.String },
  PickedBands: { value: Schema.String },
  Hovered: { day: Schema.Number, row: Schema.Number },
  Left: {},
  Focused: {},
  Moved: { day: Schema.Number, row: Schema.Number },
  Blurred: {}
})

const Track = pointerTrack<typeof Message.Type>("HorizonTrack", {
  move: ({ x, y, width }) =>
    Message.Hovered({
      day: clamp(Math.round((x / width) * (DAYS - 1)), 0, DAYS - 1),
      row: clamp(Math.floor(y / PITCH), 0, series.length - 1)
    }),
  leave: () => Message.Left()
})

const sortOptions = [
  { value: "name", label: "Name" },
  { value: "peak", label: "Peak" },
  { value: "latest", label: "Latest" }
] as const
const bandOptions = ["1", "2", "3", "4"].map((n) => ({ value: n, label: n }))

export const HorizonChart = Html.component({
  name: "HorizonChart",
  model: Schema.Struct({
    sort: Schema.String,
    bands: Schema.Number,
    cursor: Schema.NullOr(Schema.Struct({ day: Schema.Number, row: Schema.Number }))
  }),
  message: Message
}).make({
  init: () => ({ sort: "name", bands: 3, cursor: null }),
  update: {
    PickedSort: ($, { value }) => $.evolve({ sort: value }),
    PickedBands: ($, { value }) => $.evolve({ bands: clamp(Number(value) || 3, 1, 4) }),
    Hovered: ($, { day, row }) => $.evolve({ cursor: { day, row } }),
    Left: ($) => $.evolve({ cursor: null }),
    Focused: ($) => ($.model.cursor === null ? $.evolve({ cursor: { day: DAYS - 1, row: 0 } }) : $.model),
    Moved: ($, { day, row }) => $.evolve({ cursor: { day: clamp(day, 0, DAYS - 1), row: clamp(row, 0, series.length - 1) } }),
    Blurred: ($) => $.evolve({ cursor: null })
  },
  view: (h, model) => {
    const rows = sorted(model.sort === "peak" ? "peak" : model.sort === "latest" ? "latest" : "name")
    const count = model.bands
    const cursor = model.cursor
    const day = cursor?.day ?? DAYS - 1
    const date = addDays(START, day)
    const aboveCount = rows.filter((s) => s.gap[day]! > 0).length
    const best = rows.reduce((a, b) => (b.gap[day]! > a.gap[day]! ? b : a))
    const worst = rows.reduce((a, b) => (b.gap[day]! < a.gap[day]! ? b : a))
    const summary =
      `${fmtMonthDay(date)}: ${aboveCount} of ${rows.length} types above their average. ` +
      `Highest: ${best.name}, ${best.values[day]} bookings, ${spoken(best.gap[day]!)}. ` +
      `Lowest: ${worst.name}, ${worst.values[day]} bookings, ${spoken(worst.gap[day]!)}.`

    const legend = (label: string, up: boolean, side: typeof above) =>
      h.div
        .key(`legend-${label}`)
        .attr("class", "flex items-center gap-2")
        .children(
          h.span
            .attr("class", "flex items-center gap-1")
            .children(Icon(h, up ? ArrowUp : ArrowDownIcon, { className: "size-3" }), label),
          ...Array.from({ length: count }, (_, i) =>
            h.span
              .key(`swatch-${label}-${i}`)
              .attr("class", "flex items-center gap-1.5")
              .children(
                h.span.attr("aria-hidden", "true").attr("class", "h-2.5 w-4 rounded-md").style({ background: bandColor(side, i, count) }),
                bandLabel(i, count)
              )
          )
        )

    const strip = (s: Series) =>
      h.svg
        .key(`strip-${s.name}`)
        .attrs({
          viewBox: `0 0 ${DAYS - 1} ${ROW_H}`,
          preserveAspectRatio: "none",
          "aria-hidden": "true",
          class: "block w-full overflow-hidden rounded-md bg-background",
          height: String(ROW_H)
        })
        .children(
          ...Array.from({ length: count }, (_, i) =>
            h.path.key(`up-${i}`).attrs({ d: bandPath(s.gap, 1, i, count), fill: bandColor(above, i, count) })
          ),
          ...Array.from({ length: count }, (_, i) =>
            h.path.key(`down-${i}`).attrs({ d: bandPath(s.gap, -1, i, count), fill: bandColor(below, i, count) })
          )
        )

    const cursorSeries = cursor === null ? null : rows[cursor.row]!
    const crosshairX = (day / (DAYS - 1)) * 100

    return Panel(h, { labelledBy: "horizon-chart-title" }).children(
      PanelHeader(
        h,
        { id: "horizon-chart-title", title: "Bookings by appointment type", subtitle: "Each day against its own average" },
        h.div
          .key("sort")
          .attr("class", "flex items-center gap-1")
          .children(
            h.span.attr("class", "px-2 text-sm text-muted-foreground").attr("aria-hidden", "true").children("Sort"),
            RangePicker(h, {
              key: "horizon-sort",
              label: "Sort rows by",
              options: sortOptions,
              value: model.sort,
              onChange: (value) => Message.PickedSort({ value })
            })
          ),
        h.div
          .key("bands")
          .attr("class", "flex items-center gap-1")
          .children(
            h.span.attr("class", "px-2 text-sm text-muted-foreground").attr("aria-hidden", "true").children("Bands"),
            RangePicker(h, {
              key: "horizon-bands",
              label: "Number of bands",
              options: bandOptions,
              value: String(count),
              onChange: (value) => Message.PickedBands({ value })
            })
          )
      ),
      h.div
        .key("body")
        .attr("class", "px-5 pb-5 pt-5")
        .children(
          h.div
            .key("legend")
            .attr("aria-hidden", "true")
            .attr("class", "flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-muted-foreground")
            .children(legend("Above", true, above), legend("Below", false, below)),
          h.div
            .key("axis")
            .attr("class", "mt-4 grid grid-cols-[9.25rem_minmax(0,1fr)_4.5625rem] items-end gap-0 text-xs text-muted-foreground")
            .children(
              h.span.key("type").children("Type"),
              h.div
                .key("dates")
                .attr("aria-hidden", "true")
                .attr("class", "relative h-4")
                .children(
                  h.span.key("d0").attr("class", "absolute left-0 top-0").children(fmtMonthDay(START)),
                  h.span.key("d1").attr("class", "absolute top-0 -translate-x-1/2").style({ left: `${(41 / (DAYS - 1)) * 100}%` }).children(fmtMonthDay(addDays(START, 41))),
                  h.span.key("d2").attr("class", "absolute right-0 top-0").children(fmtMonthDay(addDays(START, DAYS - 1)))
                ),
              h.span.key("latest").attr("class", "text-right tabular-nums").children(cursor === null ? "Latest" : fmtMonthDay(date))
            ),
          h.div
            .key("rows")
            .attr("class", "mt-2 grid grid-cols-[9.25rem_minmax(0,1fr)_4.5625rem] gap-0")
            .children(
              h.div
                .key("names")
                .attr("class", "flex flex-col text-sm font-medium text-foreground")
                .style({ gap: `${ROW_GAP}px` })
                .children(...rows.map((s) => h.span.key(`name-${s.name}`).attr("class", "flex items-center").style({ height: `${ROW_H}px` }).children(s.name))),
              h.div
                .key("plot")
                .attr("class", "relative rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card")
                .attr("role", "application")
                .attr("tabindex", "0")
                .attr(
                  "aria-label",
                  "Daily bookings for twelve appointment types. Left and right move one day, Shift with an arrow moves a week, and up and down choose a type."
                )
                .attr("aria-describedby", "horizon-chart-summary")
                .on("focus", Message.Focused())
                .on("blur", Message.Blurred())
                .on(
                  "keydown",
                  ({ key, shift }) => {
                    const at = cursor ?? { day: DAYS - 1, row: 0 }
                    const step = shift ? 7 : 1
                    if (key === "ArrowLeft") return Message.Moved({ day: at.day - step, row: at.row })
                    if (key === "ArrowRight") return Message.Moved({ day: at.day + step, row: at.row })
                    if (key === "ArrowUp") return Message.Moved({ day: at.day, row: at.row - 1 })
                    if (key === "ArrowDown") return Message.Moved({ day: at.day, row: at.row + 1 })
                    if (key === "Home") return Message.Moved({ day: 0, row: at.row })
                    if (key === "End") return Message.Moved({ day: DAYS - 1, row: at.row })
                    if (key === "Escape") return Message.Left()
                    return undefined
                  },
                  { preventDefault: true }
                )
                .onMount(Track({ on: "1" }) as never)
                .children(
                  h.div
                    .key("strips")
                    .attr("class", "flex flex-col")
                    .style({ gap: `${ROW_GAP}px` })
                    .children(...rows.map(strip)),
                  cursor === null
                    ? ""
                    : h.div
                      .key("crosshair")
                      .attr("aria-hidden", "true")
                      .attr("class", "pointer-events-none absolute inset-y-0 w-0")
                      .style({ left: `${crosshairX}%` })
                      .children(
                        h.span.key("line").attr("class", "absolute inset-y-0 -left-px w-0.5 bg-foreground"),
                        h.span
                          .key("dot")
                          .attr("class", "absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-background")
                          .style({ top: `${cursor.row * PITCH + ROW_H / 2}px`, borderColor: "oklch(0.7 0.17 245)" })
                      ),
                  cursor === null || cursorSeries === null
                    ? ""
                    : FloatingTip(h, {
                      leftPct: crosshairX,
                      top: cursor.row * PITCH + ROW_H / 2,
                      place: "side",
                      width: 224
                    }).key("tip").children(
                      h.div
                        .attr("class", "flex flex-col gap-2 p-3")
                        .children(
                          h.p.attr("class", "text-xs text-muted-foreground").children(fmtWeekdayMonthDay(date)),
                          BubbleRow(h, `${cursorSeries.name} bookings`, fmt(cursorSeries.values[day]!), cursorSeries.gap[day]! >= 0 ? hue.blue : hue.orange),
                          BubbleRow(
                            h,
                            "Against its average",
                            Math.round(Math.abs(cursorSeries.gap[day]!) * 100) === 0
                              ? "at its average"
                              : `${Math.round(Math.abs(cursorSeries.gap[day]!) * 100)}% ${cursorSeries.gap[day]! > 0 ? "above" : "below"}`
                          ),
                          h.p
                            .attr("class", "border-t border-border pt-2 text-xs text-muted-foreground")
                            .children(`${aboveCount} of ${rows.length} types above their average`)
                        )
                    )
                ),
              h.div
                .key("latest-col")
                .attr("class", "flex flex-col text-right text-xs tabular-nums text-muted-foreground")
                .style({ gap: `${ROW_GAP}px` })
                .children(
                  ...rows.map((s) => {
                    const g = s.gap[day]!
                    return h.span
                      .key(`latest-${s.name}`)
                      .attr("class", "flex items-center justify-end gap-1")
                      .style({ height: `${ROW_H}px` })
                      .children(
                        Icon(h, g >= 0 ? ArrowUp : ArrowDownIcon, { className: "size-3" }),
                        signed(g),
                        h.span.attr("class", "sr-only").children(spoken(g))
                      )
                  })
                )
            ),
          h.p.key("summary").attr("id", "horizon-chart-summary").attr("role", "status").attr("class", "sr-only").children(summary)
        )
    )
  }
})


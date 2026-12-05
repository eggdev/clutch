// Cohort retention: how many clinics still book each month after signup, as a
// shaded grid or as one curve per signup month.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { BLUE, clamp, fmtInt, fmtPct, MetricCard, MetricHeader, RangePicker, TipPanel } from "./_metrics"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Sample data: nine signup months (Feb to Oct 2026), clinics still booking in
// each month after signup. "All" and "Self-serve" are counts; "Sales-led" is
// the difference. The counts are chosen so the figures the showcase states
// (percentages per cell, the three headline totals) all come out.
// -----------------------------------------------------------------------------

const COHORTS = ["Feb 2026", "Mar 2026", "Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026"] as const
const MONTHS = 9

const allSize = [86, 89, 83, 98, 110, 93, 118, 122, 135]
const selfSize = [64, 71, 58, 77, 83, 69, 88, 94, 102]
const allKept = [
  [86, 67, 64, 60, 57, 54, 51, 49, 46],
  [89, 71, 66, 62, 59, 57, 53, 50],
  [83, 67, 63, 59, 55, 52, 49],
  [98, 80, 77, 72, 67, 63],
  [110, 90, 84, 80, 76],
  [93, 74, 69, 65],
  [118, 98, 92],
  [122, 99],
  [135]
]
const selfKept = [
  [64, 48, 45, 42, 39, 37, 35, 33, 31],
  [71, 55, 51, 47, 44, 42, 39, 36],
  [58, 45, 42, 39, 36, 34, 32],
  [77, 60, 57, 53, 49, 46],
  [83, 65, 60, 57, 54],
  [69, 52, 48, 45],
  [88, 69, 64],
  [94, 73],
  [102]
]

interface Segment {
  readonly id: string
  readonly label: string
  readonly size: ReadonlyArray<number>
  readonly kept: ReadonlyArray<ReadonlyArray<number>>
}

const segments: ReadonlyArray<Segment> = [
  { id: "all", label: "All", size: allSize, kept: allKept },
  { id: "self", label: "Self-serve", size: selfSize, kept: selfKept },
  {
    id: "sales",
    label: "Sales-led",
    size: allSize.map((n, i) => n - selfSize[i]!),
    kept: allKept.map((row, i) => row.map((c, m) => c - selfKept[i]![m]!))
  }
]

/** Share of a cohort still booking `month` months after signup, in percent. */
const pctOf = (seg: Segment, cohort: number, month: number) => (seg.kept[cohort]![month]! / seg.size[cohort]!) * 100

/** Clinics still booking after `month` months, over the cohorts that have reached it. */
const afterMonths = (seg: Segment, month: number) => {
  let kept = 0
  let size = 0
  seg.kept.forEach((row, i) => {
    if (row[month] !== undefined) {
      kept += row[month]!
      size += seg.size[i]!
    }
  })
  return { kept, size, pct: (kept / size) * 100 }
}

/** The five shades of the grid, from `<40%` to `85%+`. */
const shades = [
  { label: "<40%", color: "rgb(19, 24, 31)" },
  { label: "40%", color: "rgb(24, 34, 46)" },
  { label: "55%", color: "rgb(30, 44, 60)" },
  { label: "70%", color: "rgb(37, 58, 79)" },
  { label: "85%+", color: "rgb(44, 72, 98)" }
] as const
const shadeOf = (pct: number) => shades[pct >= 85 ? 4 : pct >= 70 ? 3 : pct >= 55 ? 2 : pct >= 40 ? 1 : 0]!.color

const rounded = (pct: number) => `${Math.round(pct)}%`

// -----------------------------------------------------------------------------
// Messages and the two mounts
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedSegment: { id: Schema.String },
  PickedView: { id: Schema.String },
  /** The curve under the pointer or keyboard, as cohort and month; `-1` clears. */
  CurveFocus: { cohort: Schema.Number, month: Schema.Number },
  /** From the keyboard: one cohort and one month at a time. */
  CurveMoved: { dCohort: Schema.Number, dMonth: Schema.Number },
  CurveLeft: {}
})

/** Arrow keys move between cells of the grid (the rows are a triangle, so Down and Up stay inside it). */
const GridKeys = Mount.makeStream(
  "CohortGridKeys",
  { args: { segment: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof Message.Type>(() =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root: HTMLElement = node
        const cell = (r: number, c: number) => root.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`)
        const lastCol = (r: number) => {
          let c = MONTHS - 1
          while (c > 0 && cell(r, c) === null) c--
          return c
        }
        const onKey = (event: KeyboardEvent) => {
          const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-r]") : null
          if (target === null) return
          const r = Number(target.dataset.r)
          const c = Number(target.dataset.c)
          let next: HTMLElement | null = null
          switch (event.key) {
            case "ArrowRight":
              next = cell(r, c + 1)
              break
            case "ArrowLeft":
              next = cell(r, c - 1)
              break
            case "ArrowDown":
              next = cell(r + 1, Math.min(c, lastCol(r + 1)))
              break
            case "ArrowUp":
              next = cell(r - 1, c)
              break
            case "Home":
              next = cell(r, 0)
              break
            case "End":
              next = cell(r, lastCol(r))
              break
            default:
              return
          }
          event.preventDefault()
          next?.focus()
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => root.addEventListener("keydown", onKey)),
          () => Effect.sync(() => root.removeEventListener("keydown", onKey))
        )
        yield* Stream.runForEach(changes, () => Effect.sync(() => {}))
      })
    )
)

/**
 * Pointer over the curves picks the nearest curve at the nearest month.
 * `geo` is the plot position of every point (cohort by month, as fractions of
 * the plot, JSON).
 */
const CurveHover = Mount.makeStream(
  "CohortCurveHover",
  { args: { geo: Schema.String } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root: HTMLElement = node
        let geo = JSON.parse(first.geo) as number[][]
        const send = (m: typeof Message.Type) => Queue.offerUnsafe(queue, m)
        const onMove = (event: PointerEvent) => {
          const box = root.getBoundingClientRect()
          const fx = clamp((event.clientX - box.left) / box.width, 0, 1)
          const fy = (event.clientY - box.top) / box.height
          const month = clamp(Math.round(fx * (MONTHS - 1)), 0, MONTHS - 1)
          let best = -1
          let gap = Infinity
          geo.forEach((row, i) => {
            const y = row[month]
            if (y === undefined) return
            const d = Math.abs(y - fy)
            if (d < gap) {
              gap = d
              best = i
            }
          })
          if (best >= 0) send(Message.CurveFocus({ cohort: best, month }))
        }
        const onLeave = () => send(Message.CurveLeft())
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener("pointermove", onMove)
            root.addEventListener("pointerleave", onLeave)
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener("pointermove", onMove)
              root.removeEventListener("pointerleave", onLeave)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            geo = JSON.parse(next.geo) as number[][]
          })
        )
      })
    )
)

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const segmentOptions = segments.map((s) => ({ value: s.id, label: s.label }))
const viewOptions = [
  { value: "heatmap", label: "Heatmap" },
  { value: "curves", label: "Curves" }
]

const PANEL = "h-[28.75rem]"

const tipFor = (h: Parameters<typeof TipPanel>[0], seg: Segment, cohort: number, month: number) =>
  TipPanel(h, {
    title: `${COHORTS[cohort]} signups`,
    rows: [
      { label: "Month", value: String(month), line: "none" },
      { label: "Still booking", value: fmtPct(pctOf(seg, cohort, month), 1), color: BLUE, line: "solid" },
      { label: "Clinics", value: `${fmtInt(seg.kept[cohort]![month]!)} of ${fmtInt(seg.size[cohort]!)}`, line: "none" }
    ]
  })

export const CohortRetention = Html.component({
  name: "CohortRetention",
  model: Schema.Struct({
    segment: Schema.String,
    view: Schema.String,
    cohort: Schema.Number,
    month: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ segment: "all", view: "heatmap", cohort: -1, month: -1 }),
  update: {
    PickedSegment: ($, { id }) => $.evolve({ segment: id }),
    PickedView: ($, { id }) => $.evolve({ view: id, cohort: -1, month: -1 }),
    CurveFocus: ($, { cohort, month }) => ($.model.cohort === cohort && $.model.month === month ? $.model : $.evolve({ cohort, month })),
    CurveMoved: ($, { dCohort, dMonth }) => {
      const cohort = $.model.cohort < 0 ? 0 : clamp($.model.cohort + dCohort, 0, COHORTS.length - 1)
      const reach = segments[0]!.kept[cohort]!.length - 1
      const month = $.model.month < 0 ? 1 : clamp($.model.month + dMonth, 0, reach)
      return $.evolve({ cohort, month: Math.min(month, reach) })
    },
    CurveLeft: ($) => ($.model.cohort < 0 ? $.model : $.evolve({ cohort: -1, month: -1 }))
  },
  view: (h, model) => {
    const seg = segments.find((s) => s.id === model.segment) ?? segments[0]!
    const stats = [1, 3, 6].map((m) => ({ m, ...afterMonths(seg, m) }))

    // The cohort that holds best after three months.
    let best = 0
    for (let i = 0; i < COHORTS.length; i++) {
      if (seg.kept[i]![3] !== undefined && pctOf(seg, i, 3) > pctOf(seg, best, 3)) best = i
    }
    const headline = `${COHORTS[best]} signups hold best: ${fmtPct(pctOf(seg, best, 3), 1)} still book after three months.`

    const stat = (id: string, label: string, value: string, sub: string, last = false) =>
      h.div
        .key(id)
        .attr("class", cn("flex flex-col px-5 py-3.5", !last && "border-r border-border"))
        .children(
          h.span.attr("class", "text-sm leading-5 text-muted-foreground").children(label),
          h.span
            .attr("class", "text-[1.75rem] font-semibold leading-9 text-foreground")
            .children(RollingNumber(h, { key: `cohort-${id}`, text: value })),
          h.span.attr("class", "text-xs leading-5 text-muted-foreground").children(sub)
        )

    const heat = () =>
      h.div
        .key("heatmap")
        .attr("class", cn("flex flex-col", PANEL))
        .children(
          h.p.attr("class", "px-5 pt-5 text-sm leading-5 text-muted-foreground").attr("aria-live", "polite").children(headline),
          h.div
            .attr("class", "mt-4 pl-7 pr-6")
            .attr("role", "grid")
            .attr("aria-label", `${seg.label} clinics still booking, by signup month and months since signup`)
            .onMount(GridKeys({ segment: seg.id }))
            .children(
              h.div
                .key("head")
                .attr("role", "row")
                .attr("class", "grid h-6 items-center text-xs text-muted-foreground [grid-template-columns:1fr_60px_7px_repeat(9,76px)] gap-x-0.5")
                .children(
                  h.span.key("signed").attr("role", "columnheader").children("Signed up"),
                  h.span.key("clinics").attr("role", "columnheader").attr("class", "text-right").children("Clinics"),
                  h.span.key("gap").attr("aria-hidden", "true"),
                  ...Array.from({ length: MONTHS }, (_, m) =>
                    h.span.key(`m${m}`).attr("role", "columnheader").attr("class", "text-center").children(String(m))
                  )
                ),
              ...COHORTS.map((cohort, r) =>
                h.div
                  .key(cohort)
                  .attr("role", "row")
                  .attr("class", "grid h-9 items-center text-xs [grid-template-columns:1fr_60px_7px_repeat(9,76px)] gap-x-0.5")
                  .children(
                    h.span.key("name").attr("role", "rowheader").attr("class", "font-medium text-foreground").children(cohort),
                    h.span.key("size").attr("role", "gridcell").attr("class", "text-right tabular-nums text-muted-foreground").children(String(seg.size[r])),
                    h.span.key("gap").attr("aria-hidden", "true"),
                    ...Array.from({ length: MONTHS }, (_, m) => {
                      const reached = seg.kept[r]![m] !== undefined
                      if (!reached) {
                        return h.span
                          .key(`m${m}`)
                          .attr("role", "gridcell")
                          .children(h.span.attr("class", "sr-only").children("Not reached yet"))
                      }
                      const pct = pctOf(seg, r, m)
                      return h.div
                        .key(`m${m}`)
                        .attr("role", "gridcell")
                        .attr("class", "group/cell relative")
                        .children(
                          h.button
                            .key("cell")
                            .attr("type", "button")
                            .attr("data-r", String(r))
                            .attr("data-c", String(m))
                            .attr("tabindex", r === 0 && m === 0 ? "0" : "-1")
                            .attr(
                              "aria-label",
                              `${cohort} signups, month ${m}: ${fmtPct(pct, 1)} still booking, ${seg.kept[r]![m]} of ${seg.size[r]} clinics`
                            )
                            .attr(
                              "class",
                              "flex h-8 w-full items-center justify-center rounded-md text-xs tabular-nums text-foreground outline-none ring-foreground hover:ring-2 focus-visible:ring-2"
                            )
                            .style({ background: shadeOf(pct) })
                            .children(rounded(pct)),
                          h.div
                            .key("tip")
                            .attr("role", "tooltip")
                            .attr(
                              "class",
                              cn(
                                "pointer-events-none absolute top-0 z-20 hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-md",
                                "group-hover/cell:block group-focus-within/cell:block",
                                m >= 5 ? "right-[calc(100%+0.5rem)]" : "left-[calc(100%+0.5rem)]"
                              )
                            )
                            .children(tipFor(h as never, seg, r, m) as never)
                        )
                    })
                  )
              )
            ),
          h.div
            .attr("class", "mt-5 flex items-center gap-4 pl-5 text-xs text-muted-foreground")
            .attr("aria-hidden", "true")
            .children(
              ...shades.map((s) =>
                h.span
                  .key(s.label)
                  .attr("class", "inline-flex items-center gap-1.5")
                  .children(h.span.key("sw").attr("class", "size-3 rounded-[3px]").style({ background: s.color }), s.label)
              )
            )
        )

    const curves = () => {
      const yOf = (pct: number) => (100 - pct) / 80
      const xOf = (m: number) => m / (MONTHS - 1)
      const geo = seg.kept.map((row, i) => row.map((_, m) => yOf(pctOf(seg, i, m))))
      const focused = model.cohort >= 0 && model.month >= 0 && seg.kept[model.cohort]?.[model.month] !== undefined
      const fx = focused ? xOf(model.month) : 0
      const fy = focused ? yOf(pctOf(seg, model.cohort, model.month)) : 0
      const ticks = [100, 80, 60, 40, 20]
      const moved = ({ key }: { readonly key: string }) => {
        if (key === "ArrowRight") return Message.CurveMoved({ dCohort: 0, dMonth: 1 })
        if (key === "ArrowLeft") return Message.CurveMoved({ dCohort: 0, dMonth: -1 })
        if (key === "ArrowDown") return Message.CurveMoved({ dCohort: 1, dMonth: 0 })
        if (key === "ArrowUp") return Message.CurveMoved({ dCohort: -1, dMonth: 0 })
        if (key === "Escape") return Message.CurveLeft()
        return undefined
      }
      return h.div
        .key("curves")
        .attr("class", cn("flex flex-col", PANEL))
        .children(
          h.p.attr("class", "px-5 pt-5 text-sm leading-5 text-muted-foreground").attr("aria-live", "polite").children(headline),
          h.div
            .attr("class", "relative mr-5 mt-[17px] ml-[75px] h-[338px] shrink-0")
            .children(
              h.div
                .key("plot")
                .attr("class", "absolute inset-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/60")
                .attr("role", "application")
                .attr("tabindex", "0")
                .attr("aria-label", "Retention curves, one per signup month. Arrow keys move between months and curves.")
                .on("keydown", moved, { preventDefault: true })
                .on("focus", Message.CurveMoved({ dCohort: 0, dMonth: 0 }))
                .on("blur", Message.CurveLeft())
                .onMount(CurveHover({ geo: JSON.stringify(geo) }))
                .children(
                  ...ticks.map((t) =>
                    h.div
                      .key(`tick-${t}`)
                      .attr("aria-hidden", "true")
                      .attr("class", "pointer-events-none absolute inset-x-0 border-t border-border/70")
                      .style({ top: `${yOf(t) * 100}%` })
                  ),
                  h.svg
                    .key("lines")
                    .attr("viewBox", "0 0 100 100")
                    .attr("preserveAspectRatio", "none")
                    .attr("aria-hidden", "true")
                    .attr("class", "pointer-events-none absolute inset-0 size-full overflow-visible")
                    .children(
                      ...seg.kept
                        .map((row, i) => ({ row, i }))
                        .sort((a, b) => Number(a.i === model.cohort) - Number(b.i === model.cohort))
                        .map(({ row, i }) =>
                          h.path.key(COHORTS[i]!).attrs({
                            d: `M ${row.map((_, m) => `${xOf(m) * 100} ${yOf(pctOf(seg, i, m)) * 100}`).join(" L ")}`,
                            fill: "none",
                            stroke: i === model.cohort ? BLUE : "var(--muted-foreground)",
                            "stroke-opacity": i === model.cohort ? "1" : model.cohort >= 0 ? "0.4" : "0.75",
                            "stroke-width": i === model.cohort ? "2.25" : "1",
                            "stroke-linejoin": "round",
                            "vector-effect": "non-scaling-stroke"
                          })
                        )
                    ),
                  ...ticks.map((t) =>
                    h.span
                      .key(`ylabel-${t}`)
                      .attr("aria-hidden", "true")
                      .attr("class", "pointer-events-none absolute right-full mr-3 -translate-y-1/2 text-xs leading-none tabular-nums text-muted-foreground")
                      .style({ top: `${yOf(t) * 100}%` })
                      .children(`${t}%`)
                  ),
                  ...Array.from({ length: MONTHS }, (_, m) =>
                    h.span
                      .key(`xlabel-${m}`)
                      .attr("aria-hidden", "true")
                      .attr("class", "pointer-events-none absolute top-full mt-4 -translate-x-1/2 text-xs leading-none tabular-nums text-muted-foreground")
                      .style({ left: `${xOf(m) * 100}%` })
                      .children(String(m))
                  ),
                  h.span
                    .key("axis-caption")
                    .attr("aria-hidden", "true")
                    .attr("class", "pointer-events-none absolute left-0 top-full mt-9 -translate-x-[0] text-xs leading-none text-muted-foreground")
                    .style({ marginLeft: "-2px" })
                    .children("Months since signup"),
                  focused
                    ? h.div
                        .key("cross")
                        .attr("aria-hidden", "true")
                        .attr("class", "pointer-events-none absolute inset-y-0 w-px bg-foreground/35")
                        .style({ left: `${fx * 100}%` })
                    : null,
                  focused
                    ? h.span
                        .key("dot")
                        .attr("aria-hidden", "true")
                        .attr("class", "pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-background")
                        .style({ left: `${fx * 100}%`, top: `${fy * 100}%`, borderColor: BLUE })
                    : null,
                  focused
                    ? h.div
                        .key("tip")
                        .attr("role", "status")
                        .attr(
                          "class",
                          cn(
                            "pointer-events-none absolute z-20 rounded-lg border border-border bg-popover text-popover-foreground shadow-md",
                            fx > 0.6 ? "-translate-x-full" : ""
                          )
                        )
                        .style({
                          left: fx > 0.6 ? `calc(${fx * 100}% - 16px)` : `calc(${fx * 100}% + 16px)`,
                          top: `max(0px, calc(${fy * 100}% - 3.75rem))`
                        })
                        .children(tipFor(h as never, seg, model.cohort, model.month) as never)
                    : null
                )
            )
        )
    }

    return MetricCard(h).attr("aria-labelledby", "cohort-retention-title").children(
      MetricHeader(
        h,
        { id: "cohort-retention-title", title: "Clinic retention", subtitle: "Signups, Feb to Oct 2026" },
        RangePicker(h, {
          key: "cohort-retention-segment",
          label: "Clinics",
          options: segmentOptions,
          value: model.segment,
          onChange: (id) => Message.PickedSegment({ id })
        }),
        RangePicker(h, {
          key: "cohort-retention-view",
          label: "View",
          options: viewOptions,
          value: model.view,
          onChange: (id) => Message.PickedView({ id }),
          className: "ml-2"
        })
      ),
      h.div
        .attr("class", "grid grid-cols-3 border-b border-border")
        .children(
          ...stats.map((s, i) =>
            stat(
              `after-${s.m}`,
              `After ${s.m} month${s.m === 1 ? "" : "s"}`,
              fmtPct(s.pct, 1),
              `${fmtInt(s.kept)} of ${fmtInt(s.size)}`,
              i === stats.length - 1
            )
          )
        ),
      model.view === "curves" ? curves() : heat()
    )
  }
})

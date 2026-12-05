// Explained figure: ask a figure why it moved and read the reason and its
// three drivers as they stream in. The explanation is canned sample text,
// streamed word by word from an Effect Stream (see _ai-kit); Stop or Escape
// interrupts that stream.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import type { AnyH, ChartChild } from "@/components/ui/charts/chart-context"
import { Line } from "@/components/ui/charts/line"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { curveLinear } from "@/components/ui/charts/visx-shapes"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Caret, Icon, makeStreamer, RotateCcwIcon, SparkleMark, SparklesIcon, StopGlyph, tokenize } from "./_ai-kit"
import { BLUE, ChartBridge, fitDomain, MUTED_LINE, TipPanel, XLabels } from "./_metrics"
import { RollingNumber } from "./_roll"
import { ArrowUp } from "@/lib/icons"

// ----- Sample data ---------------------------------------------------------------

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const
const THIS_WEEK = [150, 191, 180, 226, 220, 172, 145] as const
const LAST_WEEK = [133, 128, 155, 160, 177, 167, 150] as const
const TOTAL = THIS_WEEK.reduce((a, b) => a + b, 0)
/** Sample figures: the week before is the 1,184 visits the 8.4 percent is measured against. */
const CHANGE = 8.4
/** The week starts Monday, October 26, 2026. */
const DATES = DAYS.map((_, i) => new Date(2026, 9, 26 + i))
const FIT = fitDomain(107, 269)

interface Driver {
  readonly title: string
  readonly detail: string
  readonly value: number
  /** The day the marker sits on. */
  readonly day: number
  readonly dot: string
  readonly bar: string
}

const SUMMARY =
  "Booked visits rose on last week, mostly because fewer patients missed their slot. Two changes did most of the work, and one closure held the gain back."
const DRIVERS: ReadonlyArray<Driver> = [
  { title: "Reminder texts went out a day earlier", detail: "Fewer missed slots from Tuesday", value: 64, day: 1, dot: "bg-blue-400", bar: "bg-blue-400" },
  { title: "Mill Lane opened evening slots", detail: "Three new slots on Thursday", value: 59, day: 3, dot: "bg-green-400", bar: "bg-green-400" },
  { title: "Northgate room 2 closed for repairs", detail: "Visits moved to next week", value: -23, day: 5, dot: "bg-orange-400", bar: "bg-orange-400" }
]
const FOLLOW_UPS: ReadonlyArray<{ readonly q: string; readonly a: string }> = [
  { q: "Will it last?", a: "Probably. Earlier reminders now run every day, and Mill Lane has booked its evening slots two weeks ahead." },
  { q: "Which clinic grew most?", a: "Mill Lane grew most, up 11 percent on last week, nearly all of it from the new evening slots." },
  { q: "When does Northgate reopen?", a: "Room 2 reopens on Monday, so next week should win back most of the 23 visits that moved." }
]

/** Every streamed piece, in the order it arrives. */
const SEGMENTS: ReadonlyArray<ReadonlyArray<string>> = [
  tokenize(SUMMARY),
  ...DRIVERS.flatMap((d) => [tokenize(d.title), tokenize(d.detail)])
]
const MAIN_TOTAL = SEGMENTS.reduce((sum, s) => sum + s.length, 0)
const FOLLOW_TOKENS = FOLLOW_UPS.map((f) => tokenize(f.a))
const WORD_MS = 42

/** The words of segment `i` shown after `tick` words have streamed. */
const wordsOf = (tick: number, i: number) => {
  let before = 0
  for (let j = 0; j < i; j++) before += SEGMENTS[j]!.length
  return Math.max(0, Math.min(SEGMENTS[i]!.length, tick - before))
}
const shown = (tick: number, i: number) => SEGMENTS[i]!.slice(0, wordsOf(tick, i)).join("")
const complete = (tick: number, i: number) => wordsOf(tick, i) === SEGMENTS[i]!.length

// ----- Component -------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Explained: {},
  Stopped: {},
  Hidden: {},
  Tick: { n: Schema.Number },
  Asked: { index: Schema.Number }
})

const Streamer = makeStreamer("InsightStreamer", (n) => Message.Tick({ n }))

export const AiInsightCard = Html.component({
  name: "AiInsightCardBlock",
  model: Schema.Struct({
    /** idle: the chart alone. streaming, done, stopped: the explanation is open. */
    phase: Schema.Literals(["idle", "streaming", "done", "stopped"]),
    run: Schema.Number,
    tick: Schema.Number,
    /** The follow-up question asked, or -1. */
    follow: Schema.Number,
    followTick: Schema.Number,
    followOn: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ phase: "idle" as const, run: 0, tick: 0, follow: -1, followTick: 0, followOn: false }),
  update: {
    Explained: ($) => $.model.phase === "streaming" ? $.model : $.evolve({ phase: "streaming", run: $.model.run + 1, tick: 0, follow: -1, followTick: 0, followOn: false }),
    Stopped: ($) =>
      $.model.phase === "streaming"
        ? $.evolve({ phase: "stopped" })
        : $.model.followOn
        ? $.evolve({ followOn: false })
        : $.model,
    Hidden: ($) => $.evolve({ phase: "idle", run: $.model.run + 1, tick: 0, follow: -1, followTick: 0, followOn: false }),
    Tick: ($, { n }) => {
      const m = $.model
      if (m.phase === "streaming") return $.evolve(n >= MAIN_TOTAL ? { tick: MAIN_TOTAL, phase: "done" } : { tick: n })
      if (m.followOn) {
        const total = FOLLOW_TOKENS[m.follow]?.length ?? 0
        return $.evolve(n >= total ? { followTick: total, followOn: false } : { followTick: n })
      }
      return m
    },
    Asked: ($, { index }) =>
      $.model.phase === "done"
        ? $.evolve({ follow: index, followTick: 0, followOn: true, run: $.model.run + 1 })
        : $.model
  },
  view: (h, model) => {
    const streaming = model.phase === "streaming"
    const open = model.phase !== "idle"
    const tick = model.tick
    const followTokens = model.follow >= 0 ? FOLLOW_TOKENS[model.follow]! : []
    const activeTotal = streaming ? MAIN_TOTAL : followTokens.length
    const busy = streaming || model.followOn

    const rows = DATES.map((date, i) => ({
      date,
      cur: THIS_WEEK[i]!,
      prev: LAST_WEEK[i]!,
      curT: FIT.to(THIS_WEEK[i]!),
      prevT: FIT.to(LAST_WEEK[i]!)
    }))

    // The numbered markers over the chart: a plain digit while its driver is
    // being written, a colored dot once the driver is complete.
    const markers: ChartChild = {
      kind: "InsightMarkers",
      layer: "post",
      overlay: (ah: AnyH, ctx) =>
        ah.div
          .key("insight-markers")
          .attr("class", "pointer-events-none absolute left-0 top-0 h-full w-full")
          .attr("aria-hidden", "true")
          .children(
            ...DRIVERS.map((d, i) => {
              const row = ctx.data[d.day]
              const x = row === undefined ? 0 : (ctx.xScale(ctx.xAccessor(row)) ?? 0)
              const y = ctx.yScale(FIT.to(THIS_WEEK[d.day]!)) ?? 0
              const started = open && wordsOf(tick, 1 + i * 2) > 0
              const done = open && complete(tick, 2 + i * 2)
              return ah.span
                .key(`marker-${i}`)
                .attr(
                  "class",
                  cn(
                    "absolute inline-flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300",
                    started ? "opacity-100" : "scale-75 opacity-0",
                    done ? cn(d.dot, "text-background") : "text-muted-foreground"
                  )
                )
                .style({ left: `${ctx.margin.left + x}px`, top: `${ctx.margin.top + y - 18}px` })
                .children(String(i + 1))
            })
          )
    }

    const chart = AreaChart(h as AnyH, {
      key: "ai-insight-chart",
      data: rows,
      aspectRatio: "",
      className: "h-[9.4rem] w-full",
      margin: { top: 6, right: 0, bottom: 28, left: 0 },
      yScaleDomainMax: FIT.max,
      children: [
        Area({
          dataKey: "curT",
          fill: BLUE,
          stroke: BLUE,
          strokeWidth: 1.75,
          fillOpacity: 0.14,
          gradientToOpacity: 0.1,
          showHighlight: false,
          curve: curveLinear
        }),
        Line({
          dataKey: "prevT",
          stroke: MUTED_LINE,
          strokeWidth: 1.25,
          dashFromIndex: 0,
          dashArray: "3,3",
          fadeEdges: false,
          curve: curveLinear,
          showHighlight: false
        }),
        XLabels(DAYS.map((label, index) => ({ index, label, align: index === 0 ? "start" : index === DAYS.length - 1 ? "end" : "center" }))),
        markers,
        ChartTooltip({
          showDatePill: false,
          dotSize: 5,
          content: (tipH, { point }) =>
            TipPanel(tipH, {
              title: DAYS[(point.date as Date).getDay() === 0 ? 6 : (point.date as Date).getDay() - 1]!,
              rows: [
                { label: "This week", value: `${point.cur as number} visits`, color: BLUE, line: "solid" },
                { label: "Last week", value: `${point.prev as number} visits`, color: MUTED_LINE, line: "dashed" }
              ]
            })
        }),
        ChartBridge({
          label: "Booked visits by day, this week against last week. Arrow keys read each day.",
          announce: (point) =>
            `${DAYS[(point.date as Date).getDay() === 0 ? 6 : (point.date as Date).getDay() - 1]}: ${point.cur as number} visits, last week ${point.prev as number}`
        })
      ]
    } as never)

    const legend = h.div.attr("class", "mt-1 flex items-center gap-4 text-xs text-muted-foreground").attr("aria-hidden", "true").children(
      h.span.attr("class", "flex items-center gap-1.5").children(
        h.span.attr("class", "h-0 w-3 border-t-2 border-solid").style({ borderColor: BLUE }),
        "This week"
      ),
      h.span.attr("class", "flex items-center gap-1.5").children(
        h.span.attr("class", "h-0 w-3 border-t border-dashed").style({ borderColor: MUTED_LINE }),
        "Last week"
      )
    )

    const action = streaming
      ? Button(h, { variant: "default", className: "h-8 gap-2 px-3 text-sm font-semibold" })
          .key("act")
          .attr("type", "button")
          .attr("aria-label", "Stop explaining")
          .on("click", Message.Stopped())
          .children(StopGlyph(h), "Stop")
      : open
      ? Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold" })
          .key("act")
          .attr("type", "button")
          .on("click", Message.Hidden())
          .children(Icon(h, SparklesIcon, { className: "size-4" }), "Hide")
      : Button(h, { variant: "default", className: "h-8 gap-2 px-3 text-sm font-semibold" })
          .key("act")
          .attr("type", "button")
          .attr("aria-label", "Explain why booked visits moved")
          .on("click", Message.Explained())
          .children(Icon(h, SparklesIcon, { className: "size-4" }), "Explain")

    const driver = (d: Driver, i: number) => {
      const titleAt = 1 + i * 2
      const detailAt = 2 + i * 2
      const started = wordsOf(tick, titleAt) > 0
      const done = complete(tick, detailAt)
      const max = Math.max(...DRIVERS.map((x) => Math.abs(x.value)))
      return h.li
        .key(`driver-${i}`)
        .attr("class", cn("flex items-start gap-3 transition-opacity duration-300", started ? "opacity-100" : "opacity-0"))
        .children(
          h.span
            .attr("aria-hidden", "true")
            .attr(
              "class",
              cn(
                "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-300",
                done ? cn(d.dot, "text-background") : "text-muted-foreground"
              )
            )
            .children(String(i + 1)),
          h.div.attr("class", "min-w-0 flex-1").children(
            h.div.attr("class", "flex items-baseline justify-between gap-4").children(
              h.div.attr("class", "min-w-0").children(
                h.p.attr("class", "text-sm leading-5 text-foreground").children(shown(tick, titleAt)),
                h.p.attr("class", "min-h-4 text-xs leading-4 text-muted-foreground").children(shown(tick, detailAt))
              ),
              h.span
                .attr(
                  "class",
                  cn(
                    "text-sm tabular-nums transition-opacity duration-300",
                    d.value < 0 ? "text-orange-400" : "text-green-400",
                    done ? "opacity-100" : "opacity-0"
                  )
                )
                .children(
                  `${d.value > 0 ? "+" : "-"}${Math.abs(d.value)}`,
                  h.span.attr("class", "sr-only").children(" visits")
                )
            ),
            h.div.attr("aria-hidden", "true").attr("class", "mt-1.5 h-1 rounded-full").children(
              h.div
                .attr("class", cn("h-1 rounded-full transition-[width] duration-700 ease-out", d.bar))
                .style({ width: done ? `${(Math.abs(d.value) / max) * 100}%` : "0%" })
            )
          )
        )
    }

    const status = streaming
      ? "Explaining why booked visits moved"
      : model.phase === "done"
      ? "Explanation ready"
      : model.phase === "stopped"
      ? "Stopped"
      : ""

    return h.section
      .attr("class", "w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .attr("aria-label", "Booked visits this week")
      .onMount(Streamer({ run: model.run, on: busy, total: activeTotal, ms: WORD_MS }))
      .on(
        "keydown",
        ({ key }: { readonly key: string }) => (key === "Escape" && busy ? Message.Stopped() : undefined),
        { preventDefault: false }
      )
      .children(
        h.div.attr("class", "px-5 pt-5").children(
          h.div.attr("class", "flex items-start justify-between gap-4").children(
            h.div.children(
              h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("Booked visits this week"),
              h.div.attr("class", "mt-1 flex items-baseline gap-2").children(
                RollingNumber(h, { key: "total", text: new Intl.NumberFormat("en-US").format(TOTAL), className: "text-3xl font-semibold leading-9 text-foreground" }),
                h.span.attr("class", "inline-flex items-center gap-0.5 text-xs font-semibold text-green-400").children(
                  Icon(h, ArrowUp, { className: "size-3.5" }),
                  h.span.attr("class", "sr-only").children("Up"),
                  `${CHANGE.toFixed(1)}%`
                ),
                h.span.attr("class", "text-xs text-muted-foreground").children("on last week")
              )
            ),
            action
          ),
          h.div.attr("class", "mt-2 h-[9.4rem]").children(chart),
          legend,
          h.div.attr("class", "pb-5")
        ),
        h.p.attr("role", "status").attr("class", "sr-only").children(status),
        open
          ? h.div.key("explanation").attr("class", "border-t border-border px-5 pb-5 pt-6").children(
              h.div.attr("class", "flex items-start gap-3").children(
                SparkleMark(h, "mt-1 size-4"),
                h.p.attr("class", "min-h-12 flex-1 text-base leading-6 text-foreground").children(
                  shown(tick, 0),
                  streaming && wordsOf(tick, 0) < SEGMENTS[0]!.length ? Caret(h) : ""
                )
              ),
              h.div.attr("class", "mt-5 px-2").children(
                h.p.attr("class", "text-xs leading-4 text-muted-foreground").children("What moved it"),
                h.ol.attr("class", "mt-4 flex flex-col gap-3.5").children(DRIVERS.map(driver))
              ),
              h.div.attr("class", "mt-5 flex flex-wrap items-center gap-2").children(
                ...FOLLOW_UPS.map((f, i) =>
                  Button(h, { variant: "outline", className: cn("h-9 px-3 text-sm font-semibold", model.follow === i && "bg-secondary") })
                    .key(`follow-${i}`)
                    .attr("type", "button")
                    .attr("aria-pressed", model.follow === i ? "true" : "false")
                    .attr("disabled", model.phase === "done" && !model.followOn ? undefined : "")
                    .on("click", Message.Asked({ index: i }))
                    .children(f.q)
                ),
                h.span.attr("class", "ml-auto").children(
                  Button(h, { variant: "ghost", className: "h-9 gap-2 px-3 text-sm font-semibold" })
                    .attr("type", "button")
                    .attr("aria-disabled", streaming ? "true" : undefined)
                    .on("click", Message.Explained())
                    .children(Icon(h, RotateCcwIcon, { className: "size-4" }), "Retry")
                )
              ),
              model.follow >= 0
                ? h.p
                    .key(`answer-${model.follow}`)
                    .attr("class", "mt-4 min-h-5 text-sm leading-5 text-muted-foreground")
                    .attr("aria-live", "polite")
                    .children(
                      followTokens.slice(0, model.followTick).join(""),
                      model.followOn ? Caret(h) : ""
                    )
                : ""
            )
          : ""
      )
  }
})

// Account health: one account's score, renewal date and five signals, with a
// written summary and a next step. The 30 and 90 day picker changes every
// change figure and trend line; "Write again" writes a new summary after a
// short wait; "Add to my tasks" files the next step.
import { line } from "d3-shape"
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Icon, ArrowUp, Calendar, Check, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  ArrowDownIcon,
  BellIcon,
  GlobeIcon,
  MessageSquareIcon,
  Panel,
  PanelHeader,
  rng,
  RotateCwIcon,
  SparklesIcon,
  type Status,
  statusLabel,
  UsersIcon
} from "./_charts-kit"
import { RangePicker } from "./_metrics"
import { RollingNumber } from "./_roll"

type Period = "30" | "90"

interface Signal {
  readonly id: string
  readonly label: string
  readonly icon: typeof Calendar
  /** The current reading, the same over either period. */
  readonly value: string
  readonly status: Status
  /** Change over the period, in percent. */
  readonly delta: Record<Period, number>
  readonly seed: number
}

const signals: ReadonlyArray<Signal> = [
  { id: "bookings", label: "Bookings made", icon: Calendar, value: "395 a week", status: "risk", delta: { "30": -12.6, "90": -26.2 }, seed: 3 },
  { id: "staff", label: "Staff signing in", icon: UsersIcon as never, value: "14 a day", status: "watch", delta: { "30": -10.1, "90": -26.3 }, seed: 7 },
  { id: "support", label: "Support requests", icon: MessageSquareIcon as never, value: "6 open", status: "watch", delta: { "30": 27.3, "90": 200 }, seed: 11 },
  { id: "reminders", label: "Reminders sent", icon: BellIcon as never, value: "98.5%", status: "good", delta: { "30": 0.1, "90": 0.4 }, seed: 17 },
  { id: "online", label: "Booked online", icon: GlobeIcon as never, value: "62.5%", status: "good", delta: { "30": 3.6, "90": 15.1 }, seed: 23 }
]

/** A noisy trend line that ends in the direction of `delta`; a large rise is capped to keep it on the page. */
const trendLine = (seed: number, points: number, delta: number): ReadonlyArray<number> => {
  const next = rng(seed)
  const end = delta >= 0 ? 1 + Math.min(delta, 60) / 100 : 1 / (1 + Math.abs(delta) / 100)
  return Array.from({ length: points }, (_, i) => {
    const t = i / (points - 1)
    return 1 + (end - 1) * t + (next() - 0.5) * 0.09
  })
}

const SPARK = { width: 80, height: 24 }

const sparkPath = (values: ReadonlyArray<number>) => {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo || 1
  const draw = line<number>()
    .x((_, i) => (i / (values.length - 1)) * SPARK.width)
    .y((v) => 2 + (1 - (v - lo) / span) * (SPARK.height - 4))
  return draw(values as number[]) ?? ""
}

const summaries = [
  "Bookings fell 26.2% in 90 days and fewer staff sign in. Patients still book online.",
  "Staff sign-ins are down 26.3% and 6 support requests are open. Reminders still arrive.",
  "Bookings keep falling while support requests climb. Online booking is holding steady."
] as const

const SCORE = 58
const RENEWS = { label: "Dec 12", daysLeft: 42, termDays: 365 }

const band = (score: number): Status => (score >= 75 ? "good" : score >= 50 ? "watch" : "risk")
const dot: Record<Status, string> = {
  good: "bg-[oklch(0.8_0.13_152)]",
  watch: "bg-[oklch(0.85_0.15_88)]",
  risk: "bg-[oklch(0.8_0.12_45)]"
}

const Message = UiSchema.TaggedEnum({
  ChangedPeriod: { value: Schema.String },
  Rewrite: {},
  Rewritten: { run: Schema.Number },
  AddedTask: {}
})

const Write = Command.make("AccountHealthWrite", { args: { run: Schema.Number } }, ({ run }) =>
  Effect.sleep(1100).pipe(Effect.as(Message.Rewritten({ run })))
)

export const AccountHealth = Html.component({
  name: "AccountHealth",
  model: Schema.Struct({
    period: Schema.String,
    summary: Schema.Number,
    writing: Schema.Boolean,
    run: Schema.Number,
    added: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ period: "30", summary: 0, writing: false, run: 0, added: false }),
  update: {
    ChangedPeriod: ($, { value }) => $.evolve({ period: value === "90" ? "90" : "30" }),
    Rewrite: ($) =>
      $.model.writing ? $.model : $.evolve({ writing: true, run: $.model.run + 1 }).run(Write.make({ run: $.model.run + 1 })),
    Rewritten: ($, { run }) =>
      run !== $.model.run ? $.model : $.evolve({ writing: false, summary: ($.model.summary + 1) % summaries.length }),
    AddedTask: ($) => $.evolve({ added: true })
  },
  view: (h, model) => {
    const period: Period = model.period === "90" ? "90" : "30"
    const status = band(SCORE)
    const elapsed = ((RENEWS.termDays - RENEWS.daysLeft) / RENEWS.termDays) * 100
    const points = period === "90" ? 90 : 30
    const drop = period === "90" ? 9 : 4

    const signalRow = (s: Signal) => {
      const delta = s.delta[period]
      const up = delta >= 0
      return h.div
        .key(`signal-${s.id}`)
        .attr("role", "listitem")
        .attr("class", "flex h-11 items-center gap-3 text-sm")
        .children(
          h.span
            .key("label")
            .attr("class", "flex min-w-0 flex-1 items-center gap-3")
            .children(
              Icon(h, s.icon, { className: "size-4 shrink-0 text-muted-foreground" }),
              h.span.attr("class", "truncate text-foreground").children(s.label)
            ),
          h.span.key("value").attr("class", "w-28 shrink-0 text-right tabular-nums text-foreground").children(s.value),
          h.span
            .key("spark")
            .attr("class", "block w-20 shrink-0")
            .attr("aria-hidden", "true")
            .children(
              h.svg
                .attrs({ viewBox: `0 0 ${SPARK.width} ${SPARK.height}`, width: String(SPARK.width), height: String(SPARK.height), class: "block overflow-visible" })
                .children(
                  h.path.attrs({
                    d: sparkPath(trendLine(s.seed, points, delta)),
                    fill: "none",
                    stroke: "color-mix(in oklch, var(--muted-foreground) 75%, transparent)",
                    "stroke-width": "1.25",
                    "stroke-linejoin": "round",
                    "stroke-linecap": "round"
                  })
                )
            ),
          h.span
            .key("delta")
            .attr("class", "flex w-16 shrink-0 items-center justify-end gap-1 text-xs tabular-nums text-muted-foreground")
            .children(
              Icon(h, up ? ArrowUp : ArrowDownIcon, { className: "size-3" }),
              h.span.attr("class", "sr-only").children(up ? "Up" : "Down"),
              RollingNumber(h, { key: `delta-${s.id}`, text: `${Math.abs(delta).toFixed(1)}%` })
            ),
          h.span
            .key("status")
            .attr("class", "flex w-16 shrink-0 items-center gap-1.5 text-sm text-foreground")
            .children(h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", dot[s.status])), statusLabel[s.status])
        )
    }

    return Panel(h, { labelledBy: "account-health-title" }).children(
      PanelHeader(
        h,
        { id: "account-health-title", title: "Calder and Wren Physiotherapy", subtitle: "Group plan, 5 clinics", className: "border-b-0 pb-3 pt-5" },
        RangePicker(h, {
          key: "account-health-period",
          label: "Trend period",
          options: [
            { value: "30", label: "30 days" },
            { value: "90", label: "90 days" }
          ],
          value: period,
          onChange: (value) => Message.ChangedPeriod({ value })
        })
      ),
      h.div
        .key("score")
        .attr("class", "flex items-center gap-10 border-b border-border px-5 pb-3 pt-2")
        .children(
          h.div
            .key("score-figure")
            .attr("class", "shrink-0")
            .children(
              h.p
                .attr("class", "flex items-baseline gap-3")
                .children(
                  h.span.attr("class", "text-5xl font-medium leading-none tracking-tight text-foreground tabular-nums").children(String(SCORE)),
                  h.span.attr("class", "text-sm text-muted-foreground").children("of 100")
                ),
              h.p
                .attr("class", "mt-3 flex items-center gap-2 text-sm text-foreground")
                .children(
                  h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", dot[status])),
                  statusLabel[status],
                  h.span.attr("class", "sr-only").children(`. Down ${drop} points in ${period} days.`)
                )
            ),
          h.div
            .key("renewal")
            .attr("class", "min-w-0 flex-1")
            .children(
              h.p.attr("class", "text-sm text-muted-foreground").children(`Renews ${RENEWS.label}, ${RENEWS.daysLeft} days left`),
              h.div
                .attr("class", "relative mt-4 h-2")
                .attr("role", "img")
                .attr("aria-label", `${elapsed.toFixed(0)}% of the plan term has passed`)
                .children(
                  h.div.key("fill").attr("class", "h-full rounded-full bg-primary").style({ width: `${elapsed}%` }),
                  h.div
                    .key("tick")
                    .attr("class", "absolute -top-1 h-4 w-0.5 rounded-full bg-foreground")
                    .style({ left: `${elapsed}%` })
                )
            )
        ),
      h.div
        .key("signals")
        .attr("role", "list")
        .attr("aria-label", "Signals")
        .attr("class", "border-b border-border px-5 py-2")
        .children(...signals.map(signalRow)),
      h.div
        .key("notes")
        .attr("class", "grid grid-cols-2")
        .children(
          h.div
            .key("summary")
            .attr("class", "flex flex-col justify-between gap-8 border-r border-border p-5")
            .children(
              h.div
                .attr("class", "flex items-start gap-2")
                .children(
                  Icon(h, SparklesIcon, { className: "mt-1 size-4 shrink-0 text-muted-foreground" }),
                  h.p
                    .attr("aria-live", "polite")
                    .attr("class", cn("text-sm leading-6 text-foreground motion-safe:transition-opacity", model.writing ? "opacity-50" : "opacity-100"))
                    .children(summaries[model.summary] ?? summaries[0]),
                  h.span.attr("class", "sr-only").children(model.writing ? "Writing a new summary" : "")
                ),
              h.div
                .attr("class", "flex")
                .children(
                  Button(h, { variant: "outline" })
                    .class("h-8 gap-2 px-3")
                    .attr("disabled", model.writing ? "" : undefined)
                    .on("click", Message.Rewrite())
                    .children(
                      Icon(h, RotateCwIcon, { className: cn("size-4", model.writing ? "motion-safe:animate-spin" : "") }),
                      model.writing ? "Writing" : "Write again"
                    )
                )
            ),
          h.div
            .key("next")
            .attr("class", "flex flex-col justify-between gap-8 p-5")
            .children(
              h.div
                .children(
                  h.h3.attr("class", "sr-only").children("Next step"),
                  h.p.attr("class", "text-sm font-medium leading-6 text-foreground").children("Call Tomas Lindqvist by Nov 14 about staff sign-ins")
                ),
              h.div
                .attr("class", "flex")
                .children(
                  model.added
                    ? Button(h, { variant: "secondary" })
                      .key("added")
                      .class("h-8 gap-2 px-3")
                      .attr("aria-live", "polite")
                      .attr("disabled", "")
                      .children(Icon(h, Check, { className: "size-4" }), "Added to my tasks")
                    : Button(h, { variant: "default" })
                      .key("add")
                      .class("h-8 gap-2 px-3")
                      .on("click", Message.AddedTask())
                      .children(Icon(h, Plus, { className: "size-4" }), "Add to my tasks")
                )
            )
        )
    )
  }
})


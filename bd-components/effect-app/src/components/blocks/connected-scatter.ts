// Connected scatter: two measures move together month by month against a
// target zone. Cost per clinic runs along the bottom and months to earn it
// back up the side; the line joins one dot per month. Play steps through the
// months (Pause stops it) and the scrubber jumps to any month; the figures on
// the right follow the month. A channel picker narrows the series.
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  fmt,
  fmtDec,
  fmtUsd,
  hue,
  ink,
  inkClass,
  Panel,
  PanelHeader,
  PauseIcon,
  PlayIcon,
  StatusMark,
  SyncValue
} from "./_charts-kit"
import { RangePicker } from "./_metrics"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Data: twelve months, November 2025 to October 2026
// -----------------------------------------------------------------------------

const MONTHS = ["Nov 2025", "Dec 2025", "Jan 2026", "Feb 2026", "Mar 2026", "Apr 2026", "May 2026", "Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026"] as const
const LAST = MONTHS.length - 1

type ChannelId = "all" | "referrals" | "search" | "events"

interface MonthRow {
  readonly spend: number
  readonly won: number
  /** Gross income a month from one clinic. */
  readonly gross: number
  readonly months: number
}

const allSpend = [51910, 54170, 63730, 57010, 58300, 59530, 54530, 51970, 57570, 58780, 65010, 65520]
const allWon = [29, 28, 35, 32, 35, 38, 38, 37, 41, 39, 43, 43]
const allPayback = [14.2, 15.3, 14.7, 14.6, 13.9, 12.9, 11.8, 11.2, 10.8, 11.3, 11.2, 11.3]
const allGross = allSpend.map((s, i) => Math.round(s / allWon[i]! / allPayback[i]!))

const refWon = [9, 8, 10, 9, 11, 11, 12, 12, 13, 12, 13, 13]
const refCost = [820, 835, 810, 790, 780, 770, 760, 765, 775, 790, 780, 770]
const searchWon = [11, 11, 14, 13, 14, 15, 15, 15, 17, 16, 18, 18]
const eventCost = [2400, 2480, 2350, 2390, 2330, 2300, 2280, 2290, 2310, 2330, 2300, 2290]

const eventsWon = allWon.map((w, i) => w - refWon[i]! - searchWon[i]!)
const refSpend = refWon.map((w, i) => w * refCost[i]!)
const eventsSpend = eventsWon.map((w, i) => w * eventCost[i]!)
const searchSpend = allSpend.map((s, i) => s - refSpend[i]! - eventsSpend[i]!)

const series = (spend: ReadonlyArray<number>, won: ReadonlyArray<number>, grossFactor: number): ReadonlyArray<MonthRow> =>
  spend.map((s, i) => {
    const gross = Math.round(allGross[i]! * grossFactor)
    return { spend: s, won: won[i]!, gross, months: s / won[i]! / gross }
  })

const channels: Record<ChannelId, { readonly label: string; readonly rows: ReadonlyArray<MonthRow> }> = {
  all: {
    label: "all channels",
    rows: allSpend.map((s, i) => ({ spend: s, won: allWon[i]!, gross: allGross[i]!, months: allPayback[i]! }))
  },
  referrals: { label: "referrals", rows: series(refSpend, refWon, 0.93) },
  search: { label: "search ads", rows: series(searchSpend, searchWon, 1.05) },
  events: { label: "events", rows: series(eventsSpend, eventsWon, 1) }
}

const TARGET_COST = 1500
const TARGET_MONTHS = 12
const cost = (r: MonthRow) => r.spend / r.won
const inTarget = (r: MonthRow) => Math.round(cost(r)) < TARGET_COST && r.months <= TARGET_MONTHS

// The plot's axes. The target zone is the lower left corner.
const X = { lo: 300, hi: 2700, ticks: [300, 900, 1500, 2100, 2700] }
const Y = { lo: 2, hi: 22, ticks: [22, 17, 12, 7, 2] }
const px = (c: number) => ((c - X.lo) / (X.hi - X.lo)) * 100
const py = (m: number) => ((Y.hi - m) / (Y.hi - Y.lo)) * 100
const PLOT_HEIGHT = 382

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedChannel: { value: Schema.String },
  Scrubbed: { index: Schema.Number },
  TogglePlay: {},
  Ticked: { run: Schema.Number }
})

const Tick = Command.make("ConnectedScatterTick", { args: { run: Schema.Number } }, ({ run }) =>
  Effect.sleep(700).pipe(Effect.as(Message.Ticked({ run })))
)

const channelOptions = [
  { value: "all", label: "All" },
  { value: "referrals", label: "Referrals" },
  { value: "search", label: "Search ads" },
  { value: "events", label: "Events" }
] as const

export const ConnectedScatter = Html.component({
  name: "ConnectedScatter",
  model: Schema.Struct({ channel: Schema.String, index: Schema.Number, playing: Schema.Boolean, run: Schema.Number }),
  message: Message
}).make({
  init: () => ({ channel: "all", index: LAST, playing: false, run: 0 }),
  update: {
    PickedChannel: ($, { value }) => $.evolve({ channel: value }),
    Scrubbed: ($, { index }) => $.evolve({ index: Math.min(LAST, Math.max(0, index)), playing: false, run: $.model.run + 1 }),
    TogglePlay: ($) => {
      if ($.model.playing) return $.evolve({ playing: false, run: $.model.run + 1 })
      const run = $.model.run + 1
      // Pressing Play at the end starts again from the first month.
      return $.evolve({ playing: true, run, index: $.model.index >= LAST ? 0 : $.model.index }).run(Tick.make({ run }))
    },
    Ticked: ($, { run }) => {
      if (run !== $.model.run || !$.model.playing) return $.model
      const index = $.model.index + 1
      if (index >= LAST) return $.evolve({ index: LAST, playing: false })
      return $.evolve({ index }).run(Tick.make({ run }))
    }
  },
  view: (h, model) => {
    const id = (model.channel in channels ? model.channel : "all") as ChannelId
    const channel = channels[id]
    const rows = channel.rows
    const index = model.index
    const row = rows[index]!
    const ok = inTarget(row)
    const status = ok ? "good" : "risk"
    const points = rows.map((r) => ({ x: px(cost(r)), y: py(r.months) }))
    const path = (n: number) => points.slice(0, n + 1).map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(" ")
    const dotAt = (p: { x: number; y: number }) => ({ left: `${p.x}%`, top: `${p.y}%` })
    const pct = (index / LAST) * 100
    const labelPill = (text: string, p: { x: number; y: number }, key: string) =>
      h.span
        .key(key)
        .attr("aria-hidden", "true")
        .attr("class", "absolute -translate-x-1/2 whitespace-nowrap rounded px-1 text-xs leading-4 text-muted-foreground")
        .style({ left: `${p.x}%`, top: `calc(${p.y}% + 10px)`, background: "color-mix(in oklch, var(--background) 80%, transparent)" })
        .children(text)

    const stat = (label: string, value: string, key: string) =>
      h.div
        .key(key)
        .children(
          h.dt.attr("class", "text-sm text-muted-foreground").children(label),
          h.dd.attr("class", "mt-1 text-2xl font-semibold leading-8 tracking-tight text-foreground").children(RollingNumber(h, { key: `${key}-value`, text: value }))
        )

    const description =
      `${row_label(index)}, ${channel.label}: ${fmtUsd(cost(row))} to win a clinic, earned back in ${fmtDec(row.months)} months at ${fmtUsd(row.gross)} a month. ` +
      `${ok ? "In target." : "Out of target."}`

    return Panel(h, { labelledBy: "connected-scatter-title" }).children(
      PanelHeader(
        h,
        { id: "connected-scatter-title", title: "Cost of new clinics", subtitle: "Target: under $1,500, back in 12 months" },
        RangePicker(h, {
          key: "connected-scatter-channel",
          label: "Channel",
          options: channelOptions,
          value: id,
          onChange: (value) => Message.PickedChannel({ value })
        })
      ),
      h.div
        .key("body")
        .attr("class", "grid grid-cols-[1fr_18rem]")
        .children(
          h.div
            .key("chart")
            .attr("class", "min-w-0 p-5")
            .children(
              h.p.attr("class", "text-xs text-muted-foreground").children("Months to earn back"),
              h.div
                .attr("class", "mt-2 flex")
                .attr("role", "img")
                .attr(
                  "aria-label",
                  `Cost per clinic against months to earn it back, month by month, for ${channel.label}. The axes start at ${fmtUsd(X.lo)} and ${Y.lo} months. ${description}`
                )
                .children(
                  h.div
                    .key("y")
                    .attr("aria-hidden", "true")
                    .attr("class", "relative w-8 shrink-0 text-xs tabular-nums text-muted-foreground")
                    .style({ height: `${PLOT_HEIGHT}px` })
                    .children(
                      ...Y.ticks.map((t) =>
                        h.span
                          .key(`y-${t}`)
                          .attr("class", "absolute right-3 -translate-y-1/2 leading-none")
                          .style({ top: `${py(t)}%` })
                          .children(String(t))
                      )
                    ),
                  h.div
                    .key("plot")
                    .attr("class", "relative min-w-0 flex-1")
                    .style({ height: `${PLOT_HEIGHT}px` })
                    .children(
                      ...Y.ticks.slice(0, -1).map((t) =>
                        h.div.key(`grid-${t}`).attr("aria-hidden", "true").attr("class", "absolute inset-x-0 border-t border-border/70").style({ top: `${py(t)}%` })
                      ),
                      h.div
                        .key("zone")
                        .attr("aria-hidden", "true")
                        .attr("class", "absolute bottom-0 left-0 border-r border-t border-dashed border-foreground/70")
                        .style({
                          width: `${px(TARGET_COST)}%`,
                          height: `${100 - py(TARGET_MONTHS)}%`,
                          background: "color-mix(in oklch, var(--color-green-400) 14%, transparent)"
                        })
                        .children(h.span.attr("class", "absolute bottom-2 left-2 text-xs").style({ color: ink.good }).children("Target zone")),
                      h.svg
                        .key("lines")
                        .attrs({ viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", class: "absolute inset-0 size-full overflow-visible" })
                        .children(
                          h.path.key("ghost").attrs({
                            d: path(LAST),
                            fill: "none",
                            stroke: "color-mix(in oklch, var(--muted-foreground) 55%, transparent)",
                            "stroke-width": "1",
                            "stroke-dasharray": "4 4",
                            "vector-effect": "non-scaling-stroke"
                          }),
                          h.path.key("trail").attrs({
                            d: path(index),
                            fill: "none",
                            stroke: hue.sky,
                            "stroke-width": "1.5",
                            "stroke-linejoin": "round",
                            "vector-effect": "non-scaling-stroke"
                          })
                        ),
                      ...points.map((p, i) =>
                        h.span
                          .key(`dot-${i}`)
                          .attr("aria-hidden", "true")
                          .attr("class", cn("absolute -translate-x-1/2 -translate-y-1/2 rounded-full", i > index ? "size-1.5" : "size-2"))
                          .style({
                            ...dotAt(p),
                            background: i > index ? "color-mix(in oklch, var(--muted-foreground) 65%, transparent)" : hue.sky,
                            display: i === index ? "none" : "block"
                          })
                      ),
                      h.span
                        .key("current")
                        .attr("aria-hidden", "true")
                        .attr("class", "absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full motion-safe:transition-[left,top] motion-safe:duration-300")
                        .style({ ...dotAt(points[index]!), background: hue.sky }),
                      labelPill("Start", points[0]!, "start"),
                      labelPill("Latest", points[LAST]!, "latest")
                    )
                ),
              h.div
                .key("x")
                .attr("aria-hidden", "true")
                .attr("class", "relative ml-8 mt-3 h-4 text-xs tabular-nums text-muted-foreground")
                .children(
                  ...X.ticks.map((t, i) =>
                    h.span
                      .key(`x-${t}`)
                      .attr("class", cn("absolute top-0 whitespace-nowrap", i === 0 ? "" : i === X.ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"))
                      .style({ left: `${px(t)}%` })
                      .children(fmtUsd(t))
                  )
                ),
              h.p.attr("class", "ml-8 mt-2 text-xs text-muted-foreground").children("Cost per clinic"),
              h.div
                .key("scrub")
                .attr("class", "mt-6 flex items-end gap-4")
                .children(
                  Button(h, { variant: "outline" })
                    .class("h-8 w-24 shrink-0 gap-2 px-3")
                    .attr("aria-pressed", model.playing ? "true" : "false")
                    .on("click", Message.TogglePlay())
                    .children(Icon(h, model.playing ? PauseIcon : PlayIcon, { className: "size-4" }), model.playing ? "Pause" : "Play"),
                  h.div
                    .key("scrubber")
                    .attr("class", "min-w-0 flex-1")
                    .children(
                      h.div
                        .attr("class", "flex items-baseline justify-between text-sm")
                        .children(
                          h.label.attr("for", "connected-scatter-month").attr("class", "font-medium text-foreground").children("Month"),
                          h.span.attr("class", "tabular-nums text-muted-foreground").attr("aria-hidden", "true").children(MONTHS[index]!)
                        ),
                      h.div
                        .attr("class", "relative mt-2 h-4")
                        .children(
                          h.div.key("track").attr("aria-hidden", "true").attr("class", "absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-secondary peer-focus-visible:ring-2"),
                          h.div.key("fill").attr("aria-hidden", "true").attr("class", "absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-300").style({ width: `${pct}%` }),
                          h.div.key("tick").attr("aria-hidden", "true").attr("class", "absolute top-1/2 h-4 w-px -translate-y-1/2 bg-foreground/70 motion-safe:transition-[left] motion-safe:duration-300").style({ left: `${pct}%` }),
                          h.input
                            .key("range")
                            .attr("id", "connected-scatter-month")
                            .attr("type", "range")
                            .attr("min", "0")
                            .attr("max", String(LAST))
                            .attr("step", "1")
                            .attr("value", String(index))
                            .attr("aria-valuetext", MONTHS[index]!)
                            .attr("class", "peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0")
                            .onMount(SyncValue({ value: String(index) }))
                            .on("input", ({ value }: { readonly value: string }) => Message.Scrubbed({ index: Number(value) }))
                        )
                    )
                )
            ),
          h.div
            .key("figures")
            .attr("class", "border-l border-border p-5")
            .children(
              h.p.attr("class", "text-sm text-foreground").children(MONTHS[index]!),
              h.p
                .key("status")
                .attr("class", cn("mt-2 flex items-center gap-2 text-sm", inkClass[status]))
                .attr("aria-live", "polite")
                .children(StatusMark(h, status), ok ? "In target" : "Out of target"),
              h.dl
                .attr("class", "mt-6 flex flex-col gap-5")
                .children(
                  stat("Spend", fmtUsd(row.spend), "spend"),
                  stat("Clinics won", fmt(row.won), "won"),
                  stat("Cost per clinic", fmtUsd(cost(row)), "cost"),
                  stat("Months to earn back", fmtDec(row.months), "months")
                )
            )
        ),
      h.p.attr("class", "sr-only").children(description),
      h.table
        .key("table")
        .attr("class", "sr-only")
        .children(
          h.caption.children(`Each month for ${channel.label}`),
          h.thead.children(
            h.tr.children(...["Month", "Spend", "Clinics won", "Cost per clinic", "Months to earn back", "Target"].map((c) => h.th.key(c).attr("scope", "col").children(c)))
          ),
          h.tbody.children(
            ...rows.map((r, i) =>
              h.tr
                .key(`row-${i}`)
                .children(
                  h.th.attr("scope", "row").children(MONTHS[i]!),
                  h.td.children(fmtUsd(r.spend)),
                  h.td.children(fmt(r.won)),
                  h.td.children(fmtUsd(cost(r))),
                  h.td.children(fmtDec(r.months)),
                  h.td.children(inTarget(r) ? "In target" : "Out of target")
                )
            )
          )
        )
    )
  }
})

const row_label = (i: number) => MONTHS[i]!

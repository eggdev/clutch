// Revenue bridge: recurring revenue from the start of a period to its end, one
// bar for each kind of move. Open a bar to see the accounts behind it.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import {
  DeltaBadge,
  fmtPct,
  fmtSignedPct,
  fmtSignedUsd,
  fmtUsd,
  MetricCard,
  MetricHeader,
  pctChange,
  RangePicker,
  TipPanel
} from "./_metrics"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Sample data: July, August and September 2026, with the accounts behind each
// bar. The quarter adds the three months up. Every month's figures add up to its
// ending revenue.
// -----------------------------------------------------------------------------

type Kind = "new" | "upgrades" | "returned" | "downgrades" | "left"

interface Account {
  readonly name: string
  readonly plan: string
  /** The change in monthly revenue, in dollars. */
  readonly amount: number
}

interface Month {
  readonly id: string
  readonly label: string
  readonly sentence: string
  readonly start: number
  readonly accounts: Readonly<Record<Kind, ReadonlyArray<Account>>>
}

const a = (name: string, plan: string, amount: number): Account => ({ name, plan, amount })

const months: ReadonlyArray<Month> = [
  {
    id: "jul",
    label: "Jul",
    sentence: "July 2026",
    start: 14820,
    accounts: {
      new: [
        a("Ainsley Physio", "Group", 399),
        a("Bramble Dental", "Group", 399),
        a("Cobham Clinic", "Practice", 149),
        a("Dunmore Eye Care", "Practice", 149),
        a("Everleigh Health", "Solo", 99)
      ],
      upgrades: [a("Farrow Clinic", "Group", 250), a("Gresham Dental", "Practice", 121), a("Harlow Physio", "Practice", 100)],
      returned: [a("Ingleby Clinic", "Practice", 149)],
      downgrades: [a("Jessop Dental", "Practice", -250), a("Kirkby Health", "Solo", -61)],
      left: [a("Marlow Valley Clinic", "Group", -399), a("Kestrel Health", "Practice", -149), a("Larchwood Physio", "Solo", -49)]
    }
  },
  {
    id: "aug",
    label: "Aug",
    sentence: "August 2026",
    start: 15727,
    accounts: {
      new: [
        a("Lindfield Clinic", "Group", 399),
        a("Merrow Dental", "Practice", 149),
        a("Nettleton Physio", "Practice", 149),
        a("Oakhurst Podiatry", "Solo", 97)
      ],
      upgrades: [a("Pemberley Dental", "Group", 250), a("Quarry Lane Clinic", "Practice", 149), a("Ravensworth Health", "Practice", 80)],
      returned: [a("Saltmarsh Clinic", "Practice", 149), a("Thornley Physio", "Solo", 49)],
      downgrades: [a("Underhill Dental", "Solo", -50), a("Vale Road Health", "Solo", -49)],
      left: [a("Ashdown Therapy", "Practice", -149), a("Birchfield Dental", "Solo", -49)]
    }
  },
  {
    id: "sep",
    label: "Sep",
    sentence: "September 2026",
    start: 16901,
    accounts: {
      new: [
        a("Calder Physio", "Group", 399),
        a("Dovecote Clinic", "Practice", 149),
        a("Elmstead Eye Care", "Practice", 149),
        a("Fenwick Road Practice", "Solo", 49)
      ],
      upgrades: [a("Hollin Dental", "Group", 250), a("Ivybridge Clinic", "Practice", 179), a("Juniper Physio", "Practice", 100)],
      returned: [a("Jasper Lane Surgery", "Solo", 49)],
      downgrades: [a("Kingsmead Clinic", "Practice", -250), a("Lowfield Health", "Solo", -100)],
      left: [
        a("Moorgate Family Clinic", "Group", -399),
        a("Oldacre Dental", "Practice", -149),
        a("Northbrook Podiatry", "Solo", -49),
        a("Penrose Podiatry", "Solo", -49)
      ]
    }
  }
]

const kinds: ReadonlyArray<{ readonly kind: Kind; readonly label: string; readonly title: string }> = [
  { kind: "new", label: "New", title: "New accounts" },
  { kind: "upgrades", label: "Upgrades", title: "Accounts that upgraded" },
  { kind: "returned", label: "Returned", title: "Accounts that returned" },
  { kind: "downgrades", label: "Downgrades", title: "Accounts that downgraded" },
  { kind: "left", label: "Left", title: "Accounts that left" }
]

const sum = (xs: ReadonlyArray<Account>) => xs.reduce((s, x) => s + x.amount, 0)

interface Period {
  readonly id: string
  readonly label: string
  readonly sentence: string
  readonly start: number
  readonly end: number
  readonly accounts: Readonly<Record<Kind, ReadonlyArray<Account>>>
  readonly amounts: Readonly<Record<Kind, number>>
}

const periodOf = (id: string, label: string, sentence: string, parts: ReadonlyArray<Month>): Period => {
  const accounts = Object.fromEntries(
    kinds.map(({ kind }) => [kind, parts.flatMap((m) => m.accounts[kind]).slice().sort((x, y) => Math.abs(y.amount) - Math.abs(x.amount))])
  ) as unknown as Record<Kind, ReadonlyArray<Account>>
  const amounts = Object.fromEntries(kinds.map(({ kind }) => [kind, sum(accounts[kind])])) as Record<Kind, number>
  const start = parts[0]!.start
  const end = start + Object.values(amounts).reduce((s, x) => s + x, 0)
  return { id, label, sentence, start, end, accounts, amounts }
}

const periods: ReadonlyArray<Period> = [
  ...months.map((m) => periodOf(m.id, m.label, m.sentence, [m])),
  periodOf("q3", "Q3", "the third quarter of 2026", months)
]

/** A row of the bridge: where its bar starts and ends, in dollars. */
interface Step {
  readonly id: "start" | Kind | "end"
  readonly label: string
  readonly from: number
  readonly to: number
  readonly amount: number
  readonly tone: "total" | "gain" | "loss"
}

const stepsOf = (p: Period): ReadonlyArray<Step> => {
  const out: Step[] = [{ id: "start", label: "Start", from: 0, to: p.start, amount: p.start, tone: "total" }]
  let run = p.start
  for (const { kind, label } of kinds) {
    const amount = p.amounts[kind]
    out.push({ id: kind, label, from: run, to: run + amount, amount, tone: amount >= 0 ? "gain" : "loss" })
    run += amount
  }
  out.push({ id: "end", label: "End", from: 0, to: run, amount: run, tone: "total" })
  return out
}

/** A step size from the 1, 2, 5 series. */
const niceStep = (raw: number) => {
  const pow = 10 ** Math.floor(Math.log10(raw))
  const f = raw / pow
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow
}

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedPeriod: { id: Schema.String },
  PickedUnit: { id: Schema.String },
  /** The row under the pointer or focus; `""` for none. */
  Hovered: { row: Schema.String },
  Selected: { kind: Schema.String }
})

const COLORS = {
  total: "rgb(98, 100, 109)",
  gain: "rgb(104, 202, 128)",
  loss: "rgb(255, 137, 98)"
} as const

const MAX_ROWS = 8

export const MrrWaterfall = Html.component({
  name: "MrrWaterfall",
  model: Schema.Struct({ period: Schema.String, unit: Schema.String, selected: Schema.String, hovered: Schema.String }),
  message: Message
}).make({
  init: () => ({ period: "sep", unit: "dollars", selected: "new", hovered: "" }),
  update: {
    PickedPeriod: ($, { id }) => $.evolve({ period: id, hovered: "" }),
    PickedUnit: ($, { id }) => $.evolve({ unit: id }),
    Hovered: ($, { row }) => ($.model.hovered === row ? $.model : $.evolve({ hovered: row })),
    Selected: ($, { kind }) => $.evolve({ selected: kind })
  },
  view: (h, model) => {
    const p = periods.find((x) => x.id === model.period) ?? periods[2]!
    const percent = model.unit === "percent"
    const steps = stepsOf(p)
    const scale = (v: number) => (percent ? (v / p.start) * 100 : v)
    const show = (v: number) => (percent ? `${v.toFixed(1)}%` : fmtUsd(v))
    const showSigned = (v: number) => (percent ? fmtSignedPct(scale(v)) : fmtSignedUsd(v))

    // The axis: starts below the lowest point and runs three steps.
    const edges = steps.flatMap((s) => (s.tone === "total" ? [] : [s.from, s.to]))
    const lowest = Math.min(p.start, ...edges.map(scale))
    const highest = Math.max(p.start, ...edges.map(scale))
    const span = Math.max(highest - lowest, 1e-9)
    const rawStep = 0.76 * span
    const step = percent ? rawStep : niceStep(rawStep)
    const lo = percent ? lowest - 0.68 * span : Math.floor((lowest - 0.68 * span) / step) * step
    const hi = lo + 3 * step
    const at = (v: number) => ((scale(v) - lo) / (hi - lo)) * 100
    const gridlines = [0, 1, 2, 3].map((i) => lo + i * step)

    const kind = kinds.find((k) => k.kind === model.selected) ?? kinds[0]!
    const list = p.accounts[kind.kind]
    const added = p.amounts.new + p.amounts.upgrades + p.amounts.returned
    const removed = -(p.amounts.downgrades + p.amounts.left)
    const kept = ((p.start + p.amounts.downgrades + p.amounts.left) / p.start) * 100
    const keptPlus = ((p.start + p.amounts.downgrades + p.amounts.left + p.amounts.upgrades) / p.start) * 100
    const gain = added / removed
    const rose = p.end >= p.start

    const stat = (id: string, label: string, value: string, delta: unknown, last = false) =>
      h.div
        .key(id)
        .attr("class", cn("flex flex-col px-5 py-4", !last && "border-r border-border"))
        .children(
          h.span.attr("class", "text-sm leading-5 text-muted-foreground").children(label),
          h.span.attr("class", "text-[1.75rem] font-semibold leading-9 text-foreground").children(RollingNumber(h, { key: `bridge-${id}`, text: value })),
          delta === null ? null : h.span.attr("class", "flex items-center gap-2 text-xs leading-5 text-muted-foreground").children(delta as never)
        )

    const rowHeight = 44
    const rows = h.div
      .key("rows")
      .attr("class", "relative mt-3")
      .children(
        // Gridlines and connectors sit behind the rows.
        h.div
          .key("grid")
          .attr("aria-hidden", "true")
          .attr("class", "pointer-events-none absolute inset-y-0 left-[104px] w-[376px]")
          .children(
            ...gridlines.map((g, i) =>
              h.div
                .key(`g${i}`)
                .attr("class", cn("absolute inset-y-0 w-px", i === 0 ? "bg-border" : "bg-border/50"))
                .style({ left: `${((g - lo) / (hi - lo)) * 100}%` })
            ),
            ...steps.slice(0, -1).map((s, i) => {
              const nextStep = steps[i + 1]!
              if (nextStep.tone === "total") {
                // The last bar before End drops to the total.
                return null
              }
              const x = at(s.to)
              return h.div
                .key(`c${i}`)
                .attr("class", "absolute w-px border-l border-dotted border-muted-foreground/60")
                .style({ left: `${x}%`, top: `${i * rowHeight + 34}px`, height: `${rowHeight - 24}px` })
            }),
            // The step before End: a connector down to the End bar.
            h.div
              .key("c-end")
              .attr("class", "absolute w-px border-l border-dotted border-muted-foreground/60")
              .style({ left: `${at(steps[steps.length - 1]!.to)}%`, top: `${(steps.length - 2) * rowHeight + 34}px`, height: `${rowHeight - 24}px` })
          ),
        ...steps.map((s, i) => {
          const hovered = model.hovered === s.id
          const dim = model.hovered !== "" && !hovered
          const interactive = s.tone !== "total"
          const left = at(Math.min(s.from, s.to))
          const right = at(Math.max(s.from, s.to))
          const bar = h.span
            .key("bar")
            .attr("aria-hidden", "true")
            .attr("class", "absolute top-1/2 h-6 -translate-y-1/2 rounded-[2px] transition-opacity")
            .style({
              left: `${s.tone === "total" ? 0 : left}%`,
              width: `${s.tone === "total" ? right : Math.max(right - left, 0.6)}%`,
              background: COLORS[s.tone],
              opacity: dim ? "0.3" : "1"
            })
          const valueText = s.tone === "total" ? show(scale(s.amount)) : showSigned(s.amount)
          const label = h.span
            .key("label")
            .attr("class", cn("relative pl-2 text-sm", model.selected === s.id ? "font-medium text-foreground" : "text-foreground/90"))
            .children(
              model.selected === s.id ? h.span.key("marker").attr("aria-hidden", "true").attr("class", "absolute left-0 top-1/2 h-7 w-0.5 -translate-y-1/2 bg-foreground") : null,
              s.label
            )
          const value = h.span.key("value").attr("class", "pr-1.5 text-right text-sm tabular-nums text-foreground").style({ opacity: dim ? "0.5" : "1" }).children(valueText)
          const plot = h.span.key("plot").attr("class", "relative block h-full").children(bar)
          const common = "grid h-11 w-full grid-cols-[104px_376px_1fr] items-center text-left"
          if (!interactive) {
            return h.div
              .key(s.id)
              .attr("class", cn(common, "relative"))
              .on("pointerenter", Message.Hovered({ row: s.id }))
              .on("pointerleave", Message.Hovered({ row: "" }))
              .children(label, plot, value)
          }
          const percentOfStart = (s.amount / p.start) * 100
          return h.div
            .key(s.id)
            .attr("class", "relative")
            .children(
              h.button
                .key("button")
                .attr("type", "button")
                .attr("aria-pressed", model.selected === s.id ? "true" : "false")
                .attr(
                  "aria-label",
                  `${s.label}: ${p.accounts[s.id as Kind].length} account${p.accounts[s.id as Kind].length === 1 ? "" : "s"}, ${fmtSignedUsd(s.amount)}, ${fmtSignedPct(percentOfStart)} of start. Show the accounts.`
                )
                .attr("class", cn(common, "rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/60"))
                .on("click", Message.Selected({ kind: s.id }))
                .on("pointerenter", Message.Hovered({ row: s.id }))
                .on("pointerleave", Message.Hovered({ row: "" }))
                .on("focus", Message.Hovered({ row: s.id }))
                .on("blur", Message.Hovered({ row: "" }))
                .children(label, plot, value),
              hovered
                ? h.div
                    .key("tip")
                    .attr("role", "status")
                    .attr("class", "pointer-events-none absolute left-[112px] z-20 rounded-lg border border-border bg-popover text-popover-foreground shadow-md")
                    .style({ top: i >= 4 ? "auto" : "26px", bottom: i >= 4 ? "26px" : "auto" })
                    .children(
                      TipPanel(h as never, {
                        title: kinds.find((k) => k.kind === s.id)!.title,
                        rows: [
                          { label: "Amount", value: fmtSignedUsd(s.amount), color: COLORS[s.tone], line: "solid" },
                          { label: "Percent of start", value: fmtSignedPct(percentOfStart), line: "none" },
                          { label: "Total after", value: fmtUsd(s.to), line: "none" }
                        ],
                        footer: `${p.accounts[s.id as Kind].length} account${p.accounts[s.id as Kind].length === 1 ? "" : "s"}`
                      }) as never
                    )
                : null
            )
        })
      )

    const axis = h.div
      .key("axis")
      .attr("aria-hidden", "true")
      .attr("class", "relative ml-[104px] h-5 w-[376px] text-xs leading-none text-muted-foreground")
      .children(
        ...[0, 2].map((i) =>
          h.span
            .key(`t${i}`)
            .attr("class", "absolute top-2 -translate-x-1/2 whitespace-nowrap")
            .style({ left: `${(i / 3) * 100}%` })
            .children(percent ? `${(lo + i * step).toFixed(1)}%` : fmtUsd(lo + i * step))
        )
      )

    return MetricCard(h).attr("aria-labelledby", "mrr-waterfall-title").children(
      MetricHeader(
        h,
        { id: "mrr-waterfall-title", title: "Revenue bridge", subtitle: `Recurring revenue, ${p.sentence}` },
        RangePicker(h, {
          key: "mrr-waterfall-period",
          label: "Period",
          options: periods.map((x) => ({ value: x.id, label: x.label })),
          value: p.id,
          onChange: (id) => Message.PickedPeriod({ id })
        }),
        RangePicker(h, {
          key: "mrr-waterfall-unit",
          label: "Unit",
          options: [
            { value: "dollars", label: "Dollars" },
            { value: "percent", label: "Percent" }
          ],
          value: model.unit,
          onChange: (id) => Message.PickedUnit({ id }),
          className: "ml-2"
        })
      ),
      h.div
        .attr("class", "grid grid-cols-4 border-b border-border")
        .children(
          stat("ending", "Ending revenue", fmtUsd(p.end), DeltaBadge(h, { pct: pctChange(p.end, p.start), good: "up" })),
          stat("keptplus", "Kept plus upgrades", fmtPct(keptPlus, 1), null),
          stat("kept", "Revenue kept", fmtPct(kept, 1), null),
          stat("gain", "Gain to loss", `${gain.toFixed(1)}×`, null, true)
        ),
      h.div
        .attr("class", "grid grid-cols-[555px_1fr] gap-x-[37px] px-5 pb-6 pt-5")
        .children(
          h.div
            .key("chart")
            .children(
              h.p
                .attr("class", "text-sm leading-5 text-muted-foreground")
                .attr("aria-live", "polite")
                .children(`Revenue ${rose ? "rose" : "fell"} from ${fmtUsd(p.start)} to ${fmtUsd(p.end)}.`),
              h.p
                .attr("class", "sr-only")
                .children(
                  `Recurring revenue ${rose ? "rose" : "fell"} from ${fmtUsd(p.start)} to ${fmtUsd(p.end)} in ${p.sentence}. Accounts added ${fmtUsd(added)} and removed ${fmtUsd(removed)}.`
                ),
              rows,
              axis
            ),
          h.div
            .key("accounts")
            .attr("aria-live", "polite")
            .children(
              h.h3.attr("class", "text-sm font-medium leading-5 text-foreground").children(kind.title),
              h.div
                .attr("class", "mt-3")
                .children(
                  ...list.slice(0, MAX_ROWS).map((acct) =>
                    h.div
                      .key(`${kind.kind}-${acct.name}`)
                      .attr("class", "grid h-9 grid-cols-[7.4rem_1fr_auto] items-center gap-x-2 border-b border-border text-sm")
                      .children(
                        h.span.attr("class", "truncate font-medium text-foreground").attr("title", acct.name).children(acct.name),
                        h.span.attr("class", "truncate text-muted-foreground").children(acct.plan),
                        h.span
                          .attr("class", "tabular-nums text-foreground")
                          .children(percent ? fmtSignedPct((acct.amount / p.start) * 100) : fmtSignedUsd(acct.amount))
                      )
                  ),
                  list.length > MAX_ROWS
                    ? h.p
                        .key("more")
                        .attr("class", "pt-2 text-xs text-muted-foreground")
                        .children(`${list.length - MAX_ROWS} more account${list.length - MAX_ROWS === 1 ? "" : "s"}`)
                    : null
                )
            )
        )
    )
  }
})

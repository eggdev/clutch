// Budget against actual: each team's spend as a bar against its budget (the tick
// is 100%, anything past it turns coral), for a month, a quarter or the year to
// date. A team opens to show its lines; one team is open at a time.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChevronDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { BLUE, MetricCard, MetricHeader, RangePicker } from "./_metrics"
import { RollingNumber } from "./_roll"

const GREEN = "oklch(0.78 0.12 150)"
const CORAL = "oklch(0.76 0.14 38)"
const PURPLE = "oklch(0.76 0.12 290)"
const PINK = "oklch(0.78 0.13 350)"
const OVER = "oklch(0.8 0.12 45)"
const UNDER_TEXT = "text-[oklch(0.8_0.13_152)]"
const OVER_TEXT = "text-[oklch(0.8_0.12_45)]"

// -----------------------------------------------------------------------------
// Sample data: dollars per line. Budgets are monthly (a quarter is four months, the
// year to date ten); the actuals are listed for each period.
// -----------------------------------------------------------------------------

type PeriodId = "month" | "quarter" | "ytd"
const MONTHS: Record<PeriodId, number> = { month: 1, quarter: 4, ytd: 10 }
const PERIOD_NAME: Record<PeriodId, string> = {
  month: "October 2026",
  quarter: "July to October 2026",
  ytd: "January to October 2026"
}

interface Line {
  readonly name: string
  readonly budget: number
  /** Month, quarter, year to date. */
  readonly actual: readonly [number, number, number]
}

interface Team {
  readonly id: string
  readonly name: string
  readonly color: string
  readonly lines: ReadonlyArray<Line>
}

const teams: ReadonlyArray<Team> = [
  {
    id: "product",
    name: "Product and engineering",
    color: BLUE,
    lines: [
      { name: "Salaries and benefits", budget: 612000, actual: [593640, 2425500, 5997600] },
      { name: "Cloud hosting", budget: 84000, actual: [101600, 383000, 907200] },
      { name: "Contractors", budget: 46000, actual: [40500, 187700, 437000] },
      { name: "Tools and licences", budget: 21000, actual: [21840, 81500, 195300] }
    ]
  },
  {
    id: "success",
    name: "Clinic success",
    color: GREEN,
    lines: [
      { name: "Salaries and benefits", budget: 238000, actual: [242770, 961500, 2356200] },
      { name: "Onboarding visits", budget: 31000, actual: [42160, 151300, 344100] },
      { name: "Support software", budget: 12500, actual: [11750, 48000, 122500] }
    ]
  },
  {
    id: "growth",
    name: "Growth",
    color: CORAL,
    lines: [
      { name: "Paid search", budget: 96000, actual: [77760, 337900, 883200] },
      { name: "Events and trade shows", budget: 38000, actual: [16000, 199100, 402800] },
      { name: "Salaries and benefits", budget: 174000, actual: [172280, 682100, 1687800] }
    ]
  },
  {
    id: "operations",
    name: "Operations",
    color: PURPLE,
    lines: [
      { name: "Office rent", budget: 58000, actual: [58000, 232000, 580000] },
      { name: "Insurance", budget: 17000, actual: [19000, 74100, 176800] },
      { name: "Legal and audit", budget: 26000, actual: [16400, 88400, 306800] }
    ]
  },
  {
    id: "people",
    name: "People",
    color: PINK,
    lines: [
      { name: "Hiring fees", budget: 44000, actual: [65100, 209400, 400400] },
      { name: "Training", budget: 15000, actual: [10650, 46200, 129000] },
      { name: "Team events", budget: 9000, actual: [4950, 32400, 86400] }
    ]
  }
]

const PERIODS: ReadonlyArray<PeriodId> = ["month", "quarter", "ytd"]

// -----------------------------------------------------------------------------
// Figures
// -----------------------------------------------------------------------------

/** `$840.0`, `$757.6K`, `$1.49M`. */
export const money = (n: number) => {
  const a = Math.abs(n)
  if (a >= 1_000_000) return `$${(Math.round(a / 10_000) / 100).toFixed(2)}M`
  if (a >= 1_000) return `$${(Math.round(a / 100) / 10).toFixed(1)}K`
  return `$${a.toFixed(1)}`
}

interface Figures {
  readonly actual: number
  readonly budget: number
  readonly variance: number
  /** Variance as a share of the budget, in percent, unsigned. */
  readonly pct: number
  readonly over: boolean
}

const figuresOf = (actual: number, budget: number): Figures => ({
  actual,
  budget,
  variance: actual - budget,
  pct: (Math.abs(actual - budget) / budget) * 100,
  over: actual > budget
})

const teamFigures = (team: Team, period: PeriodId, index: number): Figures =>
  figuresOf(
    team.lines.reduce((a, l) => a + l.actual[index]!, 0),
    team.lines.reduce((a, l) => a + l.budget, 0) * MONTHS[period]
  )

const lineFigures = (line: Line, period: PeriodId, index: number): Figures => figuresOf(line.actual[index]!, line.budget * MONTHS[period])

const signed = (f: Figures) => `${f.variance < 0 ? "-" : "+"}${money(f.variance)}`

// -----------------------------------------------------------------------------
// Block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedPeriod: { period: Schema.String },
  Toggled: { id: Schema.String }
})

/** The bar: fill up to the actual, a tick at the budget, and the part past it in coral. The track runs to 125%. */
const Bar = <M>(h: Html.H<M>, o: { readonly key: string; readonly ratio: number; readonly color: string; readonly thick: boolean }) => {
  const max = 1.25
  const fill = (Math.min(o.ratio, 1) / max) * 100
  const over = (Math.max(0, Math.min(o.ratio, max) - 1) / max) * 100
  const bar = o.thick ? "h-2.5" : "h-1.5"
  return h.div
    .key(o.key)
    .attr("class", "relative mt-2.5 h-[1.125rem]")
    .attr("aria-hidden", "true")
    .children(
      h.div
        .key("fill")
        .attr("class", cn("absolute left-0 top-1/2 -translate-y-1/2 rounded-l-full motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-out", bar, over === 0 && "rounded-r-full"))
        .style({ width: `${fill}%`, background: o.color }),
      h.div
        .key("over")
        .attr("class", cn("absolute top-1/2 -translate-y-1/2 rounded-r-full motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-out", bar))
        .style({ left: "80%", width: `${over}%`, background: OVER }),
      h.div.key("tick").attr("class", "absolute left-[80%] top-1/2 h-[1.125rem] w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground")
    )
}

export const BudgetVariance = Html.component({
  name: "BudgetVariance",
  model: Schema.Struct({ period: Schema.String, open: Schema.String }),
  message: Message
}).make({
  init: () => ({ period: "month", open: "product" }),
  update: {
    PickedPeriod: ($, { period }) => $.evolve({ period }),
    Toggled: ($, { id }) => $.evolve({ open: $.model.open === id ? "" : id })
  },
  view: (h, model) => {
    const period = model.period as PeriodId
    const index = PERIODS.indexOf(period)
    const all = teams.map((t) => teamFigures(t, period, index))
    const total = figuresOf(
      all.reduce((a, f) => a + f.actual, 0),
      all.reduce((a, f) => a + f.budget, 0)
    )

    const summary = (id: string, f: Figures, name: string) =>
      `${name}, ${money(f.actual)} of ${money(f.budget)}, ${money(f.variance)} ${f.over ? "over" : "under"} budget`

    const figuresBlock = (id: string, f: Figures, small: boolean) =>
      h.div
        .key(`${id}-fig`)
        .attr("class", "flex flex-col items-end")
        .attr("aria-hidden", "true")
        .children(
          h.span
            .attr("class", cn("text-sm font-medium leading-5", f.over ? OVER_TEXT : UNDER_TEXT))
            .children(RollingNumber(h, { key: `${id}-var`, text: signed(f) })),
          h.span
            .attr("class", "flex gap-1 text-xs leading-4 text-muted-foreground")
            .children(RollingNumber(h, { key: `${id}-pct`, text: `${f.pct.toFixed(1)}%` }), f.over ? "over" : "under")
        )

    const subLine = (id: string, f: Figures) =>
      h.span
        .attr("class", "flex gap-1 text-xs leading-4 text-muted-foreground")
        .attr("aria-hidden", "true")
        .children(
          RollingNumber(h, { key: `${id}-actual`, text: money(f.actual) }),
          "of",
          RollingNumber(h, { key: `${id}-budget`, text: money(f.budget) })
        )

    const totalCard = h.div
      .key("total")
      .attr("class", "rounded-xl border border-border px-3.5 py-3")
      .attr("role", "group")
      .attr("aria-label", summary("total", total, "Total operating spend") + ` for ${PERIOD_NAME[period]}`)
      .children(
        h.div
          .attr("class", "flex items-start justify-between gap-4")
          .children(
            h.div
              .attr("class", "min-w-0")
              .children(
                h.p.attr("class", "text-sm font-medium leading-5 text-foreground").attr("aria-hidden", "true").children("Total operating spend"),
                subLine("total", total)
              ),
            figuresBlock("total", total, false)
          ),
        h.div
          .attr("class", "relative mt-2.5 h-[1.125rem]")
          .attr("aria-hidden", "true")
          .children(
            h.div
              .attr("class", cn("absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-l-full bg-foreground motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-out", total.actual <= total.budget && "rounded-r-full"))
              .style({ width: `${(Math.min(total.actual / total.budget, 1) / 1.25) * 100}%` }),
            h.div
              .attr("class", "absolute top-1/2 h-2 -translate-y-1/2 rounded-r-full motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-out")
              .style({ left: "80%", width: `${(Math.max(0, Math.min(total.actual / total.budget, 1.25) - 1) / 1.25) * 100}%`, background: OVER }),
            h.div.attr("class", "absolute left-[80%] top-1/2 h-[1.125rem] w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground")
          )
      )

    const teamRow = (team: Team, i: number) => {
      const f = all[i]!
      const isOpen = model.open === team.id
      const bodyId = `budget-variance-${team.id}`
      return h.div
        .key(team.id)
        .attr("class", "rounded-xl")
        .children(
          h.button
            .key("trigger")
            .attr("type", "button")
            .attr("aria-expanded", isOpen ? "true" : "false")
            .attr("aria-controls", bodyId)
            .attr("aria-label", summary(team.id, f, team.name))
            .attr("class", "group block w-full rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60")
            .on("click", Message.Toggled({ id: team.id }))
            .children(
              h.span
                .attr("class", "flex items-start justify-between gap-4")
                .attr("aria-hidden", "true")
                .children(
                  h.span
                    .attr("class", "flex min-w-0 flex-col")
                    .children(
                      h.span.attr("class", "text-sm leading-5 text-foreground").children(team.name),
                      subLine(team.id, f)
                    ),
                  h.span
                    .attr("class", "flex items-start gap-3")
                    .children(
                      figuresBlock(team.id, f, false),
                      Icon(h, ChevronDown, {
                        className: cn("mt-0.5 size-4 shrink-0 text-muted-foreground motion-safe:transition-transform", isOpen && "rotate-180")
                      })
                    )
                ),
              Bar(h, { key: "bar", ratio: f.actual / f.budget, color: team.color, thick: true })
            ),
          h.div
            .key("body")
            .attr("id", bodyId)
            .attr("role", "region")
            .attr("aria-label", `${team.name} lines`)
            .attr(
              "class",
              cn(
                "grid motion-safe:transition-[grid-template-rows] motion-safe:duration-300 motion-safe:ease-out",
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              )
            )
            .attr("inert", isOpen ? undefined : "")
            .children(
              h.div
                .attr("class", "overflow-hidden")
                .children(
                  h.ul
                    .attr("class", "ml-6 mt-1 flex flex-col border-l border-border pb-1")
                    .children(
                      ...team.lines.map((line) => {
                        const lf = lineFigures(line, period, index)
                        const id = `${team.id}-${line.name}`
                        return h.li
                          .key(line.name)
                          .attr("class", "px-6 pb-1.5 pt-2")
                          .attr("aria-label", summary(id, lf, line.name))
                          .children(
                            h.div
                              .attr("class", "flex items-start justify-between gap-4")
                              .attr("aria-hidden", "true")
                              .children(
                                h.div
                                  .attr("class", "flex min-w-0 flex-col")
                                  .children(
                                    h.span.attr("class", "text-sm leading-5 text-foreground").children(line.name),
                                    subLine(id, lf)
                                  ),
                                figuresBlock(id, lf, true)
                              ),
                            Bar(h, { key: "bar", ratio: lf.actual / lf.budget, color: team.color, thick: false })
                          )
                      })
                    )
                )
            )
        )
    }

    return MetricCard(h).attr("aria-labelledby", "budget-variance-title").children(
      MetricHeader(
        h,
        { id: "budget-variance-title", title: "Budget against actual", subtitle: `Fernhill operating spend, ${PERIOD_NAME[period]}` },
        RangePicker(h, {
          key: "budget-variance-period",
          label: "Period",
          options: [
            { value: "month", label: "Month" },
            { value: "quarter", label: "Quarter" },
            { value: "ytd", label: "Year to date" }
          ],
          value: model.period,
          onChange: (value) => Message.PickedPeriod({ period: value })
        })
      ),
      h.div
        .attr("class", "px-5 pb-5 pt-4")
        .children(
          h.div
            .attr("class", "relative mx-[0.8125rem] mb-3 h-4 text-xs leading-4 text-muted-foreground")
            .attr("aria-hidden", "true")
            .children(
              ...[
                ["0%", "0%", ""],
                ["50%", "40%", "-translate-x-1/2"],
                ["100%", "80%", "-translate-x-1/2"],
                ["125%", "100%", "-translate-x-full"]
              ].map(([label, at, shift]) => h.span.key(label!).attr("class", cn("absolute top-0", shift)).style({ left: at! }).children(label!))
            ),
          totalCard,
          h.div.attr("class", "mt-3 flex flex-col").children(...teams.map(teamRow))
        )
    )
  }
})

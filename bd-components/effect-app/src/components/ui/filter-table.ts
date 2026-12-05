import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// FilterTable: status chips that directly filter live tabular data. Hidden
// rows collapse with the grid-rows trick, so the table reflows smoothly.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/

type Status = "todo" | "progress" | "done"

export type FilterChip = {
  readonly key: "all" | Status
  readonly label: string
  readonly dot?: string
  readonly count: number
}

export type FilterRow = {
  readonly task: string
  readonly date: string
  readonly status: Status
  readonly owner: string
}

const DEFAULT_FILTERS: ReadonlyArray<FilterChip> = [
  { key: "all", label: "All", count: 5 },
  { key: "todo", label: "To do", dot: "var(--chart-4)", count: 2 },
  { key: "progress", label: "In Progress", dot: "var(--chart-1)", count: 2 },
  { key: "done", label: "Completed", dot: "var(--chart-2)", count: 1 }
]

const DEFAULT_ROWS: ReadonlyArray<FilterRow> = [
  { task: "Restock mango sorbet", date: "Dec 03", status: "todo", owner: "Mango Moon Gelato" },
  { task: "Churn black sesame", date: "Sep 22", status: "progress", owner: "Kumo Creamery" },
  { task: "Print summer menu", date: "Jan 02", status: "todo", owner: "Coral Coast Sorbet" },
  { task: "Taste-test batch 42", date: "Nov 08", status: "progress", owner: "Maple Orbit" },
  { task: "Order waffle cones", date: "Apr 14", status: "done", owner: "Aurora Scoops" }
]

const PILLS: Record<Status, { label: string; color: string }> = {
  todo: { label: "To do", color: "var(--chart-4)" },
  progress: { label: "In Progress", color: "var(--chart-1)" },
  done: { label: "Completed", color: "var(--chart-2)" }
}

const FilterTableMessage = UiSchema.TaggedEnum({
  ChoseFilter: { key: Schema.String }
})

const FilterTableState = Html.component({
  name: "FilterTable",
  model: Schema.Struct({ filter: Schema.String }),
  message: FilterTableMessage
}).make({
  init: () => ({ filter: "all" }),
  update: {
    ChoseFilter: ($, { key }) => $.evolve({ filter: key })
  },
  parts: (p, model) => ({
    filter: model.filter,
    chip: p.part("button", (b, key: string) => b.on("click", FilterTableMessage.ChoseFilter({ key })))
  })
})

export interface FilterTableOptions {
  /** Tells two tables in one view apart. */
  readonly key?: string | undefined
  readonly rows?: ReadonlyArray<FilterRow> | undefined
  readonly filters?: ReadonlyArray<FilterChip> | undefined
  readonly className?: string | undefined
}

const FilterTable = <M>(h: Html.H<M>, options: FilterTableOptions = {}) => {
  const rows = options.rows ?? DEFAULT_ROWS
  const filters = options.filters ?? DEFAULT_FILTERS
  return FilterTableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    view: (table) => {
      const filter = table.filter
      const columns = "grid grid-cols-[1.3fr_0.6fr_0.95fr_0.9fr]"
      return h.div.attr("class", cn("w-full max-w-[26.25rem]", options.className)).children(
        // filter chips
        h.div
          .attr("class", "-mx-1 mb-1 flex items-center gap-1 overflow-x-auto px-1 py-1")
          .style({ scrollbarWidth: "none" })
          .children(
            filters.map((f) => {
              const active = filter === f.key
              return table.chip(h.button, f.key)
                .key(f.key)
                .attr("type", "button")
                .attr("aria-pressed", active ? "true" : "false")
                .attr(
                  "class",
                  cn(
                    "flex h-[1.625rem] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] font-medium transition-[background-color,box-shadow,color] duration-base",
                    active
                      ? "border border-border bg-card text-foreground shadow-sm"
                      : "text-foreground/70 hover:bg-accent"
                  )
                )
                .children(
                  f.dot ? h.span.attr("class", "size-1.5 rounded-full").style({ background: f.dot }) : null,
                  f.label,
                  h.span
                    .attr(
                      "class",
                      cn(
                        "rounded-[0.25rem] px-1 text-[0.6563rem] tabular-nums",
                        active ? "bg-muted text-foreground/70" : "text-muted-foreground"
                      )
                    )
                    .children(String(f.count))
                )
            })
          ),
        // table
        h.div
          .attr("aria-label", "Scrollable task table")
          .attr("class", "overflow-x-auto rounded-xl border border-border bg-card shadow-sm")
          .attr("role", "region")
          .attr("tabindex", "0")
          .style({ scrollbarWidth: "none" })
          .children(
            h.div.attr("class", "min-w-[26.25rem]").children(
              h.div
                .attr(
                  "class",
                  `${columns} border-b border-border px-3 py-2 text-[0.7188rem] font-medium text-muted-foreground`
                )
                .children(
                  h.span.children("Task name"),
                  h.span.children("Date"),
                  h.span.children("Status"),
                  h.span.children("Advisor")
                ),
              rows.map((row) => {
                const shown = filter === "all" || row.status === filter
                const pill = PILLS[row.status]
                return h.div
                  .key(row.task)
                  .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
                  .style({
                    gridTemplateRows: shown ? "1fr" : "0fr",
                    opacity: shown ? "1" : "0",
                    transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)"
                  })
                  .children(
                    h.div.attr("class", "overflow-hidden").children(
                      h.div
                        .attr(
                          "class",
                          `${columns} items-center border-b border-border px-3 py-2 text-[0.75rem] transition-colors duration-fast last:border-0 hover:bg-accent/50`
                        )
                        .children(
                          h.span.attr("class", "truncate font-medium text-foreground").children(row.task),
                          h.span.attr("class", "text-foreground/70 tabular-nums").children(row.date),
                          h.span.children(
                            h.span
                              .attr(
                                "class",
                                "inline-flex h-5 items-center rounded-[0.3125rem] px-1.5 text-[0.6875rem] font-medium"
                              )
                              .style({
                                color: pill.color,
                                background: `color-mix(in oklab, ${pill.color} 12%, transparent)`
                              })
                              .children(pill.label)
                          ),
                          h.span.attr("class", "truncate text-foreground/70").children(row.owner)
                        )
                    )
                  )
              })
            )
          )
      )
    }
  })
}

export { FilterTable }

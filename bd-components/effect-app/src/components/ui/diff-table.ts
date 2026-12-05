import { Effect, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// DiffTable: AI-proposed edits sweeping through tabular data. The proposed
// edit plays once (rows tint as removals, an added row expands in) and rests
// on the completed diff.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/

export type DiffCells = readonly [string, string, string]

export interface DiffRow {
  readonly cells: DiffCells
  readonly removed?: boolean | undefined
}

const DEFAULT_ROWS: ReadonlyArray<DiffRow> = [
  { cells: ["Rocky Road", "Classic", "aurora-scoops"], removed: true },
  { cells: ["Bubblegum", "Retro", "kumo-creamery"], removed: true },
  { cells: ["Mint Chip", "Classic", "maple-orbit"], removed: false }
]

const DEFAULT_ADDED: DiffCells = ["Pistachio", "Seasonal", "maple-orbit"]

const DOT: Record<string, string> = {
  Classic: "bg-primary",
  Retro: "bg-muted-foreground",
  Seasonal: "bg-[color:var(--chart-2)]"
}

const cellPad = "px-3 py-2"

// -----------------------------------------------------------------------------
// The stage: 0 at rest, then one step per timeout (`useStage([800, 1000, 1000])`)
// -----------------------------------------------------------------------------

const DiffTableMessage = UiSchema.TaggedEnum({
  Advanced: {}
})

const STEPS = [800, 1000, 1000]

/** Each step waits its own delay after the one before, then advances the stage once. */
const Stage = Mount.makeStream(
  "DiffTableStage",
  { args: { steps: Schema.Array(Schema.Number) } },
  (_node: unknown, { steps }) =>
    Stream.fromIterable(steps).pipe(
      Stream.mapEffect((ms) => Effect.sleep(ms).pipe(Effect.as(DiffTableMessage.Advanced())))
    )
)

const DiffTableState = Html.component({
  name: "DiffTable",
  model: Schema.Struct({ stage: Schema.Number }),
  message: DiffTableMessage
}).make({
  init: () => ({ stage: 0 }),
  update: {
    Advanced: ($) => $.evolve({ stage: $.model.stage + 1 })
  },
  parts: (p, model) => ({
    stage: model.stage,
    /** Starts the staged timeline. */
    root: p.part("div", (b) => b.onMount(Stage({ steps: STEPS })))
  })
})

export interface DiffTableOptions {
  /** Tells two tables in one view apart. */
  readonly key?: string | undefined
  readonly title?: string | undefined
  readonly columns?: DiffCells | undefined
  readonly rows?: ReadonlyArray<DiffRow> | undefined
  readonly added?: DiffCells | undefined
  readonly className?: string | undefined
}

const DiffTable = <M>(h: Html.H<M>, options: DiffTableOptions = {}) => {
  const title = options.title ?? "Proposed menu cleanup"
  const columns = options.columns ?? (["Flavor", "Category", "Supplier"] as const)
  const rows = options.rows ?? DEFAULT_ROWS
  const added = options.added ?? DEFAULT_ADDED
  return DiffTableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    view: (diff) => {
      const tinted = diff.stage >= 2
      const showAdded = diff.stage >= 3
      return diff.root(h.div.attr("class", cn("w-full max-w-[23.75rem]", options.className))).children(
        h.div.attr("class", "relative overflow-hidden rounded-xl border border-border bg-card shadow-sm").children(
          h.div.attr("class", "flex items-center justify-between border-b border-border px-3 py-2").children(
            h.span.attr("class", "text-[0.7813rem] font-medium text-foreground").children(title)
          ),
          h.table.attr("class", "w-full table-fixed border-collapse text-left").children(
            h.colgroup.children(
              h.col.attr("class", "w-[34%]"),
              h.col.attr("class", "w-[30%]"),
              h.col.attr("class", "w-[36%]")
            ),
            h.thead.children(
              h.tr.attr("class", "border-b border-border").children(
                columns.map((column, i) =>
                  h.th
                    .key(String(i))
                    .attr("class", cn(cellPad, "text-[0.75rem] font-medium text-muted-foreground"))
                    .children(column)
                )
              )
            ),
            h.tbody.children(
              rows.map((row) => {
                const out = Boolean(row.removed) && tinted
                return h.tr
                  .key(row.cells[0])
                  .attr(
                    "class",
                    "border-b border-border transition-colors duration-slow last:border-0 hover:bg-accent/50"
                  )
                  .style({ background: out ? "color-mix(in oklab, var(--destructive) 8%, transparent)" : undefined })
                  .children(
                    h.td
                      .attr("class", cn(cellPad, "text-[0.8125rem] font-medium tabular-nums transition-colors duration-slow"))
                      .style({ color: out ? "var(--destructive)" : "var(--foreground)" })
                      .children(row.cells[0]),
                    h.td.attr("class", cellPad).children(
                      h.span
                        .attr(
                          "class",
                          "inline-flex h-[1.375rem] items-center gap-1.5 rounded-full border border-border bg-muted px-2 text-[0.7188rem] font-medium transition-opacity duration-slow"
                        )
                        .style({ opacity: out ? "0.55" : "1" })
                        .children(
                          h.span.attr("class", cn("size-1.5 rounded-full", DOT[row.cells[1]] ?? "bg-muted-foreground")),
                          h.span.attr("class", "text-foreground/70").children(row.cells[1])
                        )
                    ),
                    h.td
                      .attr("class", cn(cellPad, "text-[0.7813rem] whitespace-nowrap transition-colors duration-slow"))
                      .style({
                        color: out ? "var(--destructive)" : "var(--muted-foreground)",
                        textDecorationLine: out ? "line-through" : "none",
                        textDecorationColor: "color-mix(in oklab, var(--destructive) 50%, transparent)"
                      })
                      .children(row.cells[2])
                  )
              }),
              h.tr.key("added").children(
                h.td.attr("colspan", "3").attr("class", "p-0").children(
                  h.div
                    .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
                    .style({
                      gridTemplateRows: showAdded ? "1fr" : "0fr",
                      opacity: showAdded ? "1" : "0",
                      transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)"
                    })
                    .children(
                      h.div
                        .attr("class", "overflow-hidden")
                        .style({ background: "color-mix(in oklab, var(--chart-2) 10%, transparent)" })
                        .children(
                          h.div.attr("class", "grid grid-cols-[34%_30%_36%] items-center border-t border-border").children(
                            h.span
                              .attr("class", cn(cellPad, "text-[0.8125rem] font-medium text-[color:var(--chart-2)] tabular-nums"))
                              .children(added[0]),
                            h.span.attr("class", cellPad).children(
                              h.span
                                .attr(
                                  "class",
                                  "inline-flex h-[1.375rem] items-center gap-1.5 rounded-full border border-border bg-card px-2 text-[0.7188rem] font-medium"
                                )
                                .children(
                                  h.span.attr("class", "size-1.5 rounded-full bg-[color:var(--chart-2)]"),
                                  h.span.attr("class", "text-foreground/70").children(added[1])
                                )
                            ),
                            h.span
                              .attr("class", cn(cellPad, "text-[0.8125rem] text-[color:var(--chart-2)]"))
                              .children(added[2])
                          )
                        )
                    )
                )
              )
            )
          )
        )
      )
    }
  })
}

export { DiffTable }

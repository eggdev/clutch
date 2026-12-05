import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChevronDown, ChevronsUpDown, ChevronUp, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table"

// Data Table: sortable, clean table

/** A row's cell values: primitives the table can sort and print. */
export type DataTableCell = string | number | boolean | null | undefined

export interface Column<T> {
  readonly key: keyof T & string
  readonly header: string
  readonly sortable?: boolean | undefined
  /** Draws a cell; the result is the cell's content. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly render?: ((value: T[keyof T], row: T) => any) | undefined
  readonly className?: string | undefined
}

type SortDirection = "asc" | "desc" | null

// Numeric collation puts "9" before "20" before "100"; a plain string
// compare puts "100" first.
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })

const compareCells = (a: unknown, b: unknown) => {
  if (typeof a === "number" && typeof b === "number") return a - b
  return collator.compare(String(a ?? ""), String(b ?? ""))
}

const ariaSort = (active: boolean, direction: SortDirection) => {
  if (!active || !direction) return undefined
  return direction === "asc" ? "ascending" : "descending"
}

// -----------------------------------------------------------------------------
// State: the sorted column and its direction
// -----------------------------------------------------------------------------

const DataTableMessage = UiSchema.TaggedEnum({
  SortedBy: { key: Schema.String }
})

const DataTableState = Html.component({
  name: "DataTable",
  model: Schema.Struct({
    sortKey: Schema.NullOr(Schema.String),
    sortDir: Schema.NullOr(Schema.Literals(["asc", "desc"]))
  }),
  message: DataTableMessage
}).make({
  init: () => ({ sortKey: null, sortDir: null }),
  update: {
    // Click once for ascending, again for descending, a third time to clear.
    SortedBy: ($, { key }) => {
      if ($.model.sortKey !== key) return $.evolve({ sortKey: key, sortDir: "asc" })
      if ($.model.sortDir === "asc") return $.evolve({ sortDir: "desc" })
      if ($.model.sortDir === "desc") return $.evolve({ sortDir: null, sortKey: null })
      return $.evolve({ sortDir: "asc" })
    }
  },
  parts: (p, model) => ({
    sortKey: model.sortKey,
    sortDir: model.sortDir,
    /** The sort button for a column. */
    sort: p.part("button", (b, key: string) => b.on("click", DataTableMessage.SortedBy({ key })))
  })
})

// -----------------------------------------------------------------------------
// The table
// -----------------------------------------------------------------------------

export interface DataTableOptions<T> {
  /** Tells two tables in one view apart. */
  readonly key?: string | undefined
  readonly data: ReadonlyArray<T>
  readonly columns: ReadonlyArray<Column<T>>
  readonly className?: string | undefined
}

const DataTable = <M, T extends Record<string, DataTableCell>>(h: Html.H<M>, options: DataTableOptions<T>) => {
  const { data, columns, className } = options
  return DataTableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    view: (table) => {
      const { sortKey, sortDir } = table
      const sortedData =
        !sortKey || !sortDir
          ? data
          : [...data].sort((a, b) => {
            const cmp = compareCells(a[sortKey], b[sortKey])
            return sortDir === "asc" ? cmp : -cmp
          })
      return h.div
        .attr("class", cn("w-full overflow-auto rounded-[0.625rem] border border-border", className))
        .children(
          Table(h).children(
            TableHeader(h).children(
              TableRow(h, { className: "border-b border-border bg-secondary/50 hover:bg-secondary/50" }).children(
                columns.map((col) =>
                  TableHead(h, {
                    className: cn(
                      "h-10 px-4 text-left align-middle text-xs font-medium text-muted-foreground",
                      col.className
                    )
                  })
                    .key(col.key)
                    .attr("aria-sort", ariaSort(sortKey === col.key, sortDir))
                    .children(
                      col.sortable
                        ? table.sort(h.button, col.key)
                          .attr("type", "button")
                          .attr(
                            "class",
                            "inline-flex items-center gap-1 rounded-sm cursor-pointer select-none hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          )
                          .children(
                            col.header,
                            h.span.attr("class", "text-muted-foreground/50").children(
                              sortKey === col.key && sortDir === "asc"
                                ? Icon(h, ChevronUp, { className: "h-3.5 w-3.5" })
                                : sortKey === col.key && sortDir === "desc"
                                ? Icon(h, ChevronDown, { className: "h-3.5 w-3.5" })
                                : Icon(h, ChevronsUpDown, { className: "h-3.5 w-3.5" })
                            )
                          )
                        : col.header
                    )
                )
              )
            ),
            TableBody(h).children(
              sortedData.map((row, i) =>
                TableRow(h, {
                  className:
                    "border-b border-border/50 bg-background transition-colors last:border-0 hover:bg-secondary/30"
                })
                  .key(String(i))
                  .children(
                    columns.map((col) =>
                      TableCell(h, { className: cn("px-4 py-3 text-sm text-foreground", col.className) })
                        .key(col.key)
                        .children(col.render ? col.render(row[col.key], row) : String(row[col.key] ?? ""))
                    )
                  )
              ),
              sortedData.length === 0 &&
                TableRow(h, { className: "hover:bg-transparent" }).key("empty").children(
                  TableCell(h, { className: "px-4 py-8 text-center text-sm text-muted-foreground" })
                    .attr("colspan", String(columns.length))
                    .children("No data available")
                )
            )
          )
        )
    }
  })
}

export { DataTable }

import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Table: the `<table>` sits in a scroll wrapper, as the original's
// `<div class="relative w-full overflow-auto">` does. The returned builder is
// the `<table>`, so the caller chains its sections as children; `forward`
// puts the wrapper around it.

export interface TableOptions {
  readonly className?: string | undefined
}

const Table = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.table
    .attr("class", cn("w-full caption-bottom text-sm", options.className))
    .forward((table) => h.div.attr("class", "relative w-full overflow-auto").children(table))

const TableHeader = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.thead.attr("class", cn("[&_tr]:border-b", options.className))

const TableBody = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.tbody.attr("class", cn("[&_tr:last-child]:border-0", options.className))

const TableFooter = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.tfoot.attr("class", cn("bg-primary font-medium text-primary-foreground", options.className))

const TableRow = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.tr.attr(
    "class",
    cn("border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted", options.className)
  )

const TableHead = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.th.attr(
    "class",
    cn(
      "h-12 px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0",
      options.className
    )
  )

const TableCell = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.td.attr("class", cn("p-4 align-middle [&:has([role=checkbox])]:pr-0", options.className))

const TableCaption = <M>(h: Html.H<M>, options: TableOptions = {}) =>
  h.caption.attr("class", cn("mt-4 text-sm text-muted-foreground", options.className))

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption
}

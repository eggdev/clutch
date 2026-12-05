import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { Timer } from "./_motion-small-b"
import { freeze } from "./_motion-small"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const SMALL = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const

const EASE = [0.23, 1, 0.32, 1] as const
const LEAVE = [0.4, 0, 1, 1] as const
const HIDE = { duration: 0.12, ease: LEAVE } as const
const SHOW = { duration: 0.25, ease: EASE } as const

const STEP = 0.018
const STEP_CAP = 8
const SETTLE_MS = 380

export type SortDirection = "asc" | "desc"

export type SortState = { columnId: string; direction: SortDirection }

export type SortableColumn<T> = {
  id: string
  header: string
  width?: string
  align?: "start" | "end"
  numeric?: boolean
  sortable?: boolean
  value?: (row: T) => string | number | null | undefined
  cell?: (row: T) => unknown
}

export type OrderedRow<T> = { id: string; row: T; index: number }

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)

const SortSchema = Schema.Struct({ columnId: Schema.String, direction: Schema.Literals(["asc", "desc"]) })

const SortableMessage = UiSchema.TaggedEnum({
  Toggled: { columnId: Schema.String },
  MarkToggled: { id: Schema.String },
  Settled: { token: Schema.String }
})

export const SortableEvents = UiSchema.TaggedEnum({
  SortChanged: { sort: Schema.NullOr(SortSchema) },
  MarkChanged: { id: Schema.NullOr(Schema.String) }
})

/**
 * The table's state: the sort (controlled with `sort`, else its own), the
 * followed row, whether a sort has been asked for, and whether rows are
 * moving (the gridlines hide for `SETTLE_MS` after a sort).
 */
const SortableState = Html.component({
  name: "IxSortableTable",
  props: Schema.Struct({
    sort: Schema.optional(Schema.NullOr(SortSchema)),
    defaultSort: Schema.optional(Schema.NullOr(SortSchema)),
    restoreOriginal: Schema.Boolean,
    reduced: Schema.Boolean
  }),
  model: Schema.Struct({
    internal: Schema.NullOr(SortSchema),
    marked: Schema.NullOr(Schema.String),
    touched: Schema.Boolean,
    moving: Schema.Boolean,
    seq: Schema.Number
  }),
  message: SortableMessage,
  events: SortableEvents
}).make({
  init: ($) => ({
    internal: $.props.defaultSort ?? null,
    marked: null,
    touched: false,
    moving: false,
    seq: 0
  }),
  update: {
    Toggled: ($, { columnId }) => {
      const controlled = $.props.sort !== undefined
      const current = controlled ? $.props.sort : $.model.internal
      const next: SortState | null = !current || current.columnId !== columnId
        ? { columnId, direction: "asc" }
        : current.direction === "asc"
        ? { columnId, direction: "desc" }
        : $.props.restoreOriginal
        ? null
        : { columnId, direction: "asc" }
      let draft = $.evolve({ touched: true })
      if (!controlled) draft = draft.evolve({ internal: next })
      if (!$.props.reduced) draft = draft.evolve({ moving: true, seq: (n: number) => n + 1 })
      return draft.emit(SortableEvents.SortChanged({ sort: next }))
    },
    MarkToggled: ($, { id }) => {
      const next = $.model.marked === id ? null : id
      return $.evolve({ marked: next }).emit(SortableEvents.MarkChanged({ id: next }))
    },
    Settled: ($, { token }) => (token === String($.model.seq) && $.model.moving ? $.evolve({ moving: false }) : $.model)
  },
  parts: (p, model) => {
    const sort = p.props.sort !== undefined ? p.props.sort : model.internal
    return {
      sort,
      marked: model.marked,
      touched: model.touched,
      moving: model.moving,
      root: p.part((b: any) =>
        b.onMount(
          Timer({ token: String(model.seq), ms: model.moving ? SETTLE_MS : -1 }).pipe(
            Mount.map(({ token }) => SortableMessage.Settled({ token }))
          )
        )
      ),
      header: p.part("button", (b: any, columnId: string) => b.on("click", SortableMessage.Toggled({ columnId }))),
      mark: p.part("button", (b: any, id: string) => b.on("click", SortableMessage.MarkToggled({ id })))
    }
  }
})

export interface SortableTableOptions<M, T> {
  /** Tells two tables in one view apart. */
  readonly key?: string | undefined
  readonly rows: ReadonlyArray<T>
  readonly columns: ReadonlyArray<SortableColumn<T>>
  readonly getRowId: (row: T) => string
  readonly label: string
  readonly rowHeight?: number | undefined
  readonly maxHeight?: number | undefined
  readonly sort?: SortState | null | undefined
  readonly defaultSort?: SortState | null | undefined
  readonly onSortChange?: ((next: SortState | null) => M | undefined) | undefined
  readonly markable?: boolean | undefined
  readonly onMarkChange?: ((id: string | null) => M | undefined) | undefined
  readonly getRowLabel?: ((row: T) => string) | undefined
  readonly className?: string | undefined
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" })

/** `useSortableRows`: the rows in sort order, with their original index kept for ties. */
const order = <T>(
  rows: ReadonlyArray<T>,
  getRowId: (row: T) => string,
  getValue: (row: T, columnId: string) => string | number | null | undefined,
  current: SortState | null
): Array<OrderedRow<T>> => {
  const base = rows.map((row, i) => ({ id: getRowId(row), row, i }))
  if (current) {
    const dir = current.direction === "asc" ? 1 : -1
    base.sort((x, y) => {
      const a = getValue(x.row, current.columnId)
      const b = getValue(y.row, current.columnId)
      const emptyA = a === null || a === undefined || a === ""
      const emptyB = b === null || b === undefined || b === ""
      if (emptyA || emptyB) {
        if (emptyA && emptyB) return x.i - y.i
        return emptyA ? 1 : -1
      }
      const d = isNumber(a) && isNumber(b) ? a - b : collator.compare(String(a), String(b))
      return d === 0 ? x.i - y.i : d * dir
    })
  }
  return base.map(({ id, row }, index) => ({ id, row, index }))
}

const SORT_ARROW = {
  d: "M5 8.6V1.6M5 1.6 2.2 4.4M5 1.6l2.8 2.8",
  stroke: "currentColor",
  "stroke-width": "1.4",
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
} as const

/**
 * A table whose rows glide to their sorted place (a staggered spring on
 * each row's `y`), with sortable headers and an optional "follow" toggle.
 */
export const SortableTable = <M, T>(h: Html.H<M>, options: SortableTableOptions<M, T>) => {
  const rowHeight = options.rowHeight ?? 44
  const markable = options.markable ?? false
  const reduced = reducedMotion()
  const uid = h.id("ix-sortable-table", options.key)
  const rows = options.rows
  const columns = options.columns
  const getValue = (row: T, columnId: string) => {
    const column = columns.find((c) => c.id === columnId)
    return column?.value ? column.value(row) : null
  }
  const template = (markable ? "28px " : "") + columns.map((c) => c.width ?? "minmax(0, 1fr)").join(" ")

  return SortableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.sort === undefined ? {} : { sort: options.sort }),
      ...(options.defaultSort === undefined ? {} : { defaultSort: options.defaultSort }),
      restoreOriginal: true,
      reduced
    },
    onEmit: {
      SortChanged: ({ sort }: { sort: SortState | null }) => options.onSortChange?.(sort),
      MarkChanged: ({ id }: { id: string | null }) => options.onMarkChange?.(id)
    },
    view: (parts: any) => {
      const current: SortState | null = parts.sort
      const marked: string | null = parts.marked
      const moving: boolean = parts.moving
      const ordered = order(rows, options.getRowId, getValue, current)
      const ariaSort = (columnId: string): "ascending" | "descending" | "none" =>
        current?.columnId === columnId ? (current.direction === "asc" ? "ascending" : "descending") : "none"
      const nameOf = (row: T) =>
        options.getRowLabel?.(row) ?? String(columns[0]?.value?.(row) ?? options.getRowId(row))
      const activeHeader = columns.find((c) => c.id === current?.columnId)?.header
      const message = !parts.touched
        ? ""
        : current && activeHeader
        ? `Sorted by ${activeHeader}, ${current.direction === "asc" ? "ascending" : "descending"}. ${rows.length} rows.`
        : `Original order restored. ${rows.length} rows.`

      const headerCells = columns.map((column) => {
        const state = ariaSort(column.id)
        const active = state !== "none"
        const end = column.align === "end"
        const arrow = {
          initial: false as const,
          animate: {
            rotate: state === "descending" ? 180 : 0,
            opacity: active ? 1 : 0,
            scale: active ? 1 : 0.72
          },
          transition: reduced ? { duration: 0 } : SMALL
        }
        return h.div
          .key(column.id)
          .attr("role", "columnheader")
          .attr("aria-sort", column.sortable === false ? undefined : state)
          .attr("class", "min-w-0")
          .children(
            column.sortable === false
              ? h.span
                .attr(
                  "class",
                  `block truncate px-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground ${
                    end ? "text-right" : ""
                  }`
                )
                .children(column.header)
              : parts.header(
                h.button
                  .attr("type", "button")
                  .attr(
                    "class",
                    `group flex h-7 w-full items-center gap-1.5 rounded-md px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
                      end ? "flex-row-reverse" : ""
                    }`
                  ),
                column.id
              ).children(
                h.span
                  .attr(
                    "class",
                    `truncate text-[0.6875rem] font-semibold uppercase tracking-[0.08em] ${
                      active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                    }`
                  )
                  .children(column.header),
                h.span
                  .attr("aria-hidden", "true")
                  .attr("class", "shrink-0 text-foreground")
                  .style(freeze(uid, `arrow-${column.id}`, () => firstStyle(arrow)))
                  .onMount(motion(arrow))
                  .children(
                    (h.svg as any)
                      .attrs({ width: "9", height: "9", viewBox: "0 0 10 10", fill: "none" })
                      .children(h.path.attrs(SORT_ARROW as any))
                  )
              )
          )
      })

      const rowEls = ordered.map(({ id, row, index }) => {
        const isMarked = markable && marked === id
        const move = {
          initial: false as const,
          animate: { y: index * rowHeight },
          transition: reduced ? { duration: 0 } : { ...CELL, delay: Math.min(index, STEP_CAP) * STEP }
        }
        const check = {
          initial: false as const,
          animate: { scale: marked === id ? 1 : 0.4 },
          transition: reduced ? { duration: 0 } : CELL
        }
        return h.div
          .key(id)
          .attr("role", "row")
          .attr("aria-rowindex", String(index + 2))
          .attr("aria-current", isMarked ? ("true" as const) : undefined)
          .attr(
            "class",
            `absolute inset-x-0 top-0 grid items-center gap-x-2 px-2 transition-colors duration-fast ${
              isMarked ? "bg-muted" : ""
            }`
          )
          .style(
            freeze(uid, `row-${id}`, () => ({
              ...firstStyle(move),
              height: `${rowHeight}px`,
              "grid-template-columns": template
            }))
          )
          .onMount(motion(move))
          .children(
            ...[
              markable
              ? h.div
                .key("mark")
                .attr("role", "cell")
                .attr("class", "min-w-0")
                .children(
                  parts.mark(
                    h.button
                      .attr("type", "button")
                      .attr("aria-pressed", marked === id ? "true" : "false")
                      .attr(
                        "class",
                        `flex size-[1.125rem] items-center justify-center rounded-sm border outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
                          marked === id
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-transparent"
                        }`
                      ),
                    id
                  ).children(
                    h.span.attr("class", "sr-only").children(`Follow ${nameOf(row)}`),
                    (h.svg as any)
                      .attrs({
                        "aria-hidden": "true",
                        width: "11",
                        height: "11",
                        viewBox: "0 0 12 12",
                        fill: "none"
                      })
                      .style(
                        freeze(uid, `check-${id}`, () => firstStyle(check))
                      )
                      .onMount(motion(check))
                      .children(
                        h.path.attrs({
                          d: "M2.6 6.3 4.9 8.6 9.4 3.4",
                          stroke: "currentColor",
                          "stroke-width": "1.6",
                          "stroke-linecap": "round",
                          "stroke-linejoin": "round"
                        } as any)
                      )
                  )
                )
              : null,
            ...columns.map((column, c) => {
              const raw = column.value?.(row)
              const content = column.cell
                ? column.cell(row)
                : raw === null || raw === undefined || raw === ""
                ? "—"
                : String(raw)
              return h.div
                .key(column.id)
                .attr("role", "cell")
                .attr(
                  "class",
                  `min-w-0 truncate px-1.5 text-[0.8125rem] ${column.align === "end" ? "text-right" : ""} ${
                    column.numeric ? "tabular-nums" : ""
                  } ${c === 0 ? "font-medium text-foreground" : "text-muted-foreground"}`
                )
                .children(content as any)
            })
            ]
          )
      })

      const fade = { initial: false as const, animate: { opacity: moving ? 0 : 1 }, transition: moving ? HIDE : SHOW }

      return parts.root(
        h.div.attr(
          "class",
          `overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm ${options.className ?? ""}`
        )
      ).children(
        h.div
          .attr("role", "table")
          .attr("aria-label", options.label)
          .attr("aria-rowcount", String(rows.length + 1))
          .attr("aria-colcount", String(columns.length + (markable ? 1 : 0)))
          .children(
            h.div.attr("role", "rowgroup").children(
              h.div
                .attr("role", "row")
                .attr("aria-rowindex", "1")
                .attr("class", "grid h-9 items-center gap-x-2 border-b border-border px-2")
                .style({ gridTemplateColumns: template })
                .children(
                  markable
                    ? h.div
                      .key("follow")
                      .attr("role", "columnheader")
                      .attr("class", "min-w-0")
                      .children(h.span.attr("class", "sr-only").children("Follow"))
                    : null,
                  ...headerCells
                )
            ),
            h.div
              .attr("role", "rowgroup")
              .attr(
                "class",
                `relative overflow-y-auto overscroll-contain ${options.maxHeight ? "[scrollbar-gutter:stable]" : ""}`
              )
              .style({
                height: `${(rows.length || 1) * rowHeight}px`,
                ...(options.maxHeight ? { maxHeight: `${options.maxHeight}px` } : {})
              })
              .children(
                rows.length === 0
                  ? h.div
                    .key("empty")
                    .attr("role", "row")
                    .attr("class", "absolute inset-x-0 top-0 flex items-center px-3.5")
                    .style({ height: `${rowHeight}px` })
                    .children(
                      h.span.attr("role", "cell").attr("class", "text-[0.7813rem] text-muted-foreground").children(
                        "No rows"
                      )
                    )
                  : null,
                ...rowEls,
                h.div
                  .key("lines")
                  .attr("aria-hidden", "true")
                  .attr("class", "pointer-events-none absolute inset-0")
                  .style(freeze(uid, "lines", () => firstStyle(fade)))
                  .onMount(motion(fade))
                  .children(
                    Array.from({ length: Math.max(0, rows.length - 1) }, (_, i) =>
                      h.div
                        .key(String(i))
                        .attr("class", "absolute inset-x-0 border-t border-border")
                        .style({ top: `${(i + 1) * rowHeight}px` }))
                  )
              )
          ),
        h.div
          .attr("role", "status")
          .attr("aria-live", "polite")
          .attr("class", "sr-only")
          .children(message)
      )
    }
  } as any)
}

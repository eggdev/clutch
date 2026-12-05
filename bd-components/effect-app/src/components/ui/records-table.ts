import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// RecordsTable: a compact CRM grid with the details that make a wide table
// feel usable: explicit grid lines, a restrained tag palette, a sticky first
// column, real links, selection, sorting, and a calculation footer.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/

type Strength = "strong" | "weak" | "veryweak" | "none"
type SortKey = "name" | "last" | "strength"

const STRENGTH: Record<Strength, { label: string; color: string; rank: number }> = {
  strong: { label: "Very strong", color: "var(--chart-2)", rank: 3 },
  weak: { label: "Weak", color: "var(--chart-4)", rank: 2 },
  veryweak: { label: "Very weak", color: "var(--destructive)", rank: 1 },
  none: { label: "No communication", color: "var(--muted-foreground)", rank: 0 }
}

const TAG_COLORS: Record<string, string> = {
  B2B: "var(--chart-4)",
  B2C: "var(--chart-2)",
  Cafe: "var(--destructive)",
  Catering: "var(--chart-5)",
  "Dairy-free": "var(--chart-1)",
  Gelato: "var(--chart-5)",
  Imports: "var(--chart-1)",
  Local: "var(--chart-2)",
  Seasonal: "var(--chart-4)",
  Sorbet: "var(--chart-1)",
  Vegan: "var(--chart-2)",
  Wholesale: "var(--chart-3)"
}

export interface RecordRow {
  readonly id: string
  readonly name: string
  readonly tags: ReadonlyArray<string>
  readonly last: string
  readonly strength: Strength
  readonly website?: string | undefined
}

const DEFAULT_ROWS: ReadonlyArray<RecordRow> = [
  { id: "aurora", name: "Aurora Scoops, Reykjavik", tags: ["Gelato", "Seasonal"], last: "9 days ago", strength: "strong", website: "aurora-scoops.example.com" },
  { id: "kumo", name: "Kumo Creamery, Tokyo", tags: ["B2C", "Cafe", "Vegan"], last: "3 weeks ago", strength: "strong", website: "kumo-creamery.example.com" },
  { id: "sol-nieve", name: "Sol y Nieve, Buenos Aires", tags: ["Gelato", "Local"], last: "2 months ago", strength: "weak", website: "sol-y-nieve.example.com" },
  { id: "maple-orbit", name: "Maple Orbit, Montreal", tags: ["B2B", "Wholesale", "Seasonal"], last: "15 days ago", strength: "weak", website: "maple-orbit.example.com" },
  { id: "blue-fig", name: "Blue Fig Gelato, Florence", tags: ["Gelato", "Cafe"], last: "over 1 year ago", strength: "veryweak", website: "blue-fig.example.com" },
  { id: "sahara-swirl", name: "Sahara Swirl, Marrakech", tags: ["Sorbet", "Local"], last: "5 months ago", strength: "veryweak" },
  { id: "cloudberry", name: "Cloudberry Cone, Helsinki", tags: ["Dairy-free", "Seasonal"], last: "No contact", strength: "none", website: "cloudberry-cone.example.com" },
  { id: "palm-sugar", name: "Palm Sugar Creamery, Bangkok", tags: ["B2C", "Vegan"], last: "3 months ago", strength: "veryweak", website: "palm-sugar.example.com" },
  { id: "silk-road", name: "Silk Road Sorbet, Tbilisi", tags: ["Sorbet", "Imports"], last: "about 1 month ago", strength: "weak", website: "silk-road.example.com" },
  { id: "ember-cone", name: "Ember Cone Company, Seoul", tags: ["B2C", "Vegan"], last: "15 days ago", strength: "weak", website: "ember-cone.example.com" },
  { id: "coral-coast", name: "Coral Coast Sorbet, Honolulu", tags: ["Sorbet", "Local"], last: "9 days ago", strength: "strong", website: "coral-coast.example.com" },
  { id: "mooncake", name: "Mooncake Ice Cream, Singapore", tags: ["B2B", "Wholesale"], last: "about 1 month ago", strength: "veryweak", website: "mooncake-ice-cream.example.com" }
]

// -----------------------------------------------------------------------------
// State: the selected rows and the sort
// -----------------------------------------------------------------------------

const RecordsTableMessage = UiSchema.TaggedEnum({
  ToggledRow: { id: Schema.String },
  ToggledAll: { ids: Schema.Array(Schema.String), select: Schema.Boolean },
  SortedBy: { key: Schema.Literals(["name", "last", "strength"]) }
})

const RecordsTableState = Html.component({
  name: "RecordsTable",
  model: Schema.Struct({
    selected: Schema.Array(Schema.String),
    sortKey: Schema.Literals(["name", "last", "strength"]),
    sortDir: Schema.Literals([1, -1])
  }),
  message: RecordsTableMessage
}).make({
  init: () => ({ selected: [], sortKey: "name", sortDir: 1 }),
  update: {
    ToggledRow: ($, { id }) =>
      $.evolve({
        selected: $.model.selected.includes(id) ? $.model.selected.filter((x) => x !== id) : [...$.model.selected, id]
      }),
    ToggledAll: ($, { ids, select }) =>
      $.evolve({
        selected: select
          ? [...$.model.selected, ...ids.filter((id) => !$.model.selected.includes(id))]
          : $.model.selected.filter((id) => !ids.includes(id))
      }),
    SortedBy: ($, { key }) =>
      $.model.sortKey === key ? $.evolve({ sortDir: $.model.sortDir === 1 ? -1 : 1 }) : $.evolve({ sortKey: key, sortDir: 1 })
  },
  parts: (p, model) => ({
    selected: new Set(model.selected),
    sortKey: model.sortKey,
    sortDir: model.sortDir,
    toggleRow: p.part("input", (b, id: string) => b.on("change", RecordsTableMessage.ToggledRow({ id }))),
    toggleAll: p.part("input", (b, ids: ReadonlyArray<string>, select: boolean) =>
      b.on("change", RecordsTableMessage.ToggledAll({ ids, select }))),
    sort: p.part("button", (b, key: SortKey) => b.on("click", RecordsTableMessage.SortedBy({ key })))
  })
})

// -----------------------------------------------------------------------------
// The table
// -----------------------------------------------------------------------------

const headerCell =
  "border-b border-border bg-muted px-2.5 py-1.5 text-left text-[0.7188rem] font-medium text-muted-foreground whitespace-nowrap"
const bodyCell = "border-b border-border px-2.5 py-1.5 text-[0.75rem] text-foreground/80 whitespace-nowrap"

export interface RecordsTableOptions {
  /** Tells two tables in one view apart. */
  readonly key?: string | undefined
  readonly records?: ReadonlyArray<RecordRow> | undefined
  readonly className?: string | undefined
}

const RecordsTable = <M>(h: Html.H<M>, options: RecordsTableOptions = {}) => {
  const records = options.records ?? DEFAULT_ROWS

  /** `<Icon>`: a 24px-viewBox stroke icon drawn from one path. */
  const icon = (size: number, strokeWidth: number, d: string) =>
    h.svg
      .attrs({
        width: String(size),
        height: String(size),
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": String(strokeWidth),
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "aria-hidden": "true"
      } as any)
      .children(h.path.attrs({ d }))

  return RecordsTableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    view: (table) => {
      const sort = { key: table.sortKey, dir: table.sortDir }
      const visibleRows = [...records].sort((a, b) => {
        const value =
          sort.key === "name"
            ? a.name.localeCompare(b.name)
            : sort.key === "last"
            ? a.last.localeCompare(b.last)
            : STRENGTH[a.strength].rank - STRENGTH[b.strength].rank
        return value * sort.dir
      })
      const selected = table.selected
      const allSelected = visibleRows.length > 0 && visibleRows.every((row) => selected.has(row.id))
      const partiallySelected = !allSelected && visibleRows.some((row) => selected.has(row.id))
      const average = Math.round(
        (records.reduce((sum, row) => sum + STRENGTH[row.strength].rank, 0) / records.length / 3) * 100
      )

      const checkbox = (input: any, checked: boolean, label: string, mixed = false) =>
        h.label.attr("class", "flex shrink-0 cursor-pointer items-center").attr("title", label).children(
          input
            .attr("type", "checkbox")
            .checked(checked)
            .attr("aria-label", label)
            .attr("class", "sr-only"),
          h.span
            .attr(
              "class",
              cn(
                "flex size-4 items-center justify-center rounded-[0.3125rem] transition-colors duration-fast",
                checked || mixed
                  ? "bg-primary text-primary-foreground"
                  : "text-transparent shadow-[inset_0_0_0_0.0938rem_var(--border)]"
              )
            )
            .children(
              mixed
                ? h.span.attr("class", "h-[0.0938rem] w-2 rounded-full bg-primary-foreground")
                : checked
                ? icon(12, 3, "m5 12 4 4L19 6")
                : null
            )
        )

      const tag = (name: string) => {
        const color = TAG_COLORS[name] ?? "var(--muted-foreground)"
        return h.span
          .key(name)
          .attr(
            "class",
            "inline-flex h-[1.25rem] items-center gap-1 rounded-full border border-border px-1.5 text-[0.6875rem] font-medium text-foreground/80"
          )
          .style({ background: `color-mix(in oklab, ${color} 9%, transparent)` })
          .children(h.span.attr("class", "size-1.5 rounded-full").style({ background: color }), name)
      }

      const headerButton = (label: string, iconPath: string, sortKey?: SortKey) => {
        const button = sortKey ? table.sort(h.button, sortKey) : h.button
        return h.th.key(label).attr("class", headerCell).children(
          button
            .attr("type", "button")
            .attr("class", "flex w-full items-center gap-1.5 text-left")
            .children(
              h.span.attr("class", "text-muted-foreground").children(icon(14, 1.8, iconPath)),
              h.span.attr("class", "truncate").children(label),
              sortKey && sort.key === sortKey
                ? h.span
                  .style({ transform: sort.dir === -1 ? "rotate(180deg)" : undefined })
                  .children(icon(12, 1.8, "M12 5v14M5 12l7 7 7-7"))
                : null
            )
        )
      }

      return h.div
        .attr("class", cn("w-full overflow-hidden rounded-xl border border-border bg-card shadow-sm", options.className))
        .children(
          h.div
            .attr("class", "relative isolate max-h-[20rem] overflow-auto [&::-webkit-scrollbar]:hidden")
            .style({ scrollbarWidth: "none" })
            .attr("role", "region")
            .attr("tabindex", "0")
            .attr(
              "aria-label",
              "Companies table. Scroll horizontally and vertically to view all columns and records."
            )
            .children(
              h.table.attr("class", "w-full min-w-[45rem] border-collapse text-left").children(
                h.thead.attr("class", "sticky top-0 z-20").children(
                  h.tr.children(
                    h.th.key("company").attr("class", cn(headerCell, "sticky left-0 z-30 bg-muted")).children(
                      h.div.attr("class", "flex items-center gap-2").children(
                        checkbox(
                          table.toggleAll(
                            h.input,
                            visibleRows.map((row) => row.id),
                            !allSelected
                          ),
                          allSelected,
                          "Select all companies",
                          partiallySelected
                        ),
                        h.span.children("Company")
                      )
                    ),
                    headerButton(
                      "Categories",
                      "m20.6 13.4-8.6 8.6-8-8V4h10l6.6 6.6a2 2 0 0 1 0 2.8zM7 7h.01"
                    ),
                    headerButton("Last interaction", "M3 5h18M3 12h12M3 19h7M18 15v6m-3-3h6", "last"),
                    headerButton(
                      "Connection strength",
                      "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1a5.5 5.5 0 1 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.9z",
                      "strength"
                    ),
                    headerButton(
                      "Links",
                      "M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1"
                    )
                  )
                ),
                h.tbody.children(
                  visibleRows.map((row) => {
                    const isSelected = selected.has(row.id)
                    const strength = STRENGTH[row.strength]
                    return h.tr
                      .key(row.id)
                      .attr("class", cn("transition-colors", isSelected ? "bg-primary/5" : "hover:bg-accent/50"))
                      .children(
                        h.td
                          .key("name")
                          .attr("class", cn(bodyCell, "sticky left-0 z-[1]", isSelected ? "bg-primary/5" : "bg-card"))
                          .children(
                            h.div.attr("class", "flex items-center gap-2").children(
                              checkbox(table.toggleRow(h.input, row.id), isSelected, `Select ${row.name}`),
                              h.span
                                .attr("aria-hidden", "true")
                                .attr(
                                  "class",
                                  "flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-[0.625rem] font-semibold text-muted-foreground"
                                )
                                .children(row.name.slice(0, 1).toUpperCase()),
                              row.website
                                ? h.a
                                  .attr("href", `https://${row.website}`)
                                  .attr("target", "_blank")
                                  .attr("rel", "noreferrer")
                                  .attr(
                                    "class",
                                    "truncate font-medium text-foreground underline decoration-transparent underline-offset-2 hover:decoration-border"
                                  )
                                  .children(row.name)
                                : h.span.attr("class", "truncate font-medium text-foreground").children(row.name)
                            )
                          ),
                        h.td.key("tags").attr("class", bodyCell).children(
                          h.div.attr("class", "flex gap-1").children(
                            row.tags.slice(0, 4).map(tag),
                            row.tags.length > 4
                              ? h.span
                                .attr("class", "text-[0.6875rem] text-muted-foreground")
                                .children(`+${row.tags.length - 4}`)
                              : null
                          )
                        ),
                        h.td
                          .key("last")
                          .attr("class", cn(bodyCell, row.last === "No contact" && "text-muted-foreground"))
                          .children(row.last),
                        h.td.key("strength").attr("class", bodyCell).children(
                          h.span.attr("class", "inline-flex items-center gap-1.5").children(
                            h.span.attr("class", "size-1.5 rounded-full").style({ background: strength.color }),
                            strength.label
                          )
                        ),
                        h.td.key("links").attr("class", bodyCell).children(
                          row.website
                            ? h.a
                              .attr(
                                "class",
                                "inline-flex items-center gap-1 text-foreground/80 underline decoration-border underline-offset-2 transition-colors hover:decoration-foreground"
                              )
                              .attr("href", `https://${row.website}`)
                              .attr("target", "_blank")
                              .attr("rel", "noreferrer")
                              .children(row.website, icon(11, 1.8, "M14 5h5v5M19 5l-8 8"))
                            : h.span.attr("class", "text-muted-foreground").children("-")
                        )
                      )
                  })
                ),
                h.tfoot.attr("class", "sticky bottom-0 z-20").children(
                  h.tr.children(
                    h.td
                      .key("count")
                      .attr("class", cn(bodyCell, "sticky left-0 z-30 border-t bg-muted font-medium text-foreground"))
                      .children(
                        h.span.attr("class", "tabular-nums").children(String(records.length)),
                        " ",
                        h.span.attr("class", "text-muted-foreground").children("count")
                      ),
                    h.td.key("calc").attr("class", cn(bodyCell, "border-t bg-muted")).children(
                      h.button
                        .attr("type", "button")
                        .attr(
                          "class",
                          "inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
                        )
                        .children(icon(13, 1.8, "M12 5v14M5 12h14"), "Add calculation")
                    ),
                    h.td.key("last").attr("class", cn(bodyCell, "border-t bg-muted text-muted-foreground")).children("-"),
                    h.td.key("strength").attr("class", cn(bodyCell, "border-t bg-muted")).children(
                      h.span.attr("class", "inline-flex items-center gap-1.5").children(
                        h.span.attr("class", "size-1.5 rounded-full").style({ background: "var(--chart-4)" }),
                        `${average}% average`
                      )
                    ),
                    h.td
                      .key("links")
                      .attr("class", cn(bodyCell, "border-t bg-muted text-muted-foreground"))
                      .children(`${records.filter((row) => row.website).length} links`)
                  )
                )
              )
            )
        )
    }
  })
}

export { RecordsTable }

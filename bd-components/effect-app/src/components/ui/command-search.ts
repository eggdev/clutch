import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { FADE_IN, installCss } from "./_ai-shared"

// CommandSearch: command search with live filtering, a clear action, and an
// empty state. The original's inline `<style>` keyframes go in `<head>` once.

installCss("bui-fade-in", FADE_IN)

const DEFAULT_ITEMS = [
  "Forecast summer demand",
  "Find waffle cone suppliers",
  "Compare seasonal flavors",
  "Draft flavor launch plan",
  "Check cold-chain status",
  "Audit sugar costs",
  "Retire low sellers"
]

const CommandSearchMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Picked: { item: Schema.String }
})

const CommandSearchEvents = UiSchema.TaggedEnum({
  Selected: { suggestion: Schema.String }
})

const CommandSearchState = Html.component({
  name: "CommandSearch",
  props: Schema.Struct({
    suggestions: Schema.Array(Schema.String),
    placeholder: Schema.String,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ query: Schema.String }),
  message: CommandSearchMessage,
  events: CommandSearchEvents
}).make({
  init: () => ({ query: "" }),
  update: {
    Typed: ($, { value }) => $.evolve({ query: value }),
    Cleared: ($) => $.evolve({ query: "" }),
    Picked: ($, { item }) => $.evolve({ query: item }).emit(CommandSearchEvents.Selected({ suggestion: item }))
  },
  view: (h, model) => {
    const { suggestions, placeholder, className } = h.props
    const query = model.query
    const results = query
      ? suggestions.filter((i) => i.toLowerCase().includes(query.toLowerCase()))
      : suggestions.slice(0, 5)
    const empty = query.length > 2 && results.length === 0
    const svg = (size: string, strokeWidth: string, className: string | undefined, ...children: Array<any>) =>
      (h.svg as any)
        .attrs({
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": strokeWidth,
          "stroke-linecap": "round",
          "aria-hidden": "true",
          ...(className === undefined ? {} : { class: className })
        })
        .children(...children)
    const glass = (size: string, strokeWidth: string, className?: string) =>
      svg(size, strokeWidth, className, (h as any).circle.attrs({ cx: "11", cy: "11", r: "7" }), h.path.attrs({ d: "M21 21l-4.3-4.3" }))
    return h.div
      .attr("class", cn("flex min-h-[15.5rem] w-full max-w-[18rem] flex-col items-stretch", className))
      .children(
        h.div.attr("class", "w-full self-start overflow-hidden rounded-xl border border-border bg-card shadow-md").children(
          h.div
            .attr(
              "class",
              "flex h-10 items-center gap-2 border-b border-border px-3 transition-colors duration-fast focus-within:bg-accent/60"
            )
            .children(
              glass("14", "2", "shrink-0 text-muted-foreground"),
              h.input
                .value(query)
                .attr("placeholder", placeholder)
                .attr("aria-label", placeholder)
                .attr(
                  "class",
                  "min-w-0 flex-1 bg-transparent text-[0.8125rem] text-foreground outline-none placeholder:text-muted-foreground"
                )
                .on("input", ({ value }) => CommandSearchMessage.Typed({ value })),
              query
                ? h.button
                  .attr("aria-label", "Clear search")
                  .attr("type", "button")
                  .attr(
                    "class",
                    "flex size-[1.375rem] items-center justify-center rounded-full text-muted-foreground transition-colors duration-fast hover:bg-accent hover:text-foreground"
                  )
                  .style({ animation: "bui-fade-in 150ms ease-out both" })
                  .on("click", CommandSearchMessage.Cleared())
                  .children(svg("11", "2.2", undefined, h.path.attrs({ d: "M18 6L6 18M6 6l12 12" })))
                : null
            ),
          empty
            ? h.div
              .key("empty")
              .attr("class", "flex flex-col items-center justify-center gap-1 px-4 py-8")
              .style({ animation: "bui-fade-in 250ms ease-out both" })
              .children(
                h.span
                  .attr(
                    "class",
                    "mb-1.5 flex size-8 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground"
                  )
                  .children(glass("15", "1.8")),
                h.span.attr("class", "text-[0.8125rem] font-medium text-foreground").children("No results found"),
                h.span.attr("class", "text-[0.75rem] text-muted-foreground").children("Adjust your search to try again")
              )
            : h.div
              .key("results")
              .attr("class", "p-1")
              .attr("role", "listbox")
              .attr("aria-label", "Suggestions")
              .children(
                ...results.map((item) =>
                  h.button
                    .key(item)
                    .attr("type", "button")
                    .attr("role", "option")
                    .attr("aria-selected", "false")
                    .attr(
                      "class",
                      "flex h-8 w-full items-center rounded-[0.375rem] px-2 text-left text-[0.8125rem] text-foreground transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    )
                    .style({ animation: "bui-fade-in 200ms ease-out both" })
                    .on("click", CommandSearchMessage.Picked({ item }))
                    .children(item)
                )
              )
        )
      )
  }
})

export interface CommandSearchOptions<M> {
  /** Tells two searches in one view apart. */
  readonly key?: string | undefined
  readonly suggestions?: ReadonlyArray<string> | undefined
  /** Default `"Search flavors"`. */
  readonly placeholder?: string | undefined
  readonly onSelect?: ((suggestion: string) => M | undefined) | undefined
  readonly className?: string | undefined
}

/**
 * ```ts
 * CommandSearch(h, {})
 * CommandSearch(h, { suggestions: ["Find suppliers"], onSelect: (s) => Message.Ran({ s }) })
 * ```
 */
const CommandSearch = <M>(h: Html.H<M>, options: CommandSearchOptions<M> = {}) =>
  CommandSearchState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      suggestions: options.suggestions ?? DEFAULT_ITEMS,
      placeholder: options.placeholder ?? "Search flavors",
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { Selected: ({ suggestion }) => options.onSelect?.(suggestion) }
  })

export { CommandSearch }

import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { reactTaskCommand } from "@/lib/react-task"
import { cn } from "@/lib/utils"

// SidebarNav: workspace navigation with direct selection, quick search, and
// a hover pill that glides between items.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/

type Item = {
  readonly key: string
  readonly label: string
  readonly section: string
  readonly count?: boolean
  readonly plus?: boolean
}

const ITEMS: ReadonlyArray<Item> = [
  { key: "activity", label: "Home", section: "Workspace" },
  { key: "tasks", label: "Agent tasks", section: "Workspace", count: true },
  { key: "dashboard", label: "Inbox", section: "Workspace" },
  { key: "spaces", label: "Suppliers", section: "Objects", plus: true },
  { key: "analytics", label: "Inventory", section: "Objects" }
]

const SECTIONS = ["Workspace", "Objects"]

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const SidebarNavMessage = UiSchema.TaggedEnum({
  /** The pointer entered or left an item: applied a task later (`HoverApplied`), as React renders it. */
  Hovered: { key: Schema.NullOr(Schema.String) },
  HoverApplied: { key: Schema.NullOr(Schema.String) },
  /** Focus and blur are discrete events: React renders them at once. */
  Focused: { key: Schema.NullOr(Schema.String) },
  Chose: { key: Schema.String },
  Typed: { query: Schema.String },
  AddedTask: {},
  Measured: { top: Schema.Number, height: Schema.Number }
})

const HoverTask = reactTaskCommand("SidebarNavHoverTask", { key: Schema.NullOr(Schema.String) }, ({ key }) =>
  SidebarNavMessage.HoverApplied({ key }))

/**
 * `useLayoutEffect` over the hovered (else active) item: measures it against
 * the nav and reports the pill's box. The items sit in the nav in the order
 * of `ITEMS`, so an index finds the item without a ref.
 */
const Measure = Mount.makeStream(
  "SidebarNavMeasure",
  { args: { index: Schema.Number } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof SidebarNavMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const measure = (index: number) => {
          const target = node.querySelectorAll<HTMLElement>("button")[index]
          if (target === undefined) return
          const container = node.getBoundingClientRect()
          const rect = target.getBoundingClientRect()
          // React measures inside the event that caused the change, before the
          // item's `active:scale` press has moved. This mount runs after the
          // render, so undo the item's vertical scale (the `scale` property
          // and `transform`) to get the same, unpressed box.
          const style = getComputedStyle(target)
          const scaleProperty = style.scale === "none" ? 1 : Number(style.scale.split(" ").at(-1)) || 1
          const scale = scaleProperty * (style.transform === "none" ? 1 : new DOMMatrix(style.transform).d || 1)
          const height = rect.height / scale
          const top = rect.top - (height - rect.height) / 2
          // Whole hundredths: float noise such as 31.499999999999996px lays out as 31.484px.
          const round = (value: number) => Math.round(value * 100) / 100
          Queue.offerUnsafe(queue, SidebarNavMessage.Measured({ top: round(top - container.top), height: round(height) }))
        }
        measure(args.index)
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => measure(next.index))))
      })
    )
)

/** The badge's `bui-pop-in` keyframes, which the original ships in an inline `<style>`. */
const InstallKeyframes = Mount.make("SidebarNavKeyframes", { args: {} }, (_node: unknown) =>
  Effect.sync(() => {
    if (document.getElementById("bui-pop-in-keyframes") === null) {
      const style = document.createElement("style")
      style.id = "bui-pop-in-keyframes"
      style.textContent =
        "@keyframes bui-pop-in { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }"
      document.head.appendChild(style)
    }
  }).pipe(Effect.andThen(Effect.never))
)

const SidebarNavState = Html.component({
  name: "SidebarNav",
  props: Schema.Struct({
    workspace: Schema.String,
    detail: Schema.String,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    active: Schema.String,
    hovered: Schema.NullOr(Schema.String),
    box: Schema.NullOr(Schema.Struct({ top: Schema.Number, height: Schema.Number })),
    query: Schema.String,
    badge: Schema.Number
  }),
  message: SidebarNavMessage
}).make({
  init: () => ({ active: "tasks", hovered: null, box: null, query: "", badge: 4 }),
  update: {
    Hovered: ($, { key }) => $.run(HoverTask.make({ key })),
    HoverApplied: ($, { key }) => $.evolve({ hovered: key }),
    Focused: ($, { key }) => $.evolve({ hovered: key }),
    Chose: ($, { key }) => $.evolve({ active: key }),
    Typed: ($, { query }) => $.evolve({ query }),
    AddedTask: ($) => $.evolve({ badge: $.model.badge + 1, active: "tasks" }),
    Measured: ($, { top, height }) =>
      $.model.box !== null && $.model.box.top === top && $.model.box.height === height
        ? $.model
        : $.evolve({ box: { top, height } })
  },
  view: (h, model) => {
    const { workspace, detail, className } = h.props
    const { active, hovered, box, query, badge } = model
    const targetKey = hovered ?? active
    const svg = (size: string, strokeWidth: string, extra: Record<string, string>) =>
      h.svg.attrs({
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": strokeWidth,
        "stroke-linecap": "round",
        ...extra,
        "aria-hidden": "true"
      } as any)
    const itemIcon = (kind: string) => {
      const shapes: Record<string, any> = {
        activity: h.path.attrs({ d: "M22 12h-4l-3 9L9 3l-3 9H2" }),
        tasks: h.g.children(
          h.path.attrs({ d: "M9 11l3 3L22 4" }),
          h.path.attrs({ d: "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" })
        ),
        spaces: h.g.children(
          h.path.attrs({ d: "M12 2L2 7l10 5 10-5-10-5z" }),
          h.path.attrs({ d: "M2 17l10 5 10-5M2 12l10 5 10-5" })
        ),
        dashboard: h.g.children(
          h.rect.attrs({ x: "3", y: "3", width: "7", height: "7", rx: "1.5" }),
          h.rect.attrs({ x: "14", y: "3", width: "7", height: "7", rx: "1.5" }),
          h.rect.attrs({ x: "3", y: "14", width: "7", height: "7", rx: "1.5" }),
          h.rect.attrs({ x: "14", y: "14", width: "7", height: "7", rx: "1.5" })
        ),
        analytics: h.g.children(h.path.attrs({ d: "M4 20V10M10 20V4M16 20v-7M22 20H2" }))
      }
      return svg("13", "1.8", { "stroke-linejoin": "round" }).children(shapes[kind])
    }
    return h.div
      .attr("class", cn("w-60 rounded-xl border border-border bg-card p-2 shadow-md", className))
      .onMount(InstallKeyframes({}))
      .children(
        // workspace row
        h.button
          .attr("type", "button")
          .attr(
            "class",
            "mb-2 flex w-full items-center gap-2.5 rounded-md p-1.5 text-left transition-[background-color,transform] duration-fast hover:bg-accent active:scale-[0.96]"
          )
          .children(
            h.span
              .attr(
                "class",
                "flex size-8 shrink-0 items-center justify-center rounded-[0.5rem] bg-primary text-[0.8125rem] font-semibold text-primary-foreground"
              )
              .children(workspace.charAt(0)),
            h.span.attr("class", "min-w-0 flex-1").children(
              h.span
                .attr("class", "block truncate text-[0.8125rem] font-medium leading-tight text-foreground")
                .children(workspace),
              h.span.attr("class", "block truncate text-[0.6875rem] leading-tight text-muted-foreground").children(detail)
            ),
            svg("12", "2", { "stroke-linejoin": "round", class: "text-muted-foreground" }).children(
              h.path.attrs({ d: "M7 15l5 5 5-5M7 9l5-5 5 5" })
            )
          ),
        // quick search
        h.label
          .attr(
            "class",
            "mb-1 flex h-8 items-center gap-2 rounded-md border border-border bg-muted px-2.5 focus-within:ring-2 focus-within:ring-ring"
          )
          .children(
            svg("12", "2", { class: "text-muted-foreground" }).children(
              h.circle.attrs({ cx: "11", cy: "11", r: "7" }),
              h.path.attrs({ d: "M21 21l-4.3-4.3" })
            ),
            h.input
              .value(query)
              .on("input", ({ value }) => SidebarNavMessage.Typed({ query: value }))
              .attr("placeholder", "Quick search")
              .attr(
                "class",
                "min-w-0 flex-1 bg-transparent text-[0.7813rem] text-foreground outline-none placeholder:text-muted-foreground"
              ),
            h.kbd
              .attr(
                "class",
                "flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] border border-border bg-card text-[0.625rem] text-muted-foreground"
              )
              .children("/")
          ),
        // accent action
        h.button
          .attr("type", "button")
          .on("click", SidebarNavMessage.AddedTask())
          .attr(
            "class",
            "mb-2 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[0.8125rem] font-medium text-primary transition-[background-color,transform] duration-fast hover:bg-primary/10 active:scale-[0.96]"
          )
          .children(
            h.span.attr("class", "min-w-0 flex-1 truncate text-left").children("New task"),
            h.span
              .attr(
                "class",
                "flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
              )
              .children(svg("9", "3", {}).children(h.path.attrs({ d: "M12 5v14M5 12h14" })))
          ),
        // items
        h.div
          .attr("class", "relative flex flex-col gap-2")
          .on("pointerleave", SidebarNavMessage.Hovered({ key: null }))
          .onMount(Measure({ index: Math.max(0, ITEMS.findIndex((item) => item.key === targetKey)) }))
          .children(
            h.span
              .attr("aria-hidden", "true")
              .attr("class", "pointer-events-none absolute inset-x-0 rounded-[0.4375rem] bg-accent")
              .style({
                top: `${box?.top ?? 0}px`,
                height: `${box?.height ?? 0}px`,
                opacity: box ? "1" : "0",
                transition:
                  "top 220ms cubic-bezier(0.23,1,0.32,1), height 220ms cubic-bezier(0.23,1,0.32,1), opacity 150ms ease"
              }),
            SECTIONS.map((section) =>
              h.div.key(section).children(
                h.div
                  .attr(
                    "class",
                    "px-2 pb-1 pt-1 text-[0.6563rem] font-medium uppercase tracking-[0.08em] text-muted-foreground"
                  )
                  .children(section),
                h.div.attr("class", "flex flex-col gap-px").children(
                  ITEMS.filter((item) => item.section === section).map((item) => {
                    const isActive = item.key === active
                    return h.button
                      .key(item.key)
                      .attr("type", "button")
                      .on("pointerenter", SidebarNavMessage.Hovered({ key: item.key }))
                      .on("focus", SidebarNavMessage.Focused({ key: item.key }))
                      .on("blur", SidebarNavMessage.Focused({ key: null }))
                      .on("click", SidebarNavMessage.Chose({ key: item.key }))
                      .attr("aria-current", isActive ? "page" : undefined)
                      .attr(
                        "class",
                        "group relative z-10 flex w-full items-center gap-2 rounded-[0.4375rem] px-2 py-1.5 text-left transition-[color,transform] duration-fast active:scale-[0.96]"
                      )
                      .children(
                        h.span.attr("class", isActive ? "text-foreground" : "text-muted-foreground").children(itemIcon(item.key)),
                        h.span
                          .attr(
                            "class",
                            cn(
                              "min-w-0 flex-1 truncate text-[0.8125rem] transition-colors duration-fast",
                              isActive ? "font-medium text-foreground" : "text-foreground/70"
                            )
                          )
                          .children(item.label),
                        item.count
                          ? h.span
                            .key(`badge-${badge}`)
                            .attr(
                              "class",
                              cn(
                                "flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 text-[0.6563rem] font-semibold tabular-nums",
                                isActive ? "border border-border bg-card text-foreground/70" : "bg-primary/10 text-primary"
                              )
                            )
                            .style({ animation: "bui-pop-in 250ms cubic-bezier(0.23,1,0.32,1) both" })
                            .children(String(badge))
                          : null,
                        item.plus
                          ? h.span
                            .attr(
                              "class",
                              "flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] text-muted-foreground opacity-0 transition-[background-color,color,opacity] duration-fast group-hover:opacity-100 hover:bg-border/70 hover:text-foreground"
                            )
                            .style(isActive ? { opacity: "1" } : {})
                            .children(
                              svg("10", "2.5", {}).children(h.path.attrs({ d: "M12 5v14M5 12h14" }))
                            )
                          : null
                      )
                  })
                )
              )
            )
          )
      )
  }
})

export interface SidebarNavOptions {
  /** Tells two navs in one view apart. */
  readonly key?: string | undefined
  readonly workspace?: string | undefined
  readonly detail?: string | undefined
  readonly className?: string | undefined
}

const SidebarNav = <M>(h: Html.H<M>, options: SidebarNavOptions = {}) =>
  SidebarNavState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      workspace: options.workspace ?? "Creamery Ops",
      detail: options.detail ?? "Production Workspace",
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

// -----------------------------------------------------------------------------
// Standalone parts kept for the showcase bundle contract.
// -----------------------------------------------------------------------------

export interface SidebarNavSectionOptions {
  readonly label: string
  readonly className?: string | undefined
}

/** A section: its label, then the caller's items. */
const SidebarNavSection = <M>(h: Html.H<M>, options: SidebarNavSectionOptions) =>
  h.div.attr("class", cn("flex flex-col gap-0.5", options.className)).children(
    h.span
      .attr("class", "px-1.5 pb-1 text-[0.6563rem] font-medium uppercase tracking-[0.08em] text-muted-foreground")
      .children(options.label)
  )

export interface SidebarNavItemOptions {
  readonly label: string
  readonly count?: number | undefined
  readonly active?: boolean | undefined
  readonly className?: string | undefined
}

const SidebarNavItem = <M>(h: Html.H<M>, options: SidebarNavItemOptions) => {
  const { label, count, active = false, className } = options
  return h.button
    .attr("type", "button")
    .attr("aria-current", active ? "page" : undefined)
    .attr(
      "class",
      cn(
        "flex items-center justify-between gap-2 rounded-[0.4375rem] px-2 py-1.5 text-left text-[0.8125rem] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-accent font-medium text-foreground" : "text-foreground/70 hover:bg-accent/60 hover:text-foreground",
        className
      )
    )
    .children(
      h.span.attr("class", "min-w-0 truncate").children(label),
      count !== undefined
        ? h.span
          .attr(
            "class",
            "flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-primary/10 px-1 text-[0.6563rem] font-semibold text-primary tabular-nums"
          )
          .children(String(count))
        : null
    )
}

export { SidebarNav, SidebarNavItem, SidebarNavSection }

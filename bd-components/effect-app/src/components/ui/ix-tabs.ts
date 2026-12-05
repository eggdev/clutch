import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, firstStyle, reducedMotion } from "@/lib/motion"

const INDICATOR = { type: "spring", stiffness: 620, damping: 42, mass: 0.35 } as const
const PANEL = { type: "spring", stiffness: 460, damping: 38, mass: 0.8 } as const

export interface TabItem {
  readonly value: string
  readonly label: string
  readonly disabled?: boolean | undefined
}

export type TabsActivation = "automatic" | "manual"

const Item = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean)
})

const TabsMessage = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number },
  PressedKey: { index: Schema.Number, key: Schema.String },
  Measured: { x: Schema.Number, width: Schema.Number }
})

export const IxTabsEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String }
})

/**
 * The plateau: the selected tab's `offsetLeft` and `offsetWidth`, read after
 * every render that changes the selection and whenever the row resizes.
 */
const MeasurePlateau = Mount.makeStream(
  "IxTabsMeasure",
  { args: { selected: Schema.Number } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof TabsMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        let selected = args.selected
        let last: { x: number; width: number } | undefined
        const read = () => {
          // The indicator is the row's first child, then one button per tab.
          const tab = node.children[selected + 1]
          if (!(tab instanceof HTMLElement)) return
          const next = { x: tab.offsetLeft, width: tab.offsetWidth }
          if (last !== undefined && last.x === next.x && last.width === next.width) return
          last = next
          Queue.offerUnsafe(queue, TabsMessage.Measured(next))
        }
        read()
        const observer = new ResizeObserver(read)
        observer.observe(node)
        yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()))
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            selected = next.selected
            read()

          })
        ).pipe(Effect.forkScoped)
      })
    )
)

const TabsState = Html.component({
  name: "IxTabs",
  props: Schema.Struct({
    items: Schema.Array(Item),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    activation: Schema.Literals(["automatic", "manual"])
  }),
  model: Schema.Struct({
    internal: Schema.String,
    direction: Schema.Number,
    x: Schema.Number,
    width: Schema.Number,
    ready: Schema.Boolean
  }),
  message: TabsMessage,
  events: IxTabsEvents
}).make({
  init: ($) => ({
    internal: $.props.defaultValue ?? $.props.items.find((i) => !i.disabled)?.value ?? $.props.items[0]?.value ?? "",
    direction: 1,
    x: 0,
    width: 0,
    ready: false
  }),
  update: {
    Selected: ($, { index }) => {
      const item = $.props.items[index]
      if (item === undefined || item.disabled === true) return $.model
      return select($, $, item.value)
    },
    PressedKey: ($, { index, key }) => {
      const items = $.props.items
      const n = items.length
      if (key === "Enter" || key === " ") {
        const item = items[index]
        if (item === undefined || item.disabled === true) return $.model
        return select($, $, item.value)
      }
      const nextEnabled = (from: number, dir: number) => {
        let i = from < 0 ? 0 : from
        for (let k = 0; k < n; k += 1) {
          i = (i + dir + n) % n
          if (!items[i]?.disabled) return i
        }
        return from
      }
      const endStop = (dir: number) => {
        if (dir > 0) {
          for (let i = 0; i < n; i += 1) if (!items[i]?.disabled) return i
        } else {
          for (let i = n - 1; i >= 0; i -= 1) if (!items[i]?.disabled) return i
        }
        return 0
      }
      let to: number
      if (key === "ArrowRight" || key === "ArrowLeft") to = nextEnabled(index, key === "ArrowRight" ? 1 : -1)
      else if (key === "Home" || key === "End") to = endStop(key === "Home" ? 1 : -1)
      else return $.model
      // The original asks a ref map for the button to focus, but the `ref` it
      // passes later replaces the one that fills the map, so focus stays put.
      const item = items[to]
      return $.props.activation === "automatic" && item !== undefined ? select($, $, item.value) : $.model
    },
    Measured: ($, { x, width }) =>
      $.model.ready && $.model.x === x && $.model.width === width ? $.model : $.evolve({ x, width, ready: true })
  },
  parts: (p, model) => {
    const value = p.props.value ?? model.internal
    const selectedIndex = p.props.items.findIndex((item) => item.value === value)
    return {
      value,
      selectedIndex,
      direction: model.direction,
      x: model.x,
      width: model.width,
      ready: model.ready,
      row: p.part((b: any) =>
        b.onMount(MeasurePlateau({ selected: selectedIndex }))
      ),
      tab: p.part("button", (b: any, index: number) =>
        b
          .on("click", TabsMessage.Selected({ index }))
          .on(
            "keydown",
            ({ key }: { key: string }) =>
              key === "ArrowRight" || key === "ArrowLeft" || key === "Home" || key === "End" || key === "Enter" || key === " "
                ? TabsMessage.PressedKey({ index, key })
                : undefined,
            { preventDefault: true }
          ))
    }
  }
})

/** `select`: the direction of the move, the uncontrolled value, and the change. */
const select = ($: any, draft: any, next: string) => {
  const items: ReadonlyArray<TabItem> = $.props.items
  const current: string = $.props.value ?? $.model.internal
  if (next === current) return draft
  const from = items.findIndex((i) => i.value === current)
  const to = items.findIndex((i) => i.value === next)
  const moved = draft.evolve({ direction: to < from ? -1 : 1 })
  const after = $.props.value === undefined ? moved.evolve({ internal: next }) : moved
  return after.emit(IxTabsEvents.ValueChanged({ value: next }))
}

export interface TabsOptions<M, C> {
  /** Tells two tab strips in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<TabItem>
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onValueChange?: ((value: string) => M | undefined) | undefined
  readonly activation?: TabsActivation | undefined
  /** The panel for the selected value. */
  readonly renderPanel?: ((value: string) => C) | undefined
  readonly label?: string | undefined
  readonly panelClassName?: string | undefined
  readonly className?: string | undefined
}

/** A keyboard-navigable tab strip whose selected plateau slides between triggers. */
export const Tabs = <M, C>(h: Html.H<M>, options: TabsOptions<M, C>) => {
  const uid = h.id("ix-tabs", options.key)
  const reduced = reducedMotion()
  const label = options.label ?? "Tabs"
  const className = options.className ?? ""
  const panelClassName = options.panelClassName ?? ""
  return TabsState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      items: options.items.map((i) => ({
        value: i.value,
        label: i.label,
        ...(i.disabled === undefined ? {} : { disabled: i.disabled })
      })),
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      activation: options.activation ?? "automatic"
    },
    onEmit: { ValueChanged: ({ value }: { value: string }) => options.onValueChange?.(value) },
    view: (parts: any) => {
      const { value, direction, x, width, ready } = parts
      const indicator = {
        layout: `${x}:${width}`,
        layoutTransition: reduced ? { duration: 0 } : INDICATOR,
        transition: reduced ? { duration: 0 } : INDICATOR
      }
      const panelMotion = {
        initial: reduced ? (false as const) : { opacity: 0, x: direction * 12 },
        animate: { opacity: 1, x: 0 },
        transition: reduced ? { duration: 0 } : PANEL
      }
      return h.div
        .attr(
          "class",
          `w-full overflow-hidden rounded-lg border border-border bg-card shadow-sm ${className}`
        )
        .children(
          parts.row(
            h.div
              .attr("role", "tablist")
              .attr("aria-orientation", "horizontal")
              .attr("aria-label", label)
              .attr("class", "relative flex w-full gap-1 border-b border-border bg-muted px-1 pt-1")
          ).children(
            h.span
              .key("indicator")
              .attr("aria-hidden", "true")
              .attr("class", "absolute bottom-[-0.0625rem] top-1 bg-card")
              .style({
                borderTopLeftRadius: "calc(var(--radius) - 2px)",
                borderTopRightRadius: "calc(var(--radius) - 2px)",
                borderBottomLeftRadius: "0",
                borderBottomRightRadius: "0",
                left: `${x}px`,
                width: `${width}px`,
                opacity: ready ? "1" : "0"
              })
              .onMount(motion(indicator))
              .children(
                h.span
                  .attr("aria-hidden", "true")
                  .attr("class", "absolute inset-0 border border-b-0 border-border")
                  .style({
                    borderTopLeftRadius: "calc(var(--radius) - 2px)",
                    borderTopRightRadius: "calc(var(--radius) - 2px)"
                  })
              ),
            options.items.map((item, index) => {
              const selected = item.value === value
              return parts.tab(
                h.button
                  .key(item.value)
                  .attr("id", `${uid}-tab-${item.value}`)
                  .attr("role", "tab")
                  .attr("type", "button")
                  .attr("aria-selected", `${selected}`)
                  .attr("aria-controls", `${uid}-panel-${item.value}`)
                  .attr("aria-disabled", item.disabled ? "true" : undefined)
                  .attr("tabindex", selected ? "0" : "-1")
                  .attr(
                    "class",
                    `relative flex h-8 shrink-0 items-center justify-center rounded-t-md px-3.5 text-[0.7813rem] outline-none transition-colors duration-fast after:pointer-events-none after:absolute after:inset-0 after:rounded-t-md after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring ${
                      item.disabled
                        ? "cursor-default text-muted-foreground/70"
                        : selected
                        ? "text-foreground"
                        : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    }`
                  ),
                index
              ).children(
                h.span
                  .attr("class", "relative grid place-items-center leading-[1.4]")
                  .children(
                    h.span
                      .attr("aria-hidden", "true")
                      .attr("class", "invisible col-start-1 row-start-1 font-medium")
                      .children(item.label),
                    h.span
                      .attr("class", `col-start-1 row-start-1 ${selected ? "font-medium" : ""}`)
                      .children(item.label)
                  )
              )
            })
          ),
          options.renderPanel === undefined
            ? null
            : h.div
              .key(`panel-${value}`)
              .attr("id", `${uid}-panel-${value}`)
              .attr("role", "tabpanel")
              .attr("aria-labelledby", `${uid}-tab-${value}`)
              .attr("tabindex", "0")
              .attr(
                "class",
                `rounded-lg text-[0.8438rem] leading-relaxed text-card-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${panelClassName}`
              )
              .style(firstStyle(panelMotion))
              .onMount(motion(panelMotion))
              .children(options.renderPanel(value) as any)
        )
    }
  } as any)
}

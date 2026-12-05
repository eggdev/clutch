import { animate, type AnimationPlaybackControls } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { freeze } from "./_motion-overlay"

const EASE = [0.23, 1, 0.32, 1] as const
const EXIT_EASE = [0.4, 0, 1, 1] as const

const DISCLOSE = { type: "spring", stiffness: 480, damping: 40, mass: 0.6 } as const
const CHEVRON = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const

const AccordionMessage = UiSchema.TaggedEnum({
  Toggled: { id: Schema.String },
  PressedKey: { id: Schema.String, key: Schema.String }
})

export const AccordionEvents = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Array(Schema.String) }
})

/**
 * `useAutoHeight` and the height motion of one row: the panel's measured
 * height (re-read when it resizes), and the wrapper springing to it, or to 0.
 */
const Disclose = Mount.make(
  "IxAccordionDisclose",
  { args: { open: Schema.Boolean, reduced: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const panel = node.firstElementChild
      if (!(panel instanceof HTMLElement)) return Component.noop
      let open = args.open
      let reduced = args.reduced
      let height = panel.getBoundingClientRect().height
      let controls: AnimationPlaybackControls | undefined
      const run = () => {
        controls?.stop()
        controls = animate(
          node,
          { height: open ? height : 0 },
          (reduced ? { duration: 0 } : DISCLOSE) as never
        )
      }
      // `ready`: the wrapper's height is now motion's, at the row's own height.
      node.style.height = `${open ? height : 0}px`
      const observer = new ResizeObserver(() => {
        const next = panel.getBoundingClientRect().height
        if (Math.abs(height - next) < 0.5) return
        height = next
        run()
      })
      observer.observe(panel)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          observer.disconnect()
          controls?.stop()
        })
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          reduced = next.reduced
          if (next.open !== open) {
            open = next.open
            run()
          }
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const AccordionState = Html.component({
  name: "IxAccordion",
  props: Schema.Struct({
    ids: Schema.Array(Schema.String),
    type: Schema.Literals(["single", "multiple"]),
    defaultOpen: Schema.Array(Schema.String),
    open: Schema.optional(Schema.Array(Schema.String)),
    collapsible: Schema.Boolean
  }),
  model: Schema.Struct({
    internal: Schema.Array(Schema.String),
    focusSeq: Schema.Number,
    focusIndex: Schema.Number
  }),
  message: AccordionMessage,
  events: AccordionEvents
}).make({
  init: ($) => ({
    internal: $.props.type === "single" ? $.props.defaultOpen.slice(0, 1) : $.props.defaultOpen.slice(),
    focusSeq: 0,
    focusIndex: 0
  }),
  update: {
    Toggled: ($, { id }) => {
      const open: ReadonlyArray<string> = $.props.open ?? $.model.internal
      const active = open.includes(id)
      if (active && !$.props.collapsible && $.props.type === "single") return $.model
      const next = $.props.type === "single"
        ? (active ? [] : [id])
        : active
        ? open.filter((x) => x !== id)
        : [...open, id]
      return $.evolve({ internal: next }).emit(AccordionEvents.OpenChanged({ open: next }))
    },
    PressedKey: ($, { id, key }) => {
      const order = $.props.ids
      if (order.length === 0) return $.model
      const at = order.indexOf(id)
      if (at < 0) return $.model
      let next: number
      if (key === "ArrowDown") next = (at + 1 + order.length) % order.length
      else if (key === "ArrowUp") next = (at - 1 + order.length) % order.length
      else if (key === "Home") next = 0
      else if (key === "End") next = order.length - 1
      else return $.model
      return $.evolve({ focusSeq: (n) => n + 1, focusIndex: next })
    }
  },
  parts: (p, model) => {
    const open: ReadonlyArray<string> = p.props.open ?? model.internal
    return {
      open,
      isOpen: (id: string) => open.includes(id),
      root: p.part((b: any) => b.onMount(RowFocus({ seq: model.focusSeq, index: model.focusIndex }))),
      header: p.part("button", (b: any, id: string) =>
        b
          .on("click", AccordionMessage.Toggled({ id }))
          .on(
            "keydown",
            ({ key }: { key: string }) =>
              key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End"
                ? AccordionMessage.PressedKey({ id, key })
                : undefined,
            { preventDefault: true }
          ))
    }
  }
})

/** Focuses the header button of the `index`th row. */
const RowFocus = Mount.make(
  "IxAccordionRowFocus",
  { args: { seq: Schema.Number, index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let seq = args.seq
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) return
          seq = next.seq
          const button = node.children[next.index]?.firstElementChild?.firstElementChild
          if (button instanceof HTMLElement) button.focus()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export interface AccordionItem<C = any> {
  readonly id: string
  readonly title: C
  readonly content: C
  readonly meta?: C | undefined
}

export interface AccordionOptions<M, C> {
  /** Tells two accordions in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<AccordionItem<C>>
  readonly type?: "single" | "multiple" | undefined
  readonly defaultOpen?: ReadonlyArray<string> | undefined
  readonly open?: ReadonlyArray<string> | undefined
  readonly onOpenChange?: ((open: ReadonlyArray<string>) => M | undefined) | undefined
  readonly collapsible?: boolean | undefined
  readonly maxPanelHeight?: number | undefined
  readonly headingLevel?: number | undefined
  readonly className?: string | undefined
}

/** A stack of disclosure rows with a springing panel height. */
export const Accordion = <M, C>(h: Html.H<M>, options: AccordionOptions<M, C>) => {
  const uid = h.id("ix-accordion", options.key)
  const reduced = reducedMotion()
  const type = options.type ?? "single"
  const maxPanelHeight = options.maxPanelHeight ?? 220
  const headingLevel = options.headingLevel ?? 3
  const className = options.className ?? ""
  return AccordionState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ids: options.items.map((item) => item.id),
      type,
      defaultOpen: options.defaultOpen ?? [],
      ...(options.open === undefined ? {} : { open: options.open }),
      collapsible: options.collapsible ?? true
    },
    onEmit: { OpenChanged: ({ open }: { open: ReadonlyArray<string> }) => options.onOpenChange?.(open) },
    view: (parts: any) =>
      parts.root(
        h.div.attr(
          "class",
          `divide-y divide-border overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm ${className}`
        )
      ).children(
        options.items.map((item) => {
          const open: boolean = parts.isOpen(item.id)
          const chevron = { initial: false as const, animate: { rotate: open ? 180 : 0 }, transition: reduced ? { duration: 0 } : CHEVRON }
          const fade = {
            initial: false as const,
            animate: { opacity: open ? 1 : 0 },
            transition: reduced
              ? { duration: 0 }
              : open
              ? { duration: 0.18, ease: EASE }
              : { duration: 0.14, ease: EXIT_EASE }
          }
          return h.div.key(item.id).children(
            h.div
              .attr("role", "heading")
              .attr("aria-level", `${headingLevel}`)
              .children(
                parts.header(
                  h.button
                    .attr("id", `${uid}-header-${item.id}`)
                    .attr("type", "button")
                    .attr("aria-expanded", `${open}`)
                    .attr("aria-controls", `${uid}-panel-${item.id}`)
                    .attr(
                      "class",
                      "flex w-full items-center gap-3 px-3.5 py-3 text-left outline-none transition-colors duration-fast hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    ),
                  item.id
                ).children(
                  h.span
                    .attr(
                      "class",
                      `min-w-0 flex-1 truncate text-[0.8125rem] font-medium transition-colors duration-fast ${
                        open ? "text-foreground" : "text-foreground/80"
                      }`
                    )
                    .children(item.title as any),
                  item.meta
                    ? h.span
                      .attr("class", "shrink-0 text-[0.7188rem] tabular-nums text-muted-foreground/70")
                      .children(item.meta as any)
                    : null,
                  (h.svg as any)
                    .attrs({
                      width: "13",
                      height: "13",
                      viewBox: "0 0 256 256",
                      fill: "none",
                      "aria-hidden": "true",
                      class: "shrink-0 text-muted-foreground"
                    })
                    .style(freeze(uid, `chevron:${item.id}`, () => firstStyle(chevron)))
                    .onMount(motion(chevron))
                    .children(
                      h.path.attrs({
                        d: "M208 96l-80 80-80-80",
                        stroke: "currentColor",
                        "stroke-width": "16",
                        "stroke-linecap": "round",
                        "stroke-linejoin": "round"
                      } as any)
                    )
                )
              ),
            h.div
              .style({
                overflow: "hidden",
                ...freeze(uid, `wrap:${item.id}`, () => ({ height: open ? "auto" : "0" }))
              })
              .onMount(Disclose({ open, reduced }))
              .children(
                h.div
                  .attr("id", `${uid}-panel-${item.id}`)
                  .attr("role", "region")
                  .attr("aria-labelledby", `${uid}-header-${item.id}`)
                  .attr("aria-hidden", open ? undefined : "true")
                  .attr("inert", open ? undefined : "")
                  .attr("class", "border-t border-border bg-muted")
                  .style({
                    maxHeight: `${maxPanelHeight}px`,
                    overflowY: "auto",
                    overscrollBehavior: "contain",
                    scrollbarGutter: "stable"
                  })
                  .children(
                    h.div
                      .attr("class", "px-3.5 pb-3.5 pt-3 text-[0.7813rem] leading-relaxed text-muted-foreground")
                      .style(freeze(uid, `fade:${item.id}`, () => firstStyle(fade)))
                      .onMount(motion(fade))
                      .children(item.content as any)
                  )
              )
          )
        })
      )
  } as any)
}

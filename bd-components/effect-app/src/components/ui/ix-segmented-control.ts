import { animate, motionValue, type AnimationPlaybackControls } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { reducedMotion } from "@/lib/motion"
import { reactTaskCommand } from "@/lib/react-task"
import { FocusChild } from "./_motion-overlay"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const

const SEG =
  "px-3 py-[0.4375rem] text-center text-[0.8125rem] font-medium leading-[1.125rem] tracking-[-0.01em] whitespace-nowrap"

export interface SegmentedOption {
  readonly value: string
  readonly label: string
  readonly disabled?: boolean | undefined
}

const Option = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean)
})

const SegmentedMessage = UiSchema.TaggedEnum({
  Clicked: { index: Schema.Number },
  PressedKey: { index: Schema.Number, key: Schema.String },
  /** The pointer entered or left a segment: applied a task later (`HoverApplied`), as React renders it. */
  Entered: { index: Schema.Number },
  Left: {},
  HoverApplied: { index: Schema.Number }
})

const HoverTask = reactTaskCommand("IxSegmentHoverTask", { index: Schema.Number }, ({ index }) =>
  SegmentedMessage.HoverApplied({ index }))

export const SegmentedEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String }
})

/**
 * The thumb: `useMotionValue(index)` with `animate(pos, index, CELL)` on every
 * change, and `x` of the thumb and of the mask under it derived from it.
 */
const SegmentThumb = Mount.make(
  "IxSegmentThumb",
  { args: { index: Schema.Number, reduced: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const mask = node.firstElementChild instanceof HTMLElement ? node.firstElementChild : null
      const pos = motionValue(args.index)
      let controls: AnimationPlaybackControls | undefined
      const stop = pos.on("change", (v: number) => {
        node.style.transform = `translateX(${v * 100}%)`
        if (mask !== null) mask.style.transform = `translateX(${v * -100}%)`
      })
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          stop()
          controls?.stop()
        })
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          controls?.stop()
          if (next.reduced) pos.set(next.index)
          else controls = animate(pos, next.index, CELL as never)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const SegmentedState = Html.component({
  name: "IxSegmentedControl",
  props: Schema.Struct({
    options: Schema.Array(Option),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    internal: Schema.String,
    hovered: Schema.Number,
    focusSeq: Schema.Number,
    focusIndex: Schema.Number
  }),
  message: SegmentedMessage,
  events: SegmentedEvents
}).make({
  init: ($) => ({
    internal: $.props.defaultValue ?? $.props.options[0]?.value ?? "",
    hovered: -1,
    focusSeq: 0,
    focusIndex: 0
  }),
  update: {
    Clicked: ($, { index }) => {
      const option = $.props.options[index]
      if (option === undefined || option.disabled === true) return $.model
      return select($, option.value)
    },
    PressedKey: ($, { index, key }) => {
      const count = Math.max(1, $.props.options.length)
      const seek = (from: number, dir: number) => {
        let i = from
        for (let k = 0; k < count; k++) {
          i = (i + dir + count) % count
          if (!$.props.options[i]?.disabled) return i
        }
        return from
      }
      let target: number
      if (key === "ArrowRight" || key === "ArrowDown") target = seek(index, 1)
      else if (key === "ArrowLeft" || key === "ArrowUp") target = seek(index, -1)
      else if (key === "Home") target = seek(count - 1, 1)
      else if (key === "End") target = seek(0, -1)
      else return $.model
      const option = $.props.options[target]
      if (option === undefined || option.disabled === true) return $.model
      const focused = $.evolve({ focusSeq: (n) => n + 1, focusIndex: target })
      return selectFrom(focused, $.props, $.model.internal, option.value)
    },
    Entered: ($, { index }) => {
      const option = $.props.options[index]
      if (option === undefined || option.disabled === true) return $.model
      return $.run(HoverTask.make({ index }))
    },
    Left: ($) => $.run(HoverTask.make({ index: -1 })),
    HoverApplied: ($, { index }) => $.evolve({ hovered: index })
  },
  parts: (p, model) => {
    const current = p.props.value ?? model.internal
    const found = p.props.options.findIndex((o) => o.value === current)
    const index = found < 0 ? 0 : found
    return {
      index,
      hovered: model.hovered,
      focusSeq: model.focusSeq,
      focusIndex: model.focusIndex,
      thumb: p.part((b: any) => b.onMount(SegmentThumb({ index, reduced: reducedMotion() }))),
      overlay: p.part((b: any) =>
        b.on("pointerleave", SegmentedMessage.Left()).onMount(
          FocusChild({ seq: model.focusSeq, index: model.focusIndex })
        )),
      button: p.part("button", (b: any, i: number) =>
        b
          .on("click", SegmentedMessage.Clicked({ index: i }))
          .on("pointerenter", SegmentedMessage.Entered({ index: i }))
          .on(
            "keydown",
            ({ key }: { key: string }) =>
              key === "ArrowRight" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowUp" ||
                key === "Home" || key === "End"
                ? SegmentedMessage.PressedKey({ index: i, key })
                : undefined,
            { preventDefault: true }
          ))
    }
  }
})

/** `select`: uncontrolled state follows, and the change is reported once it differs. */
const select = ($: any, next: string) => selectFrom($, $.props, $.model.internal, next)

const selectFrom = (draft: any, props: { readonly value?: string | undefined }, internal: string, next: string) => {
  const controlled = props.value !== undefined
  const current = controlled ? (props.value as string) : internal
  const after = controlled ? draft : draft.evolve({ internal: next })
  return next !== current ? after.emit(SegmentedEvents.ValueChanged({ value: next })) : after
}

export interface SegmentedControlOptions<M> {
  /** Tells two controls in one view apart. */
  readonly key?: string | undefined
  readonly options: ReadonlyArray<SegmentedOption>
  readonly label: string
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onValueChange?: ((value: string) => M | undefined) | undefined
  readonly className?: string | undefined
}

/**
 * A segmented control whose thumb springs between cells, with a second copy
 * of the labels clipped to the thumb.
 */
export const SegmentedControl = <M>(h: Html.H<M>, options: SegmentedControlOptions<M>) => {
  const count = Math.max(1, options.options.length)
  const template = `repeat(${count}, minmax(0, 1fr))`
  const className = options.className ?? ""
  return SegmentedState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      options: options.options.map((o) => ({
        value: o.value,
        label: o.label,
        ...(o.disabled === undefined ? {} : { disabled: o.disabled })
      })),
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue })
    },
    onEmit: { ValueChanged: ({ value }: { value: string }) => options.onValueChange?.(value) },
    view: (parts: any) => {
      const { index, hovered } = parts
      return h.div
        .attr("role", "radiogroup")
        .attr("aria-label", options.label)
        .attr("class", `relative inline-block select-none rounded-lg border border-border bg-muted p-[0.1875rem] ${className}`)
        .children(
          h.div
            .attr("class", "relative grid")
            .style({ gridTemplateColumns: template, touchAction: "manipulation" })
            .children(
              options.options.map((option, i) =>
                h.span
                  .key(option.value)
                  .attr("aria-hidden", "true")
                  .attr(
                    "class",
                    `${SEG} pointer-events-none ${
                      option.disabled
                        ? "text-muted-foreground/70"
                        : hovered === i && i !== index
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`
                  )
                  .children(option.label)
              ),
              parts.thumb(
                h.div
                  .attr("aria-hidden", "true")
                  .attr("class", "pointer-events-none absolute inset-y-0 left-0 overflow-hidden rounded-md bg-primary shadow-sm")
                  .style({ width: `${100 / count}%`, transform: `translateX(${index * 100}%)` })
              ).children(
                h.div
                  .attr("class", "absolute inset-0")
                  .style({ transform: `translateX(${index * -100}%)` })
                  .children(
                    h.div
                      .attr("class", "absolute inset-y-0 left-0 grid")
                      .style({ width: `${count * 100}%`, gridTemplateColumns: template })
                      .children(
                        options.options.map((option) =>
                          h.span.key(option.value).attr("class", `${SEG} text-primary-foreground`).children(option.label)
                        )
                      )
                  )
              ),
              parts.overlay(
                h.div.attr("class", "absolute inset-0 grid").style({ gridTemplateColumns: template })
              ).children(
                options.options.map((option, i) =>
                  parts.button(
                    h.button
                      .key(option.value)
                      .attr("type", "button")
                      .attr("role", "radio")
                      .attr("aria-checked", `${i === index}`)
                      .attr("aria-disabled", option.disabled ? "true" : undefined)
                      .attr("tabindex", i === index ? "0" : "-1")
                      .attr(
                        "class",
                        "cursor-default rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                      ),
                    i
                  ).children(h.span.attr("class", "sr-only").children(option.label))
                )
              )
            )
        )
    }
  } as any)
}

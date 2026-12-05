import { animate, motionValue, type AnimationPlaybackControls } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { behavior, freeze } from "./_motion-small.ts"

const CARRIAGE = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const

const GRAB = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const INSTANT = { duration: 0 } as const
const THUMB = 18

const plain = (value: number) => String(value)

function tidy(value: number) {
  return Math.round(value * 1e6) / 1e6
}

export type SliderDetent = { value: number; label?: string }

const NONE: ReadonlyArray<number | SliderDetent> = []

const Detent = Schema.Struct({ value: Schema.Number, label: Schema.optional(Schema.String) })

const SliderMessage = UiSchema.TaggedEnum({
  /** The track asks for a new value (pointer or keyboard). */
  ValueRequested: { value: Schema.Number },
  /** A pointer holds the track, or let go. */
  Held: { held: Schema.Boolean }
})

export const SliderEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.Number }
})

/**
 * `useSliderDetents`'s track: pointer capture and drag, detent pull, and the
 * keyboard (arrows step, Shift/PageUp/PageDown jump to detents, Home/End).
 * Reports the values it wants and whether the track is held.
 */
const Track = behavior(
  "IxSliderTrack",
  {
    min: Schema.Number,
    max: Schema.Number,
    step: Schema.Number,
    pull: Schema.Number,
    thumbSize: Schema.Number,
    disabled: Schema.Boolean,
    haptic: Schema.Boolean,
    value: Schema.Number,
    detents: Schema.String
  },
  ({ node, args, send: report }) => {
    const send = (message: typeof SliderMessage.Type) => report(message as never)
    let current = args
    let list = JSON.parse(args.detents) as Array<number>
    let emitted = args.value
    let held = false
    let marked = list.findIndex((d) => tidy(d) === tidy(args.value))

    const commit = (next: number) => {
      const { min, max, haptic } = current
      const settled = Math.min(max, Math.max(min, tidy(next)))
      const index = list.findIndex((d) => tidy(d) === settled)
      if (index !== marked) {
        marked = index
        if (haptic && index >= 0) navigator.vibrate?.(6)
      }
      if (settled !== emitted) {
        emitted = settled
        send(SliderMessage.ValueRequested({ value: settled }))
      }
    }

    const capture = (clientX: number): number | null => {
      const { min, max, step, pull, thumbSize } = current
      const range = max - min
      if (range <= 0) return null
      const rect = node.getBoundingClientRect()
      const travel = rect.width - thumbSize
      if (travel <= 0) return null
      const ratio = (clientX - rect.left - thumbSize / 2) / travel
      const raw = Math.min(max, Math.max(min, min + ratio * range))
      let index = -1
      let nearest = pull
      for (let i = 0; i < list.length; i += 1) {
        const distance = Math.abs(raw - list[i]!)
        if (distance <= nearest) {
          nearest = distance
          index = i
        }
      }
      if (index >= 0) return list[index]!
      return min + Math.round((raw - min) / step) * step
    }

    const release = () => {
      if (!held) return
      held = false
      send(SliderMessage.Held({ held: false }))
    }

    const toDetent = (direction: number) => {
      const sorted = [...list].sort((a, b) => a - b)
      const value = current.value
      const forward = sorted.find((d) => d > value + 1e-6)
      let backward: number | undefined
      for (let i = sorted.length - 1; i >= 0; i -= 1) {
        if (sorted[i]! < value - 1e-6) {
          backward = sorted[i]
          break
        }
      }
      const target = direction > 0 ? forward : backward
      commit(target ?? (direction > 0 ? current.max : current.min))
    }

    const onPointerDown = (e: PointerEvent) => {
      if (current.disabled) return
      if (e.pointerType === "mouse" && e.button !== 0) return
      node.setPointerCapture?.(e.pointerId)
      node.focus({ preventScroll: true })
      held = true
      send(SliderMessage.Held({ held: true }))
      const next = capture(e.clientX)
      if (next !== null) commit(next)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!held) return
      const next = capture(e.clientX)
      if (next !== null) commit(next)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (current.disabled) return
      const forward = e.key === "ArrowRight" || e.key === "ArrowUp"
      const back = e.key === "ArrowLeft" || e.key === "ArrowDown"
      if (forward || back) {
        const direction = forward ? 1 : -1
        if (e.shiftKey) toDetent(direction)
        else commit(current.value + direction * current.step)
      } else if (e.key === "PageUp") {
        toDetent(1)
      } else if (e.key === "PageDown") {
        toDetent(-1)
      } else if (e.key === "Home") {
        commit(current.min)
      } else if (e.key === "End") {
        commit(current.max)
      } else {
        return
      }
      e.preventDefault()
    }

    node.addEventListener("pointerdown", onPointerDown)
    node.addEventListener("pointermove", onPointerMove)
    node.addEventListener("pointerup", release)
    node.addEventListener("pointercancel", release)
    node.addEventListener("lostpointercapture", release)
    node.addEventListener("keydown", onKeyDown)
    window.addEventListener("blur", release)

    return Object.assign(
      () => {
        node.removeEventListener("pointerdown", onPointerDown)
        node.removeEventListener("pointermove", onPointerMove)
        node.removeEventListener("pointerup", release)
        node.removeEventListener("pointercancel", release)
        node.removeEventListener("lostpointercapture", release)
        node.removeEventListener("keydown", onKeyDown)
        window.removeEventListener("blur", release)
      },
      {
        update: (next: typeof args) => {
          current = next
          list = JSON.parse(next.detents) as Array<number>
          emitted = next.value
        }
      }
    )
  },
  { restart: "update" }
)

/**
 * `useSpring(percent * 100, CARRIAGE)` and `useMotionTemplate\`${carriage}%\``:
 * on the root, every `[data-carriage]` element inside gets `translateX` of
 * the sprung percentage. Under reduced motion the spring jumps.
 */
const Carriage = Mount.make(
  "IxSliderCarriage",
  { args: { target: Schema.Number, reduced: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const pieces = [...node.querySelectorAll<HTMLElement>("[data-carriage]")]
      const value = motionValue(args.target)
      let controls: AnimationPlaybackControls | undefined
      const stop = value.on("change", (v: number) => {
        const transform = v === 0 ? "none" : `translateX(${v}%)`
        for (const piece of pieces) piece.style.transform = transform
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
          if (next.reduced) value.jump(next.target)
          else controls = animate(value, next.target, CARRIAGE as never)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const SliderState = Html.component({
  name: "IxSliderDetents",
  props: Schema.Struct({
    value: Schema.Number,
    min: Schema.Number,
    max: Schema.Number,
    step: Schema.Number,
    detents: Schema.Array(Detent),
    pull: Schema.Number,
    disabled: Schema.Boolean,
    haptic: Schema.Boolean,
    reduced: Schema.Boolean
  }),
  model: Schema.Struct({ dragging: Schema.Boolean }),
  message: SliderMessage,
  events: SliderEvents
}).make({
  init: () => ({ dragging: false }),
  update: {
    ValueRequested: ($, { value }) => $.emit(SliderEvents.ValueChanged({ value })),
    Held: ($, { held }) => $.evolve({ dragging: held })
  },
  parts: (p, model) => {
    const props = p.props
    const range = props.max - props.min
    const percent = range > 0 ? Math.min(1, Math.max(0, (props.value - props.min) / range)) : 0
    return {
      dragging: model.dragging,
      percent,
      root: p.part((b: any) => b.onMount(Carriage({ target: percent * 100, reduced: props.reduced }))),
      track: p.part((b: any) =>
        b.onMount(
          Track({
            min: props.min,
            max: props.max,
            step: props.step,
            pull: props.pull,
            thumbSize: THUMB,
            disabled: props.disabled,
            haptic: props.haptic,
            value: props.value,
            detents: JSON.stringify(props.detents.map((d) => d.value))
          })
        )
      )
    }
  }
})

const lastLabels = new Map<string, string>()

export interface SliderDetentsOptions<M> {
  /** Tells two sliders in one view apart. */
  readonly key?: string | undefined
  readonly value: number
  readonly onValueChange: (value: number) => M | undefined
  readonly min?: number | undefined
  readonly max?: number | undefined
  readonly step?: number | undefined
  readonly detents?: ReadonlyArray<number | SliderDetent> | undefined
  readonly pull?: number | undefined
  readonly label?: string | undefined
  readonly format?: ((value: number) => string) | undefined
  readonly disabled?: boolean | undefined
  readonly haptic?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A slider whose track snaps to detents, with a sprung fill and thumb, a
 * value readout that names the detent it sits on, and tick marks.
 */
export const SliderDetents = <M>(h: Html.H<M>, options: SliderDetentsOptions<M>) => {
  const value = options.value
  const min = options.min ?? 0
  const max = options.max ?? 100
  const step = options.step ?? 1
  const format = options.format ?? plain
  const disabled = options.disabled ?? false
  const reduced = reducedMotion()
  const list: Array<SliderDetent> = (options.detents ?? NONE).map((d) => (typeof d === "number" ? { value: d } : d))
  const range = max - min
  const grab = options.pull ?? range * 0.045
  const labelId = h.id("slider-detents", options.key)
  const uid = labelId

  return SliderState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value,
      min,
      max,
      step,
      detents: list.map((d) => ({ value: d.value, ...(d.label === undefined ? {} : { label: d.label }) })),
      pull: grab,
      disabled,
      haptic: options.haptic ?? true,
      reduced
    },
    onEmit: { ValueChanged: ({ value: next }: { value: number }) => options.onValueChange(next) },
    view: (parts: any) => {
      const { dragging, percent } = parts as { dragging: boolean; percent: number }
      const activeDetent = list.findIndex((d) => tidy(d.value) === tidy(value))
      const detentLabel = list[activeDetent]?.label
      const valueText = detentLabel ? `${format(value)}, ${detentLabel}` : format(value)
      const widest = [
        format(min),
        format(max),
        ...list.map((d) => (d.label ? `${format(d.value)} · ${d.label}` : format(d.value)))
      ].reduce((a, b) => (b.length > a.length ? b : a), "")
      const suffix = list[activeDetent]?.label ?? ""
      if (suffix) lastLabels.set(uid, suffix)
      const last = lastLabels.get(uid) ?? ""
      const span = max - min

      const suffixMotion = { initial: false as const, animate: { opacity: suffix ? 1 : 0 }, transition: reduced ? INSTANT : CROSSFADE }
      const thumbMotion = {
        initial: false as const,
        animate: { scale: dragging ? 1.08 : 1 },
        transition: reduced ? INSTANT : GRAB
      }
      const initialPercent = freeze(uid, "percent", () => ({ value: String(percent * 100) })).value
      const carriageStyle = freeze(uid, "carriage", () => ({
        transform: Number(initialPercent) === 0 ? "none" : `translateX(${Number(initialPercent)}%)`
      }))

      return parts.root(
        h.div.attr("class", `w-full select-none ${options.className ?? ""}`)
      ).children(
        h.div.attr("class", "mb-2.5 flex items-baseline justify-between gap-3").children(
          h.span
            .attr("id", labelId)
            .attr("class", "text-[0.7813rem] text-muted-foreground")
            .children(options.label ?? "Value"),
          h.span.attr("class", "grid justify-items-start").children(
            h.span
              .key("widest")
              .attr("aria-hidden", "true")
              .attr("class", "invisible col-start-1 row-start-1 whitespace-pre font-mono text-[0.6875rem] tabular-nums")
              .children(widest),
            h.span
              .key("value")
              .attr("aria-hidden", "true")
              .attr("class", "col-start-1 row-start-1 whitespace-pre font-mono text-[0.6875rem] tabular-nums text-foreground")
              .children(
                format(value),
                h.span
                  .attr("class", "text-muted-foreground")
                  .style(freeze(uid, "suffix", () => firstStyle(suffixMotion)))
                  .onMount(motion(suffixMotion))
                  .children(last ? ` · ${last}` : "")
              )
          )
        ),
        parts.track(
          h.div
            .attr("role", "slider")
            .attr("tabindex", "0")
            .attr("aria-orientation", "horizontal")
            .attr("aria-valuemin", String(min))
            .attr("aria-valuemax", String(max))
            .attr("aria-valuenow", String(value))
            .attr("aria-valuetext", valueText)
            .attr("aria-disabled", disabled ? "true" : undefined)
            .attr("aria-labelledby", labelId)
            .attr(
              "class",
              `relative h-9 w-full rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
                disabled ? "pointer-events-none opacity-50" : dragging ? "cursor-grabbing" : "cursor-grab"
              }`
            )
            .style({ touchAction: "none" })
        ).children(
          h.div
            .key("rail")
            .attr("class", "pointer-events-none absolute inset-x-0 top-[0.5625rem] h-[0.625rem] overflow-hidden rounded-sm bg-muted")
            .children(
              h.div
                .attr("class", "absolute inset-y-0")
                .style({ left: `${THUMB / 2}px`, right: `${THUMB / 2}px` })
                .children(
                  h.div
                    .attr("class", "absolute inset-y-0 left-0 right-0")
                    .attr("data-carriage", "")
                    .style(carriageStyle)
                    .children(h.div.attr("class", "absolute inset-y-0 right-full w-[125rem] bg-primary"))
                )
            ),
          h.div
            .key("ticks")
            .attr("class", "pointer-events-none absolute inset-y-0")
            .style({ left: `${THUMB / 2}px`, right: `${THUMB / 2}px` })
            .children(
              list.map((d) =>
                h.span
                  .key(String(d.value))
                  .attr("aria-hidden", "true")
                  .attr("class", "absolute top-[1.625rem] block h-[0.3125rem] w-[0.125rem] -translate-x-1/2 bg-foreground/35")
                  .style({ left: span > 0 ? `${((d.value - min) / span) * 100}%` : "0%" })
              )
            ),
          h.div
            .key("thumb")
            .attr("class", "pointer-events-none absolute inset-y-0")
            .style({ left: `${THUMB / 2}px`, right: `${THUMB / 2}px` })
            .children(
              h.div
                .attr("class", "absolute inset-y-0 left-0 right-0")
                .attr("data-carriage", "")
                .style(carriageStyle)
                .children(
                  h.div
                    .attr("class", "absolute top-[0.25rem] h-[1.25rem] w-[1.125rem] rounded-md border-2 border-background bg-primary")
                    .style(freeze(uid, "thumb", () => ({ ...firstStyle(thumbMotion), "margin-left": `${-THUMB / 2}px` })))
                    .onMount(motion(thumbMotion))
                )
            )
        )
      )
    }
  } as any)
}

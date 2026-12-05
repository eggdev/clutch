import { animate, type AnimationPlaybackControls } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { targetStyle } from "@/lib/motion"
import { cn } from "@/lib/utils"

// InputCopy: read-only input with a copy-to-clipboard button and animated
// success feedback. A write that fails (no permission, insecure context)
// stays silent: the input remains selectable for manual copy.

const SVG_NS = "http://www.w3.org/2000/svg"
const TRANSITION = { duration: 0.16, ease: [0.4, 0, 0.2, 1] } as const
const HIDDEN = { opacity: 0, scale: 0.6 }
const SHOWN = { opacity: 1, scale: 1 }

const ICONS = {
  check: {
    attrs: { "stroke-width": "2" },
    html: '<path d="M3 8.5 L6.5 12 L13 4.5"></path>'
  },
  copy: {
    attrs: { "stroke-width": "1.5" },
    html: '<rect x="5" y="5" width="9" height="9" rx="1.5"></rect><path d="M3 11 V3 a1.5 1.5 0 0 1 1.5 -1.5 H11"></path>'
  }
} as const

/**
 * `<AnimatePresence mode="wait" initial={false}>` around the two icons: the
 * icon on show fades and shrinks out, then the other grows in. Kept on the
 * host, because a headless `Presence` child that first returns nothing never
 * renders again.
 */
const IconSwap = Mount.make(
  "InputCopyIconSwap",
  { args: { copied: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const host: HTMLElement = node
      let want = first.copied
      let showing: boolean | undefined
      let element: SVGElement | undefined
      let leaving = false
      let controls: AnimationPlaybackControls | undefined
      let closed = false

      const make = (copied: boolean): SVGElement => {
        const icon = ICONS[copied ? "check" : "copy"]
        const svg = document.createElementNS(SVG_NS, "svg")
        for (
          const [name, value] of Object.entries({
            width: "14",
            height: "14",
            viewBox: "0 0 16 16",
            fill: "none",
            stroke: "currentColor",
            ...icon.attrs,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "aria-hidden": "true"
          })
        ) svg.setAttribute(name, value)
        svg.innerHTML = icon.html
        host.append(svg)
        return svg
      }
      const sync = (firstPaint: boolean) => {
        if (leaving || closed) return
        if (element === undefined) {
          element = make(want)
          showing = want
          if (firstPaint) {
            for (const [name, value] of Object.entries(targetStyle(SHOWN))) element.style.setProperty(name, value)
          } else {
            animate(element, HIDDEN as never, { duration: 0 } as never)
            controls = animate(element, SHOWN as never, TRANSITION as never)
          }
          return
        }
        if (showing === want) return
        leaving = true
        const leaver = element
        controls = animate(leaver, HIDDEN as never, TRANSITION as never)
        controls.finished.then(
          () => {
            leaver.remove()
            if (element === leaver) element = undefined
            leaving = false
            sync(false)
          },
          () => undefined
        )
      }
      sync(true)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          closed = true
          controls?.stop()
          element?.remove()
        })
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          want = next.copied
          sync(false)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/** `onFocus={(e) => e.currentTarget.select()}`. */
const SelectOnFocus = Mount.make("InputCopySelectOnFocus", { args: {} }, (node: unknown) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLInputElement)) return Component.noop
    const onFocus = () => node.select()
    yield* Effect.acquireRelease(
      Effect.sync(() => node.addEventListener("focus", onFocus)),
      () => Effect.sync(() => node.removeEventListener("focus", onFocus))
    )
    return yield* Effect.never
  }).pipe(Effect.scoped)
)

const CopyMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Copied: {},
  Failed: {},
  ResetElapsed: {}
})

const WriteClipboard = Command.make(
  "InputCopyWriteClipboard",
  { args: { value: Schema.String } },
  ({ value }) =>
    Effect.tryPromise({ try: () => navigator.clipboard.writeText(value), catch: (cause) => cause }).pipe(
      Effect.match({ onSuccess: () => CopyMessage.Copied(), onFailure: () => CopyMessage.Failed() })
    )
)

const ResetAfter = Command.make(
  "InputCopyResetAfter",
  { args: { ms: Schema.Number } },
  ({ ms }) => Effect.sleep(ms).pipe(Effect.as(CopyMessage.ResetElapsed()))
)

const InputCopyState = Html.component({
  name: "InputCopy",
  props: Schema.Struct({
    value: Schema.String,
    label: Schema.optional(Schema.String),
    id: Schema.String,
    copiedTimeoutMs: Schema.Number,
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String)
  }),
  model: Schema.Struct({ copied: Schema.Boolean }),
  message: CopyMessage
}).make({
  init: () => ({ copied: false }),
  update: {
    Pressed: ($) => $.run(WriteClipboard.make({ value: $.props.value })),
    // The reset timer is an effect of `copied`: it starts when `copied` turns true.
    Copied: ($) => $.model.copied ? $.model : $.evolve({ copied: true }).run(ResetAfter.make({ ms: $.props.copiedTimeoutMs })),
    Failed: ($) => $.model,
    ResetElapsed: ($) => $.evolve({ copied: false })
  },
  view: (h, model) => {
    const { value, label, id, className, attrs } = h.props
    const input = Object.entries(attrs).reduce(
      (builder, [name, v]) => builder.attr(name, v),
      h.input
        .attrs({ id, type: "text", readonly: "" })
        .value(value)
        .attr(
          "class",
          cn(
            "h-9 w-full rounded-md border border-border bg-background px-3 pr-10 text-[0.8125rem]",
            "text-foreground placeholder:text-muted-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            "disabled:cursor-not-allowed disabled:opacity-50"
          )
        )
        .onMount(SelectOnFocus({}))
    )
    return h.div.attr("class", cn("flex flex-col gap-1.5", className)).children(
      label ? h.label.attr("for", id).attr("class", "text-[0.75rem] font-medium text-foreground").children(label) : null,
      h.div.attr("class", "relative flex items-center").children(
        input,
        h.button
          .attrs({ type: "button", "aria-label": model.copied ? "Copied" : "Copy to clipboard" })
          .attr(
            "class",
            cn(
              "absolute right-1 flex h-7 w-7 items-center justify-center rounded-sm",
              "text-muted-foreground transition-colors",
              "hover:bg-accent hover:text-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )
          )
          .on("click", CopyMessage.Pressed())
          .onMount(IconSwap({ copied: model.copied }))
      )
    )
  }
})

export interface InputCopyOptions {
  /** Tells two inputs in one view apart; also the default `id`. */
  readonly key: string
  readonly value: string
  readonly label?: string | undefined
  /** ms before the copied state resets. Default 1800. */
  readonly copiedTimeoutMs?: number | undefined
  readonly id?: string | undefined
  readonly className?: string | undefined
  /** Other attributes for the input, such as `placeholder` or `aria-label`. */
  readonly attrs?: Readonly<Record<string, string>> | undefined
}

/**
 * ```ts
 * InputCopy(h, { key: "api-key", label: "API key", value: "sk_live_abc123" })
 * ```
 */
const InputCopy = <M>(h: Html.H<M>, options: InputCopyOptions) =>
  InputCopyState(h, {
    key: options.key,
    props: {
      value: options.value,
      ...(options.label === undefined ? {} : { label: options.label }),
      id: options.id ?? `input-copy-${options.key}`,
      copiedTimeoutMs: options.copiedTimeoutMs ?? 1800,
      ...(options.className === undefined ? {} : { className: options.className }),
      attrs: options.attrs ?? {}
    }
  })

export { InputCopy }

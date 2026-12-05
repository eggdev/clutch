import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Check, Copy, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Copy Button: icon button that copies text to the clipboard, then shows a
// check for `timeout` ms. A write that fails (no permission, insecure
// context) leaves the button as it was and surfaces as an unhandled promise
// rejection with the original reason, as the original does: its `handleCopy`
// is an async function with no `try`/`catch`, called without `await` from the
// click handler, so the rejection reaches `window`'s `unhandledrejection`.

const CopyMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Copied: {},
  Failed: {},
  ResetElapsed: {}
})

const CopyEvents = UiSchema.TaggedEnum({
  /** `onClick`: runs before the copy starts. */
  Clicked: {}
})

/**
 * `await navigator.clipboard.writeText(value)`: success is `Copied`. A rejection
 * (or a synchronous throw, as when `navigator.clipboard` is missing) is raised
 * again as an unhandled rejection with the same reason, then is `Failed`.
 */
const WriteClipboard = Command.make(
  "CopyButtonWriteClipboard",
  { args: { value: Schema.String } },
  ({ value }) =>
    Effect.tryPromise({ try: () => navigator.clipboard.writeText(value), catch: (cause) => cause }).pipe(
      Effect.matchEffect({
        onSuccess: () => Effect.succeed(CopyMessage.Copied()),
        onFailure: (cause) =>
          Effect.sync(() => {
            // An unobserved rejected promise: the browser reports it to `unhandledrejection`.
            void Promise.reject(cause)
          }).pipe(Effect.as(CopyMessage.Failed()))
      })
    )
)

/** `setTimeout(() => setCopied(false), timeout)`. */
const ResetAfter = Command.make(
  "CopyButtonResetAfter",
  { args: { ms: Schema.Number } },
  ({ ms }) => Effect.sleep(ms).pipe(Effect.as(CopyMessage.ResetElapsed()))
)

const CopyButtonState = Html.component({
  name: "CopyButton",
  props: Schema.Struct({
    value: Schema.String,
    timeout: Schema.Number,
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String)
  }),
  model: Schema.Struct({ copied: Schema.Boolean }),
  message: CopyMessage,
  events: CopyEvents
}).make({
  init: () => ({ copied: false }),
  update: {
    Pressed: ($) => $.emit(CopyEvents.Clicked()).run(WriteClipboard.make({ value: $.props.value })),
    // Every successful copy starts its own timer, as the original's `setTimeout` does.
    Copied: ($) => $.evolve({ copied: true }).run(ResetAfter.make({ ms: $.props.timeout })),
    Failed: ($) => $.model,
    ResetElapsed: ($) => $.evolve({ copied: false })
  },
  view: (h, model) => {
    const { className, attrs } = h.props
    return Object.entries(attrs).reduce(
      (button, [name, value]) => button.attr(name, value),
      h.button
        .attr("type", "button")
        .attr(
          "class",
          cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground",
            "transition-colors hover:bg-secondary hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
            className
          )
        )
        .on("click", CopyMessage.Pressed())
    ).children(
      model.copied
        ? Icon(h, Check, { className: "h-3.5 w-3.5 text-emerald-600" })
        : Icon(h, Copy, { className: "h-3.5 w-3.5" }),
      h.span.attr("class", "sr-only").children(model.copied ? "Copied" : "Copy to clipboard")
    )
  }
})

export interface CopyButtonOptions<M> {
  /** Tells two buttons in one view apart. */
  readonly key?: string | undefined
  /** The text to copy. */
  readonly value: string
  /** ms the check shows. Default 2000. */
  readonly timeout?: number | undefined
  readonly className?: string | undefined
  readonly onClick?: (() => M | undefined) | undefined
  /** Other attributes for the button, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string>> | undefined
}

/**
 * ```ts
 * CopyButton(h, { key: "copy", value: "npm i effect" })
 * ```
 */
const CopyButton = <M>(h: Html.H<M>, options: CopyButtonOptions<M>) =>
  CopyButtonState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      timeout: options.timeout ?? 2000,
      ...(options.className === undefined ? {} : { className: options.className }),
      attrs: options.attrs ?? {}
    },
    onEmit: { Clicked: () => options.onClick?.() }
  })

export { CopyButton }

import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { spin, tap } from "./_motion-small-c"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const INSTANT = { duration: 0 } as const

export type AsyncActionStatus = "idle" | "pending" | "success" | "error"

const Status = Schema.Literals(["idle", "pending", "success", "error"])

const LoadingButtonMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Settled: { run: Schema.Number, ok: Schema.Boolean },
  ResetElapsed: { run: Schema.Number }
})

export const LoadingButtonEvents = UiSchema.TaggedEnum({
  /** `onError`: the action rejected. */
  Failed: {}
})

/** Runs the action: a promise (or plain call) that settles as success or error. */
const RunAction = Command.make(
  "LoadingButtonRun",
  { args: { action: Schema.Any, run: Schema.Number } },
  ({ action, run }) =>
    Effect.tryPromise({
      try: () => Promise.resolve().then(() => (action as () => unknown)()),
      catch: (cause) => cause
    }).pipe(
      Effect.match({
        onSuccess: () => LoadingButtonMessage.Settled({ run, ok: true }),
        onFailure: () => LoadingButtonMessage.Settled({ run, ok: false })
      })
    )
)

/** `resetAfter` ms after a result, the button goes back to idle. */
const ResetAfter = Command.make(
  "LoadingButtonResetAfter",
  { args: { ms: Schema.Number, run: Schema.Number } },
  ({ ms, run }) => Effect.sleep(ms).pipe(Effect.as(LoadingButtonMessage.ResetElapsed({ run })))
)

const LoadingButtonState = Html.component({
  name: "IxLoadingButton",
  props: Schema.Struct({
    action: Schema.Any,
    children: Schema.String,
    pendingLabel: Schema.optional(Schema.String),
    successLabel: Schema.String,
    errorLabel: Schema.String,
    resetAfter: Schema.Number,
    disabled: Schema.Boolean,
    className: Schema.String
  }),
  model: Schema.Struct({ status: Status, run: Schema.Number }),
  message: LoadingButtonMessage,
  events: LoadingButtonEvents
}).make({
  init: () => ({ status: "idle" as const, run: 0 }),
  update: {
    Pressed: ($) => {
      if ($.model.status === "pending") return $.model
      const run = $.model.run + 1
      return $.evolve({ status: "pending" as const, run }).run(RunAction.make({ action: $.props.action, run }))
    },
    Settled: ($, { run, ok }) => {
      if (run !== $.model.run) return $.model
      const next = ok ? ("success" as const) : ("error" as const)
      const step = $.evolve({ status: next }).run(ResetAfter.make({ ms: $.props.resetAfter, run }))
      return ok ? step : step.emit(LoadingButtonEvents.Failed())
    },
    ResetElapsed: ($, { run }) => (run === $.model.run && $.model.status !== "pending" ? $.evolve({ status: "idle" as const }) : $.model)
  },
  view: (h, model) => {
    const { children, successLabel, errorLabel, disabled, className } = h.props
    const pendingLabel = h.props.pendingLabel ?? children
    const reduced = reducedMotion()
    const status = model.status
    const pending = status === "pending"
    const fade = reduced ? INSTANT : CROSSFADE
    const label =
      status === "pending" ? pendingLabel : status === "success" ? successLabel : status === "error" ? errorLabel : children

    const faces = [
      { key: "idle", text: children, tone: "text-foreground" },
      { key: "pending", text: pendingLabel, tone: "text-muted-foreground" },
      { key: "success", text: successLabel, tone: "text-[var(--success,oklch(0.63_0.15_155))]" },
      { key: "error", text: errorLabel, tone: "text-destructive" }
    ] as const

    const icon = (key: (typeof faces)[number]["key"]) => {
      if (key === "pending") {
        const still = reduced || status !== "pending"
        return h.svg
          .attrs({ width: "12", height: "12", viewBox: "0 0 12 12", fill: "none", "aria-hidden": "true", class: "shrink-0" } as any)
          .style({ transformOrigin: "50% 50%" })
          .onMount(spin(!still, 0.85, false))
          .children(
            h.circle.attrs({ cx: "6", cy: "6", r: "4.5", stroke: "currentColor", "stroke-width": "1.5", "stroke-opacity": "0.22" } as any),
            h.path.attrs({
              d: "M10.5 6A4.5 4.5 0 0 0 6 1.5",
              stroke: "currentColor",
              "stroke-width": "1.5",
              "stroke-linecap": "round"
            } as any)
          )
      }
      if (key === "success") {
        return h.svg
          .attrs({ width: "12", height: "12", viewBox: "0 0 12 12", fill: "none", "aria-hidden": "true", class: "shrink-0" } as any)
          .children(
            h.path.attrs({
              d: "M2.6 6.3 4.9 8.6 9.4 3.6",
              stroke: "currentColor",
              "stroke-width": "1.7",
              "stroke-linecap": "round",
              "stroke-linejoin": "round"
            } as any)
          )
      }
      if (key === "error") {
        return h.svg
          .attrs({ width: "12", height: "12", viewBox: "0 0 12 12", fill: "none", "aria-hidden": "true", class: "shrink-0" } as any)
          .children(
            h.path.attrs({ d: "M6 2.9v3.5", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round" } as any),
            h.path.attrs({ d: "M6 9.05h.01", stroke: "currentColor", "stroke-width": "1.9", "stroke-linecap": "round" } as any)
          )
      }
      return null
    }

    const button = h.button
      .attr("type", "button")
      .attr("disabled", disabled ? "" : undefined)
      .attr("aria-label", label)
      .attr("aria-busy", pending ? "true" : undefined)
      .attr("aria-disabled", pending ? "true" : undefined)
      .attr(
        "class",
        `relative inline-flex h-9 select-none items-center justify-center rounded-md border border-border bg-card px-3.5 text-[0.8125rem] font-medium text-foreground outline-none transition-[border-color,box-shadow,background-color] duration-fast hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 disabled:opacity-50 ${className}`
      )
      .style({ touchAction: "manipulation" })
      .on("click", LoadingButtonMessage.Pressed())
      .onMount(tap(!(disabled || pending || reduced), 1, CELL))

    return h.span.class("contents").children(
      button.children(
        h.span.attr("aria-hidden", "true").class("relative grid place-items-center").children(
          faces.map((face) => {
            const options = {
              initial: false as const,
              animate:
                face.key === status
                  ? { opacity: 1, y: 0, filter: "blur(0px)" }
                  : { opacity: 0, y: 3, filter: "blur(3px)" },
              transition: fade
            }
            return h.span
              .key(face.key)
              .class(`col-start-1 row-start-1 flex items-center justify-center gap-1.5 whitespace-nowrap ${face.tone}`)
              .style(firstStyle(options))
              .onMount(motion(options))
              .children(icon(face.key), face.text)
          })
        )
      ),
      h.span.attr("role", "status").attr("aria-live", "polite").class("sr-only").children(
        status === "success" ? successLabel : status === "error" ? errorLabel : ""
      )
    )
  }
})

export interface LoadingButtonOptions<M> {
  /** Tells two buttons in one view apart. */
  readonly key?: string | undefined
  /** `onAction`: a promise (or plain function) that settles the button. */
  readonly action: () => unknown
  /** The idle label (`children`). */
  readonly label: string
  readonly pendingLabel?: string | undefined
  readonly successLabel?: string | undefined
  readonly errorLabel?: string | undefined
  readonly resetAfter?: number | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
  /** `onError`. */
  readonly onError?: (() => M | undefined) | undefined
}

/**
 * The loading button: idle, pending, success and error faces that crossfade
 * with a blur, a tap that nudges down 1px, and a polite status for success
 * and error. Wrapped in a `display: contents` span so the button and its
 * status line stay siblings, as the fragment does in React.
 */
export const LoadingButton = <M>(h: Html.H<M>, options: LoadingButtonOptions<M>) =>
  LoadingButtonState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      action: options.action,
      children: options.label,
      ...(options.pendingLabel === undefined ? {} : { pendingLabel: options.pendingLabel }),
      successLabel: options.successLabel ?? "Done",
      errorLabel: options.errorLabel ?? "Try again",
      resetAfter: options.resetAfter ?? 1400,
      disabled: options.disabled ?? false,
      className: options.className ?? ""
    },
    onEmit: { Failed: () => options.onError?.() }
  } as any)

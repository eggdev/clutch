import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { Dot, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// OTP Input: individual digit boxes over one hidden input, as the `input-otp`
// library draws them. The library's own pieces:
//
// - one `<input data-input-otp>` stretched over the slots, transparent, whose
//   selection range says which slot is active (`data-input-otp-mss/-mse`
//   mirror it),
// - the `selectionchange` algorithm that keeps one character selected,
// - the focus rule (select the last character), the pattern check, the
//   `onComplete` callback,
// - the injected `<style id="input-otp-style">` and the `--root-height`
//   variable the input's font size follows.
//
// - the paste handler (`pasteTransformer`, and the iOS paste fix),
// - the password-manager badge tracker (`pushPasswordManagerStrategy`): when a
//   badge sits where password managers draw theirs and 40px are free to the
//   right, the input grows by 40px and is clipped back,
// - the `<noscript>` fallback style before the container (`noScriptCSSFallback`).

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const OtpMessage = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Selected: { start: Schema.NullOr(Schema.Number), end: Schema.NullOr(Schema.Number) },
  Focused: { start: Schema.Number, end: Schema.Number },
  Blurred: {},
  Completed: { value: Schema.String },
  /** The badge gutter: whether 40px fit to the right of the container. */
  BadgeSpace: { space: Schema.Boolean },
  /** A password-manager badge was found. */
  BadgeFound: { space: Schema.Boolean }
})

export const OtpEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String }
})

type Message = typeof OtpMessage.Type

const STYLE_ID = "input-otp-style"

const injectStyles = (document: Document) => {
  if (document.getElementById(STYLE_ID) !== null) return
  const styleEl = document.createElement("style")
  styleEl.id = STYLE_ID
  document.head.appendChild(styleEl)
  const sheet = styleEl.sheet
  if (sheet === null) return
  const autofillStyles =
    "background: transparent !important; color: transparent !important; border-color: transparent !important; opacity: 0 !important; box-shadow: none !important; -webkit-box-shadow: none !important; -webkit-text-fill-color: transparent !important;"
  const rules = [
    "[data-input-otp]::selection { background: transparent !important; color: transparent !important; }",
    `[data-input-otp]:autofill { ${autofillStyles} }`,
    `[data-input-otp]:-webkit-autofill { ${autofillStyles} }`,
    "@supports (-webkit-touch-callout: none) { [data-input-otp] { letter-spacing: -.6em !important; font-weight: 100 !important; font-stretch: ultra-condensed; font-optical-sizing: none !important; left: -1px !important; right: 1px !important; } }",
    "[data-input-otp] + * { pointer-events: all !important; }"
  ]
  for (const rule of rules) {
    try {
      sheet.insertRule(rule)
    } catch {
      console.warn("input-otp could not insert CSS rule:", rule)
    }
  }
}

/**
 * The library's effects and listeners, on the hidden input: the document's
 * `selectionchange` algorithm, the focus rule, the pattern check on typing
 * (a rejected edit puts the controlled value back, as React does), the
 * `--root-height` tracking, and `onComplete`.
 */
/** The library's `NOSCRIPT_CSS_FALLBACK`, as it is written there. */
const NOSCRIPT_CSS_FALLBACK = `
[data-input-otp] {
  --nojs-bg: white !important;
  --nojs-fg: black !important;

  background-color: var(--nojs-bg) !important;
  color: var(--nojs-fg) !important;
  caret-color: var(--nojs-fg) !important;
  letter-spacing: .25em !important;
  text-align: center !important;
  border: 1px solid var(--nojs-fg) !important;
  border-radius: 4px !important;
  width: 100% !important;
}
@media (prefers-color-scheme: dark) {
  [data-input-otp] {
    --nojs-bg: black !important;
    --nojs-fg: white !important;
  }
}`

const PWM_BADGE_MARGIN_RIGHT = 18
const PWM_BADGE_SPACE_WIDTH_PX = 40
const PASSWORD_MANAGERS_SELECTORS = [
  "[data-lastpass-icon-root]", // LastPass
  "com-1password-button", // 1Password
  "[data-dashlanecreated]", // Dashlane
  "[style$=\"2147483647 !important;\"]" // Bitwarden
].join(",")

/** The free space, in px, between the container's right edge and the nearest box that constrains horizontal overflow. */
const availableBadgeSpace = (container: HTMLElement): number => {
  const containerRight = container.getBoundingClientRect().right
  let el: HTMLElement | null = container
  while (el) {
    if (getComputedStyle(el).overflowX !== "visible") {
      const rect = el.getBoundingClientRect()
      return rect.left + el.clientLeft + el.clientWidth - containerRight
    }
    el = el.parentElement
  }
  return container.ownerDocument.documentElement.clientWidth - containerRight
}

const OtpInput = Mount.makeStream(
  "InputOtpInput",
  {
    args: {
      value: Schema.String,
      maxLength: Schema.Number,
      answered: Schema.Number,
      pattern: Schema.optional(Schema.String),
      pasteTransformer: Schema.optional(Schema.Any),
      pushPasswordManagerStrategy: Schema.optional(Schema.String)
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<Message>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLInputElement)) return
        const input = node
        const document = input.ownerDocument
        const offer = (message: Message) => Queue.offerUnsafe(queue, message)
        let current = args
        // The DOM value follows the model here, not in the view: a render that
        // lags behind the keys would write an old value over the typed characters.
        // `typed` holds the values this input reported and the model has not
        // returned yet: a value coming back from that list is the DOM's own.
        //
        // React gives a controlled input its props value right after each event,
        // so a parent that refuses a change puts the old text back at once. Here
        // the model answers a message later. `answered` counts the changes the
        // model has taken; when it has caught up with the changes reported, the
        // parent has taken the value or kept its own, and the input shows
        // `current.value` in that same render. A value that arrives from
        // outside, one the keys did not report, is shown at once, whatever keys
        // are in flight.
        if (input.value !== args.value) input.value = args.value
        const typed: Array<string> = []
        const latest = () => (typed.length > 0 ? typed[typed.length - 1]! : current.value)
        let reported = args.answered
        const report = (value: string) => {
          typed.push(value)
          if (typed.length > 64) typed.shift()
          reported++
          offer(OtpMessage.Changed({ value }))
        }
        let prev: [number | null, number | null, string | null] = [
          input.selectionStart,
          input.selectionEnd,
          input.selectionDirection
        ]

        const onDocumentSelectionChange = () => {
          if (document.activeElement !== input) {
            offer(OtpMessage.Selected({ start: null, end: null }))
            return
          }
          const _s = input.selectionStart
          const _e = input.selectionEnd
          const _dir = input.selectionDirection
          const _ml = input.maxLength
          const _val = input.value
          const _prev = prev
          let start = -1
          let end = -1
          let direction: "forward" | "backward" | "none" | undefined = undefined
          if (_val.length !== 0 && _s !== null && _e !== null) {
            const isSingleCaret = _s === _e
            const isInsertMode = _s === _val.length && _val.length < _ml
            if (isSingleCaret && !isInsertMode) {
              const c = _s
              if (c === 0) {
                start = 0
                end = 1
                direction = "forward"
              } else if (c === _ml) {
                start = c - 1
                end = c
                direction = "backward"
              } else if (_ml > 1 && _val.length > 1) {
                let offset = 0
                if (_prev[0] !== null && _prev[1] !== null) {
                  direction = c < _prev[1] ? "backward" : "forward"
                  const wasPreviouslyInserting = _prev[0] === _prev[1] && _prev[0] < _ml
                  if (direction === "backward" && !wasPreviouslyInserting) offset = -1
                }
                start = offset + c
                end = offset + c + 1
              }
            }
            if (start !== -1 && end !== -1 && start !== end) input.setSelectionRange(start, end, direction)
          }
          const s = start !== -1 ? start : _s
          const e = end !== -1 ? end : _e
          const dir = direction ?? _dir
          offer(OtpMessage.Selected({ start: s, end: e }))
          prev = [s, e, dir]
        }
        document.addEventListener("selectionchange", onDocumentSelectionChange, { capture: true })

        injectStyles(document)

        // `--root-height`: the input's height, for its font size.
        const updateRootHeight = () => {
          // Looked up now: the mount can run before the input has its parents.
          input.parentElement?.parentElement?.style.setProperty("--root-height", `${input.clientHeight}px`)
        }
        updateRootHeight()
        const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateRootHeight)
        resizeObserver?.observe(input)

        // The effect over `[value, isFocused]`: after each change, read the
        // input's selection again at 0, 10 and 50 ms.
        let timeouts: Array<ReturnType<typeof setTimeout>> = []
        const syncSelection = () => {
          const s = input.selectionStart
          const e = input.selectionEnd
          if (s !== null && e !== null) {
            offer(OtpMessage.Selected({ start: s, end: e }))
            prev = [s, e, input.selectionDirection]
          }
        }
        const schedule = () => {
          timeouts.forEach(clearTimeout)
          timeouts = [setTimeout(syncSelection, 0), setTimeout(syncSelection, 10), setTimeout(syncSelection, 50)]
        }

        const onInput = () => {
          const raw = input.value
          // The library's `onChange` never fires for a value React already has.
          if (raw === latest()) return
          const newValue = raw.slice(0, current.maxLength)
          const regexp = current.pattern === undefined ? null : new RegExp(current.pattern)
          if (newValue.length > 0 && regexp !== null && !regexp.test(newValue)) {
            // A controlled input shows the value it was given.
            input.value = latest()
            return
          }
          // Cutting or deleting text doesn't fire `selectionchange`.
          if (newValue.length < latest().length) document.dispatchEvent(new Event("selectionchange"))
          report(newValue)
        }
        const onFocus = () => {
          const start = Math.min(input.value.length, current.maxLength - 1)
          const end = input.value.length
          input.setSelectionRange(start, end)
          offer(OtpMessage.Focused({ start, end }))
          schedule()
        }
        const onBlur = () => {
          offer(OtpMessage.Blurred())
          schedule()
        }
        // The paste handler: `pasteTransformer`, and iOS's fix for pasting.
        const isIOS = typeof window !== "undefined" && Boolean(window.CSS?.supports?.("-webkit-touch-callout", "none"))
        const onPaste = (event: ClipboardEvent) => {
          const transformer = current.pasteTransformer as ((content: string) => string) | undefined
          if (transformer === undefined && (!isIOS || !event.clipboardData)) return
          const raw = event.clipboardData?.getData("text/plain") ?? ""
          const content = transformer === undefined ? raw : transformer(raw)
          event.preventDefault()
          const start = input.selectionStart ?? 0
          const end = input.selectionEnd ?? 0
          const uncapped = start !== end
            ? latest().slice(0, start) + content + latest().slice(end)
            : latest().slice(0, start) + content + latest().slice(start)
          const newValue = uncapped.slice(0, current.maxLength)
          const regexp = current.pattern === undefined ? null : new RegExp(current.pattern)
          if (newValue.length > 0 && regexp !== null && !regexp.test(newValue)) return
          input.value = newValue
          report(newValue)
          const from = Math.min(newValue.length, current.maxLength - 1)
          const to = newValue.length
          input.setSelectionRange(from, to)
          offer(OtpMessage.Selected({ start: from, end: to }))
        }

        // The password-manager badge: the gutter is measured at mount and every
        // second; a focused input looks for a badge at 0, 2 and 5 seconds.
        // Looked up when used: at mount the input is not attached yet.
        const containerOf = () => input.closest<HTMLElement>("[data-input-otp-container]")
        const strategy = () => current.pushPasswordManagerStrategy ?? "increase-width"
        let badgeDone = false
        let badgeTimers: Array<ReturnType<typeof setTimeout>> = []
        let spaceTimer: ReturnType<typeof setInterval> | null = null
        const hasSpace = () => {
          const container = containerOf()
          return container !== null && availableBadgeSpace(container) >= PWM_BADGE_SPACE_WIDTH_PX
        }
        const trackBadge = () => {
          const container = containerOf()
          if (container === null || badgeDone || strategy() === "none") return
          const rect = container.getBoundingClientRect()
          const x = rect.left + container.offsetWidth - PWM_BADGE_MARGIN_RIGHT
          const y = rect.top + container.offsetHeight / 2
          if (document.querySelectorAll(PASSWORD_MANAGERS_SELECTORS).length === 0) {
            if (document.elementFromPoint(x, y) === container) return
          }
          badgeDone = true
          offer(OtpMessage.BadgeFound({ space: hasSpace() }))
        }
        const watchBadge = () => {
          badgeTimers.forEach(clearTimeout)
          badgeTimers = []
          if (strategy() === "none" || document.activeElement !== input) return
          badgeTimers = [
            setTimeout(trackBadge, 0),
            setTimeout(trackBadge, 2000),
            setTimeout(trackBadge, 5000),
            setTimeout(() => {
              badgeDone = true
            }, 6000)
          ]
        }
        if (strategy() !== "none") {
          offer(OtpMessage.BadgeSpace({ space: hasSpace() }))
          spaceTimer = setInterval(() => offer(OtpMessage.BadgeSpace({ space: hasSpace() })), 1000)
        }

        input.addEventListener("input", onInput)
        input.addEventListener("focus", onFocus)
        input.addEventListener("blur", onBlur)
        input.addEventListener("paste", onPaste)
        input.addEventListener("focus", watchBadge)
        input.addEventListener("blur", watchBadge)

        // Mount: set the initial mirror state.
        onDocumentSelectionChange()
        if (document.activeElement === input) {
          offer(OtpMessage.Focused({ start: input.selectionStart ?? 0, end: input.selectionEnd ?? 0 }))
        }
        schedule()
        watchBadge()

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            document.removeEventListener("selectionchange", onDocumentSelectionChange, { capture: true })
            input.removeEventListener("input", onInput)
            input.removeEventListener("focus", onFocus)
            input.removeEventListener("blur", onBlur)
            input.removeEventListener("paste", onPaste)
            input.removeEventListener("focus", watchBadge)
            input.removeEventListener("blur", watchBadge)
            resizeObserver?.disconnect()
            timeouts.forEach(clearTimeout)
            badgeTimers.forEach(clearTimeout)
            if (spaceTimer !== null) clearInterval(spaceTimer)
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const before = current
            current = next
            if (next.value !== before.value) {
              const index = typed.indexOf(next.value)
              if (index >= 0) typed.splice(0, index + 1)
              else {
                typed.length = 0
                if (input.value !== next.value) input.value = next.value
              }
            }
            if (next.answered >= reported && (typed.length > 0 || input.value !== next.value)) {
              // Every reported change has been answered: the input shows the parent's value.
              typed.length = 0
              if (input.value !== next.value) input.value = next.value
            }
            if (next.value === before.value) return
            // `onComplete`: the value reached `maxLength` from a shorter one.
            if (before.value.length < next.maxLength && next.value.length === next.maxLength) {
              offer(OtpMessage.Completed({ value: next.value }))
            }
            schedule()
          })).pipe(Effect.forkScoped)
      })
    )
)

export const OtpState = Html.component({
  name: "InputOTP",
  props: Schema.Struct({
    maxLength: Schema.Number,
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    pattern: Schema.optional(Schema.String),
    placeholder: Schema.optional(Schema.String),
    pasteTransformer: Schema.optional(Schema.Any),
    pushPasswordManagerStrategy: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    value: Schema.String,
    focused: Schema.Boolean,
    start: Schema.NullOr(Schema.Number),
    end: Schema.NullOr(Schema.Number),
    hasBadge: Schema.Boolean,
    hasSpace: Schema.Boolean,
    answered: Schema.Number
  }),
  message: OtpMessage,
  events: OtpEvents
}).make({
  init: ($) => ({
    value: $.props.defaultValue ?? "",
    focused: false,
    start: null,
    end: null,
    hasBadge: false,
    hasSpace: false,
    answered: 0
  }),
  update: {
    Changed: ($, { value }) => $.evolve({ value, answered: $.model.answered + 1 }).emit(OtpEvents.Changed({ value })),
    Selected: ($, { start, end }) => $.evolve({ start, end }),
    Focused: ($, { start, end }) => $.evolve({ focused: true, start, end }),
    Blurred: ($) => $.evolve({ focused: false }),
    Completed: ($, { value }) => $.emit(OtpEvents.Completed({ value })),
    BadgeSpace: ($, { space }) => ($.model.hasSpace === space ? $.model : $.evolve({ hasSpace: space })),
    BadgeFound: ($, { space }) => $.evolve({ hasBadge: true, hasSpace: space })
  },
  parts: (p, model) => {
    const value = p.props.value ?? model.value
    const { maxLength, placeholder } = p.props
    const willPushBadge = p.props.pushPasswordManagerStrategy !== "none" && model.hasBadge && model.hasSpace
    const slots = Array.from({ length: maxLength }, (_, index) => {
      const isActive = model.focused &&
        model.start !== null &&
        model.end !== null &&
        ((model.start === model.end && index === model.start) || (index >= model.start && index < model.end))
      const char = value[index] !== undefined ? value[index]! : null
      const placeholderChar = value[0] !== undefined ? null : placeholder?.[index] ?? null
      return { char, placeholderChar, isActive, hasFakeCaret: isActive && char === null }
    })
    return {
      value,
      maxLength,
      slots,
      /** `data-input-otp-mss` and `-mse`. */
      start: model.start,
      end: model.end,
      /** The input grows by the badge gutter and is clipped back. */
      willPushBadge,
      answered: model.answered,
      input: p.part("input", (b, spec: {
        value: string
        maxLength: number
        answered: number
        pattern?: string | undefined
        pasteTransformer?: unknown
        pushPasswordManagerStrategy?: string | undefined
      }) =>
        b.onMount(OtpInput({
          value: spec.value,
          maxLength: spec.maxLength,
          answered: spec.answered,
          ...(spec.pattern === undefined ? {} : { pattern: spec.pattern }),
          ...(spec.pasteTransformer === undefined ? {} : { pasteTransformer: spec.pasteTransformer }),
          ...(spec.pushPasswordManagerStrategy === undefined ? {} : { pushPasswordManagerStrategy: spec.pushPasswordManagerStrategy })
        })))
    }
  }
})

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

type KitParts = Parameters<Parameters<typeof OtpState>[1]["view"]>[0]
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>

export interface OtpSlotState {
  readonly char: string | null
  readonly placeholderChar: string | null
  readonly isActive: boolean
  readonly hasFakeCaret: boolean
}

/** What `OTPInputContext` gives the slots. */
export interface OtpContext {
  readonly slots: ReadonlyArray<OtpSlotState>
}

export interface InputOTPOptions<M, C> {
  /** Tells two fields in one view apart. */
  readonly key?: string | undefined
  readonly maxLength: number
  /** Controlled value. */
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  readonly onComplete?: ((value: string) => M | undefined) | undefined
  /** A regular expression source: `"^[0-9]+$"`. */
  readonly pattern?: string | RegExp | undefined
  readonly placeholder?: string | undefined
  /** Default `"numeric"`. */
  readonly inputMode?: string | undefined
  readonly textAlign?: "left" | "center" | "right" | undefined
  /** Turns pasted text into the text to insert (`(text) => text.replace(/\\D/g, "")`). */
  readonly pasteTransformer?: ((content: string) => string) | undefined
  /** Default `"increase-width"`: room is made for a password manager's badge. `"none"` turns that off. */
  readonly pushPasswordManagerStrategy?: "increase-width" | "none" | undefined
  /** The `<noscript>` style before the container; `null` draws none. Default: the library's. */
  readonly noScriptCSSFallback?: string | null | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
  readonly containerClassName?: string | undefined
  /** Plain attributes for the `<input>`, such as `aria-label` and `name`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  /** The slots: `InputOTPGroup`s of `InputOTPSlot(h, otp, index)`. */
  readonly view: (otp: OtpContext) => C
}

/**
 * ```ts
 * InputOTP(h, {
 *   maxLength: 6,
 *   view: (otp) => [
 *     InputOTPGroup(h).children(InputOTPSlot(h, otp, 0), InputOTPSlot(h, otp, 1), InputOTPSlot(h, otp, 2)),
 *     InputOTPSeparator(h),
 *     InputOTPGroup(h).children(InputOTPSlot(h, otp, 3), InputOTPSlot(h, otp, 4), InputOTPSlot(h, otp, 5))
 *   ]
 * })
 * ```
 */
const InputOTP = <M, C extends View.Content<M, any> | ReadonlyArray<View.Content<M, any>>>(
  h: Html.H<M>,
  options: InputOTPOptions<M, C>
) => {
  const pattern = options.pattern === undefined
    ? undefined
    : typeof options.pattern === "string"
    ? new RegExp(options.pattern).source
    : options.pattern.source
  return OtpState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      maxLength: options.maxLength,
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(pattern === undefined ? {} : { pattern }),
      ...(options.placeholder === undefined ? {} : { placeholder: options.placeholder }),
      ...(options.pasteTransformer === undefined ? {} : { pasteTransformer: options.pasteTransformer }),
      ...(options.pushPasswordManagerStrategy === undefined
        ? {}
        : { pushPasswordManagerStrategy: options.pushPasswordManagerStrategy })
    },
    onEmit: {
      Changed: ({ value }: { value: string }) => options.onChange?.(value),
      Completed: ({ value }: { value: string }) => options.onComplete?.(value)
    },
    view: (parts: KitParts) => {
      const { value, slots, start, end, willPushBadge, answered } = parts
      const disabled = options.disabled === true
      let input = parts.input(h.input as any, {
        value,
        maxLength: options.maxLength,
        answered,
        ...(pattern === undefined ? {} : { pattern }),
        ...(options.pasteTransformer === undefined ? {} : { pasteTransformer: options.pasteTransformer }),
        ...(options.pushPasswordManagerStrategy === undefined
          ? {}
          : { pushPasswordManagerStrategy: options.pushPasswordManagerStrategy })
      }) as ReturnType<Html.H<M>["input"]["attr"]>
      input = input
        .attr("autocomplete", options.attrs?.autocomplete ?? "one-time-code")
        .attr("data-input-otp", "true")
        .attr("data-input-otp-placeholder-shown", value.length === 0 ? "true" : undefined)
        .attr("data-input-otp-mss", start === null ? undefined : String(start))
        .attr("data-input-otp-mse", end === null ? undefined : String(end))
        .attr("inputmode", options.inputMode ?? "numeric")
        .attr("pattern", pattern)
        .attr("aria-placeholder", options.placeholder)
        .attr("maxlength", String(options.maxLength))
        .attr("spellcheck", "false")
        .attr("disabled", disabled ? "" : undefined)
        .attr("class", cn("disabled:cursor-not-allowed", options.className))
        .style({
          position: "absolute",
          inset: "0",
          width: willPushBadge ? `calc(100% + ${PWM_BADGE_SPACE_WIDTH_PX}px)` : "100%",
          ...(willPushBadge ? { clipPath: `inset(0 ${PWM_BADGE_SPACE_WIDTH_PX}px 0 0)` } : {}),
          height: "100%",
          display: "flex",
          textAlign: options.textAlign ?? "left",
          opacity: "1",
          color: "transparent",
          pointerEvents: "all",
          background: "transparent",
          caretColor: "transparent",
          border: "0 solid transparent",
          outline: "0 solid transparent",
          boxShadow: "none",
          lineHeight: "1",
          letterSpacing: "-.5em",
          fontSize: "var(--root-height, 16px)",
          fontFamily: "monospace",
          fontVariantNumeric: "tabular-nums"
        })
      for (const [name, attr] of Object.entries(options.attrs ?? {})) {
        if (name !== "autocomplete") input = input.attr(name, attr)
      }
      const content = options.view({ slots })
      const children = (Array.isArray(content) ? content : [content]) as ReadonlyArray<any>
      const fallback = options.noScriptCSSFallback === undefined ? NOSCRIPT_CSS_FALLBACK : options.noScriptCSSFallback
      const container = h.div
        .attr("class", cn("flex items-center gap-2 has-[:disabled]:opacity-50", options.containerClassName))
        .attr("data-input-otp-container", "true")
        .attr("translate", "no")
        .style({
          position: "relative",
          cursor: disabled ? "default" : "text",
          userSelect: "none",
          webkitUserSelect: "none",
          pointerEvents: "none"
        })
        .children(
          ...children,
          h.div
            .style({ position: "absolute", inset: "0", pointerEvents: "none" })
            .children(input)
        )
      // `<noscript><style>` before the container, as the library draws it. A view
      // returns one element, so the pair sits in a `display: contents` wrapper (it
      // makes no box). The style is text, as a browser that runs scripts parses
      // it: a real `<style>` element inside `<noscript>` would still apply.
      return fallback === null
        ? container
        : h.div.style({ display: "contents" }).children(h.el("noscript", `<style>${fallback}</style>`), container)
    }
  } as any)
}

const InputOTPGroup = <M>(h: Html.H<M>, options: { readonly className?: string | undefined } = {}): Div<M> =>
  h.div.attr("class", cn("flex items-center gap-2", options.className))

const InputOTPSlot = <M>(
  h: Html.H<M>,
  otp: OtpContext,
  index: number,
  options: { readonly className?: string | undefined } = {}
): Div<M> => {
  const { char, hasFakeCaret, isActive } = otp.slots[index]!
  return h.div
    .attr(
      "class",
      cn(
        "relative flex h-12 w-10 items-center justify-center text-sm font-medium",
        "rounded-[0.625rem] border border-border bg-background transition-all duration-base",
        "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
        isActive && "z-10 border-foreground shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
        options.className
      )
    )
    .children(
      char ?? "",
      hasFakeCaret
        ? h.div
          .attr("class", "pointer-events-none absolute inset-0 flex items-center justify-center")
          .children(h.div.attr("class", "h-4 w-px animate-caret-blink bg-foreground duration-1000"))
        : ""
    ) as any
}

const InputOTPSeparator = <M>(h: Html.H<M>): Div<M> =>
  h.div.attr("role", "separator").children(Icon(h, Dot, { className: "h-4 w-4 text-muted-foreground" })) as any

export { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot }

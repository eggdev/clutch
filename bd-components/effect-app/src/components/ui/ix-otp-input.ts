import { animate } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Presence, firstStyle, motion, presence, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"

const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const EASE = [0.23, 1, 0.32, 1] as const

export type OtpMode = "numeric" | "alphanumeric"

const ALLOW = {
  numeric: /^[0-9]$/,
  alphanumeric: /^[0-9a-zA-Z]$/
} satisfies Record<OtpMode, RegExp>

export type OtpStatus = "idle" | "error" | "success"

const ModeSchema = Schema.Literals(["numeric", "alphanumeric"])
const StatusSchema = Schema.Literals(["idle", "error", "success"])

/** `keep`: the characters of `text` this mode accepts. */
export const otpKeep = (mode: OtpMode, text: string) =>
  text
    .split("")
    .filter((c) => ALLOW[mode].test(c))
    .join("")

/** The cells' first state: `defaultValue`, filtered and cut to `length`. */
export const otpSeed = (mode: OtpMode, length: number, defaultValue: string): Array<string> => {
  const seed = defaultValue
    .split("")
    .filter((c) => ALLOW[mode].test(c))
    .slice(0, length)
  return Array.from({ length }, (_, i) => seed[i] ?? "")
}

/** `complete`: every cell holds a character. */
export const otpComplete = (chars: ReadonlyArray<string>) => chars.length > 0 && chars.every((c) => c !== "")

const OtpMessage = UiSchema.TaggedEnum({
  /** A change the user made: the model follows, and `onChange` / `onComplete` fire. */
  Committed: { chars: Schema.Array(Schema.String) },
  /** A change nobody reports, such as a new `length`. */
  Synced: { chars: Schema.Array(Schema.String) },
  Focused: { index: Schema.Number },
  /** The status message that was leaving has gone. */
  StatusGone: {},
  GlyphGone: {}
})

export const OtpInputEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String }
})

/**
 * `useOtpInput`'s handlers, on the group that holds the cells: `getCellProps`
 * becomes the delegated `input`, `keydown`, `paste`, `focusin` and `focusout`
 * listeners (and the cell attributes the view writes), `focusAt` the focus and
 * select of one cell, `clear` the token below. It keeps the characters in a
 * local list, as the original keeps `charsRef`, so a handler always sees the
 * edit before it, and tells the component of each change. The effects of
 * `OtpInput` run here too: the imperative handle (`clearToken`, `focusToken`:
 * a new number runs `clear` or `focus`), focus on the first error and `autoFocus`.
 */
const Cells = behavior(
  "IxOtpCells",
  {
    length: Schema.Number,
    mode: ModeSchema,
    disabled: Schema.Boolean,
    seed: Schema.String,
    clearToken: Schema.Number,
    focusToken: Schema.Number,
    error: Schema.Boolean,
    focusOnError: Schema.Boolean,
    autoFocus: Schema.Boolean
  },
  ({ node, args, send }) => {
    let a = args
    let chars = otpSeed(a.mode, a.length, a.seed)
    let wasError = false

    const cells = () => Array.from(node.querySelectorAll<HTMLInputElement>("input[data-otp-cell]"))
    const keep = (text: string) => otpKeep(a.mode, text)

    const commit = (next: Array<string>) => {
      chars = next
      send(OtpMessage.Committed({ chars: next }) as never)
    }

    const focusAt = (index: number) => {
      const el = cells()[Math.max(0, Math.min(a.length - 1, index))]
      if (!el) return
      el.focus()
      el.select()
    }

    const fillFrom = (index: number, text: string) => {
      const incoming = keep(text)
      if (incoming.length === 0) return
      const next = [...chars]
      let cursor = index
      for (const c of incoming) {
        if (cursor >= a.length) break
        next[cursor] = c
        cursor += 1
      }
      commit(next)
      focusAt(cursor)
    }

    const clear = () => {
      commit(Array.from({ length: a.length }, () => ""))
      focusAt(0)
    }

    const cellOf = (event: Event): { el: HTMLInputElement; index: number } | undefined => {
      const target = event.target
      if (!(target instanceof HTMLInputElement) || target.dataset.otpCell === undefined) return undefined
      return { el: target, index: Number(target.dataset.otpCell) }
    }

    const onInput = (event: Event) => {
      const hit = cellOf(event)
      if (!hit) return
      const { el, index } = hit
      const previous = chars[index] ?? ""
      const raw = el.value
      const trimmed = raw.length > 1 && previous && raw.startsWith(previous) ? raw.slice(previous.length) : raw
      const incoming = keep(trimmed)

      if (incoming.length === 0) {
        if (raw.length === 0 && previous) {
          const next = [...chars]
          next[index] = ""
          commit(next)
        }
        el.value = chars[index] ?? ""
        return
      }

      if (incoming.length === 1) {
        const next = [...chars]
        next[index] = incoming
        el.value = incoming
        commit(next)
        if (index < a.length - 1) focusAt(index + 1)
        return
      }

      fillFrom(index, incoming)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const hit = cellOf(event)
      if (!hit) return
      const { index } = hit
      if (event.key === "Backspace") {
        event.preventDefault()
        const current = chars
        const next = [...current]
        if (current[index]) {
          next[index] = ""
          commit(next)
          return
        }
        if (index > 0) {
          next[index - 1] = ""
          commit(next)
          focusAt(index - 1)
        }
        return
      }
      if (event.key === "Delete") {
        event.preventDefault()
        const next = [...chars]
        next[index] = ""
        commit(next)
        return
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault()
        focusAt(index - 1)
        return
      }
      if (event.key === "ArrowRight") {
        event.preventDefault()
        focusAt(index + 1)
        return
      }
      if (event.key === "Home") {
        event.preventDefault()
        focusAt(0)
        return
      }
      if (event.key === "End") {
        event.preventDefault()
        focusAt(a.length - 1)
      }
    }

    const onPaste = (event: ClipboardEvent) => {
      const hit = cellOf(event)
      if (!hit) return
      event.preventDefault()
      const text = keep(event.clipboardData?.getData("text") ?? "")
      fillFrom(text.length >= a.length ? 0 : hit.index, text)
    }

    const onFocusIn = (event: FocusEvent) => {
      const hit = cellOf(event)
      if (!hit) return
      hit.el.select()
      const firstEmpty = chars.findIndex((c) => c === "")
      if (firstEmpty !== -1 && firstEmpty < hit.index) {
        focusAt(firstEmpty)
        return
      }
      send(OtpMessage.Focused({ index: hit.index }) as never)
    }

    const onFocusOut = (event: FocusEvent) => {
      if (!cellOf(event)) return
      const to = event.relatedTarget
      if (to instanceof HTMLInputElement && cells().includes(to)) return
      send(OtpMessage.Focused({ index: -1 }) as never)
    }

    node.addEventListener("input", onInput)
    node.addEventListener("keydown", onKeyDown)
    node.addEventListener("paste", onPaste)
    node.addEventListener("focusin", onFocusIn)
    node.addEventListener("focusout", onFocusOut)

    const errorEffect = () => {
      if (a.error && !wasError && a.focusOnError && !a.disabled) focusAt(0)
      wasError = a.error
    }
    const autoFocusEffect = () => {
      if (a.autoFocus && !a.disabled) focusAt(0)
    }
    errorEffect()
    autoFocusEffect()

    return Object.assign(
      () => {
        node.removeEventListener("input", onInput)
        node.removeEventListener("keydown", onKeyDown)
        node.removeEventListener("paste", onPaste)
        node.removeEventListener("focusin", onFocusIn)
        node.removeEventListener("focusout", onFocusOut)
      },
      {
        update: (next: typeof args) => {
          const before = a
          a = next
          if (next.length !== before.length) {
            chars = Array.from({ length: next.length }, (_, i) => chars[i] ?? "")
            send(OtpMessage.Synced({ chars }) as never)
          }
          if (next.clearToken !== before.clearToken) {
            clear()
            focusAt(0)
          }
          if (next.focusToken !== before.focusToken) focusAt(0)
          if (
            next.error !== before.error ||
            next.focusOnError !== before.focusOnError ||
            next.disabled !== before.disabled ||
            next.length !== before.length
          ) errorEffect()
          if (next.autoFocus !== before.autoFocus || next.disabled !== before.disabled || next.length !== before.length) {
            autoFocusEffect()
          }
        }
      }
    )
  },
  { restart: "update" }
)

/**
 * The blinking caret of the focused empty cell: `opacity [1, 1, 0, 0]` on
 * `times [0, .5, .5, 1]`, looping with no end (a real `Infinity`, which
 * `motion()` options cannot carry). Reduced motion keeps it solid.
 */
const Caret = behavior("IxOtpCaret", { still: Schema.Boolean }, ({ node, args }) => {
  if (args.still) return
  const loop = animate(node, { opacity: [1, 1, 0, 0] }, {
    duration: 1.06,
    times: [0, 0.5, 0.5, 1],
    repeat: Infinity,
    ease: "linear"
  })
  return () => loop.stop()
})

/** What each cell last drew: the glyph, and the ones still leaving it. */
type Glyph = { readonly char: string; readonly id: number; readonly skipEntrance: boolean }
const drawn = new Map<
  string,
  { shown: Glyph | null; leaving: Map<number, Glyph>; next: number; first: boolean }
>()

export const OtpInputField = Html.component({
  name: "IxOtpInput",
  props: Schema.Struct({
    uid: Schema.String,
    length: Schema.Number,
    mode: ModeSchema,
    defaultValue: Schema.String,
    status: StatusSchema,
    errorMessage: Schema.String,
    successMessage: Schema.String,
    hint: Schema.String,
    label: Schema.String,
    groupEvery: Schema.Number,
    disabled: Schema.Boolean,
    autoFocus: Schema.Boolean,
    focusOnError: Schema.Boolean,
    clearToken: Schema.Number,
    focusToken: Schema.Number,
    fill: Schema.Boolean,
    className: Schema.String
  }),
  model: Schema.Struct({
    chars: Schema.Array(Schema.String),
    focused: Schema.Number,
    shown: StatusSchema,
    entered: Schema.Boolean,
    gone: Schema.Number
  }),
  message: OtpMessage,
  events: OtpInputEvents
}).make({
  init: ($) => ({
    chars: otpSeed($.props.mode, $.props.length, $.props.defaultValue),
    focused: -1,
    shown: $.props.status,
    entered: false,
    gone: 0
  }),
  update: {
    Committed: ($, { chars }) => {
      const value = chars.join("")
      const evolved = $.evolve({ chars: [...chars] }).emit(OtpInputEvents.Changed({ value }))
      return otpComplete(chars) ? evolved.emit(OtpInputEvents.Completed({ value })) : evolved
    },
    Synced: ($, { chars }) => $.evolve({ chars: [...chars] }),
    Focused: ($, { index }) => ($.model.focused === index ? $.model : $.evolve({ focused: index })),
    StatusGone: ($) => $.evolve({ shown: $.props.status, entered: true }),
    GlyphGone: ($) => $.evolve({ gone: $.model.gone + 1 })
  },
  view: (h, model) => {
    const {
      uid,
      length,
      mode,
      status,
      errorMessage,
      successMessage,
      hint,
      label,
      groupEvery,
      disabled,
      autoFocus,
      focusOnError,
      clearToken,
      focusToken,
      fill,
      className
    } = h.props
    const reduced = reducedMotion()
    const statusId = `${uid}-status`
    const error = status === "error"
    const success = status === "success"
    const hasStatus = hint.length > 0 || errorMessage.length > 0 || successMessage.length > 0
    const enter = reduced ? { duration: 0 } : { duration: 0.22, ease: EASE }
    const swap = reduced ? { duration: 0 } : CROSSFADE

    const messageOf = (s: OtpStatus) => (s === "error" ? errorMessage : s === "success" ? successMessage : hint)
    const toneOf = (s: OtpStatus) =>
      s === "error"
        ? "text-destructive"
        : s === "success"
        ? "text-[var(--success,oklch(0.63_0.15_155))]"
        : "text-muted-foreground"
    const message = messageOf(status)

    const shake = {
      initial: false as const,
      animate: { x: error && !reduced ? [0, -5, 4, -3, 0] : 0 },
      transition: { duration: 0.32, ease: EASE }
    }

    const glyphOf = (index: number, char: string): Array<{ glyph: Glyph; present: boolean }> => {
      const key = `${uid}:${index}`
      let memory = drawn.get(key)
      if (memory === undefined) {
        memory = { shown: null, leaving: new Map(), next: 0, first: true }
        drawn.set(key, memory)
      }
      if (char) {
        if (memory.shown === null || memory.shown.char !== char) {
          if (memory.shown !== null) memory.leaving.set(memory.shown.id, memory.shown)
          memory.shown = { char, id: memory.next++, skipEntrance: memory.first }
        }
      } else if (memory.shown !== null) {
        memory.leaving.set(memory.shown.id, memory.shown)
        memory.shown = null
      }
      memory.first = false
      return [
        ...[...memory.leaving.values()].map((glyph) => ({ glyph, present: false })),
        ...(memory.shown === null ? [] : [{ glyph: memory.shown, present: true }])
      ]
    }

    const exitDone = (index: number, id: number) => () => {
      drawn.get(`${uid}:${index}`)?.leaving.delete(id)
      return OtpMessage.GlyphGone()
    }

    const cell = (i: number) => {
      const char = model.chars[i] ?? ""
      const active = model.focused === i
      const gap = groupEvery > 0 && i > 0 && i % groupEvery === 0
      const glyphs = glyphOf(i, char)
      const showCaret = active && !char && !disabled

      return h.div
        .key(`cell-${i}`)
        .attr("class", `relative h-12 ${fill ? "min-w-0 flex-1" : "w-10"} ${gap ? "ml-3" : ""}`)
        .children(
          h.input
            .key("input")
            .value(char)
            .attrs({
              "data-otp-cell": String(i),
              type: "text",
              inputmode: mode === "numeric" ? "numeric" : "text",
              autocomplete: i === 0 ? "one-time-code" : "off",
              autocorrect: "off",
              autocapitalize: "off",
              spellcheck: "false",
              disabled: disabled ? "" : undefined,
              "aria-label": `${label}, character ${i + 1} of ${length}`,
              "aria-invalid": error ? "true" : undefined,
              "aria-describedby": hasStatus ? statusId : undefined
            })
            .attr(
              "class",
              `h-12 ${fill ? "w-full" : "w-10"} rounded-lg border-2 text-center text-[0.9375rem] text-transparent caret-transparent outline-none transition-[background-color,border-color,box-shadow] duration-fast selection:bg-transparent focus-visible:outline-none disabled:opacity-50 ${
                error
                  ? "border-destructive bg-card"
                  : success
                  ? "border-[var(--success,oklch(0.63_0.15_155))] bg-card"
                  : active
                  ? "border-ring bg-card"
                  : char
                  ? "border-border bg-card"
                  : "border-border bg-muted shadow-inner"
              }`
            ),
          h.span
            .key("overlay")
            .attr("aria-hidden", "true")
            .attr("class", "pointer-events-none absolute inset-0 grid place-items-center")
            .children(
              glyphs.map(({ glyph, present }) => {
                const options = {
                  initial: reduced ? (false as const) : { opacity: 0, scale: 0.97, y: 10, filter: "blur(6px)" },
                  animate: { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" },
                  exit: reduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.98, y: -6, filter: "blur(3px)" },
                  transition: enter,
                  initialOnMount: glyph.skipEntrance ? false : true
                }
                return Presence(h as any, {
                  key: `${uid}-glyph-${i}-${glyph.id}`,
                  props: presence({ present, ...options }),
                  onEmit: { ExitComplete: exitDone(i, glyph.id) },
                  view: (p: any) =>
                    p
                      .element(
                        h.span.attr(
                          "class",
                          `col-start-1 row-start-1 font-mono text-[0.9375rem] tabular-nums text-foreground${
                            present ? "" : " absolute whitespace-nowrap"
                          }`
                        )
                      )
                      ?.children(glyph.char)
                } as any)
              }) as any,
              showCaret
                ? h.span
                  .key("caret")
                  .attr("class", "col-start-1 row-start-1 block h-[1.0625rem] w-[0.0938rem] rounded-[0.0625rem] bg-foreground")
                  .style(freeze(uid, `caret-${i}`, () => ({ opacity: "1" })))
                  .onMount(Caret({ still: reduced }))
                : ""
            )
        )
    }

    // `<AnimatePresence initial={false} mode="wait">`: the old message leaves before the new one enters.
    const statusEntries: Array<{ key: OtpStatus; present: boolean }> = model.shown === status
      ? [{ key: status, present: true }]
      : [{ key: model.shown, present: false }]

    return h.div
      .attr("class", cn(fill ? "flex w-full flex-col" : "inline-flex flex-col", className))
      .onMount(
        Cells({
          length,
          mode,
          disabled,
          seed: h.props.defaultValue,
          clearToken,
          focusToken,
          error,
          focusOnError,
          autoFocus
        })
      )
      .children(
        h.div
          .key("group")
          .attrs({ role: "group", "aria-label": label })
          .attr("class", fill ? "relative flex w-full gap-2" : "relative flex gap-2")
          .style(freeze(uid, "group", () => firstStyle(shake)))
          .onMount(motion(shake))
          .children(Array.from({ length }, (_, i) => cell(i)) as any),
        hasStatus
          ? h.div
            .key("status")
            .attr("aria-hidden", "true")
            .attr("class", "mt-2 grid h-4 text-[0.7188rem] leading-[1rem]")
            .children(
              statusEntries.map(({ key, present }) => {
                const options = {
                  initial: reduced ? { opacity: 0 } : { opacity: 0, y: 3 },
                  animate: { opacity: 1, y: 0 },
                  exit: reduced ? { opacity: 0 } : { opacity: 0, y: -3 },
                  transition: swap,
                  initialOnMount: model.entered ? true : false
                }
                return Presence(h as any, {
                  key: `${uid}-message-${key}`,
                  props: presence({ present, ...options }),
                  onEmit: { ExitComplete: () => OtpMessage.StatusGone() },
                  view: (p: any) =>
                    p
                      .element(h.span.attr("class", `col-start-1 row-start-1 ${toneOf(key)}`))
                      ?.children(messageOf(key))
                } as any)
              }) as any
            )
          : "",
        hasStatus
          ? h.span.key("announce").attrs({ id: statusId, role: "status" }).attr("class", "sr-only").children(message)
          : ""
      )
  }
})

export interface OtpInputOptions<M> {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly length?: number | undefined
  readonly mode?: OtpMode | undefined
  readonly defaultValue?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  readonly onComplete?: ((value: string) => M | undefined) | undefined
  readonly status?: OtpStatus | undefined
  readonly errorMessage?: string | undefined
  readonly successMessage?: string | undefined
  readonly hint?: string | undefined
  readonly label?: string | undefined
  readonly groupEvery?: number | undefined
  readonly disabled?: boolean | undefined
  readonly autoFocus?: boolean | undefined
  readonly focusOnError?: boolean | undefined
  /** The `clear()` of the imperative handle: a new number clears the cells and focuses the first. */
  readonly clearToken?: number | undefined
  /** The `focus()` of the imperative handle: a new number focuses the first cell. */
  readonly focusToken?: number | undefined
  /** Stretch the cells to the width of the container instead of fixed 40px cells. */
  readonly fill?: boolean | undefined
  readonly className?: string | undefined
}

/** One input per character, with a blinking caret, a shake on error and a status line. */
export const OtpInput = <M>(h: Html.H<M>, o: OtpInputOptions<M>) =>
  OtpInputField(h, {
    key: o.key,
    props: {
      uid: h.id("otp-input", o.key),
      length: o.length ?? 6,
      mode: o.mode ?? "numeric",
      defaultValue: o.defaultValue ?? "",
      status: o.status ?? "idle",
      errorMessage: o.errorMessage ?? "",
      successMessage: o.successMessage ?? "",
      hint: o.hint ?? "",
      label: o.label ?? "Verification code",
      groupEvery: o.groupEvery ?? 3,
      disabled: o.disabled ?? false,
      autoFocus: o.autoFocus ?? false,
      focusOnError: o.focusOnError ?? true,
      clearToken: o.clearToken ?? 0,
      focusToken: o.focusToken ?? 0,
      fill: o.fill ?? false,
      className: o.className ?? ""
    },
    onEmit: {
      Changed: ({ value }: { value: string }) => o.onChange?.(value),
      Completed: ({ value }: { value: string }) => o.onComplete?.(value)
    }
  } as any)

export { OtpMessage as OtpInputMessage }


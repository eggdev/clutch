// Shared by the Developer tools blocks (api-keys, webhooks, integrations,
// env-variables, domain-verify, webhook-tester): lucide icons the shared icon
// set lacks, status pills, monospace tags and code rows, a copy button with a
// "Copied" state, relative times against one fixed sample clock, a segmented
// radio group, and the crypto the blocks run for real (SHA-256, HMAC-SHA-256
// and random secrets from `crypto.getRandomValues`).
import { Effect, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Check, Copy, Icon, define } from "@/lib/icons"
import { cn } from "@/lib/utils"
import CircleXNode from "lucide/dist/esm/icons/circle-x.js"
import ClockNode from "lucide/dist/esm/icons/clock.js"
import KeyRoundNode from "lucide/dist/esm/icons/key-round.js"
import PenLineNode from "lucide/dist/esm/icons/pen-line.js"
import RotateCwNode from "lucide/dist/esm/icons/rotate-cw.js"
import SendNode from "lucide/dist/esm/icons/send.js"
import SettingsNode from "lucide/dist/esm/icons/settings.js"

export const CircleXIcon = define("circle-x", CircleXNode)
export const ClockIcon = define("clock", ClockNode)
export const KeyRoundIcon = define("key-round", KeyRoundNode)
export const PenLineIcon = define("pen-line", PenLineNode)
export const RotateCwIcon = define("rotate-cw", RotateCwNode)
export const SendIcon = define("send", SendNode)
export const SettingsIcon = define("settings", SettingsNode)

// ----- Time -------------------------------------------------------------------
//
// The samples all live on one clock, so "Used today" and "4 hours ago" mean the
// same in every block and every run: 11 Nov 2026, 14:40 UTC.

export const SAMPLE_NOW = Date.UTC(2026, 10, 11, 14, 40, 0)
const MINUTE = 60_000
const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

export const ago = (parts: { readonly days?: number; readonly hours?: number; readonly minutes?: number }): number =>
  SAMPLE_NOW - (parts.days ?? 0) * DAY - (parts.hours ?? 0) * HOUR - (parts.minutes ?? 0) * MINUTE

const plural = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? "" : "s"}`

/** "just now", "12 minutes ago", "4 hours ago", "yesterday", "3 days ago", "2 weeks ago", "1 month ago". */
export const relativeTime = (then: number, now: number = SAMPLE_NOW): string => {
  const span = Math.max(0, now - then)
  if (span < MINUTE) return "just now"
  if (span < HOUR) return `${plural(Math.floor(span / MINUTE), "minute")} ago`
  if (span < DAY) return `${plural(Math.floor(span / HOUR), "hour")} ago`
  const days = Math.floor(span / DAY)
  if (days === 1) return "yesterday"
  if (days < 14) return `${plural(days, "day")} ago`
  if (days < 30) return `${plural(Math.floor(days / 7), "week")} ago`
  if (days < 365) return `${plural(Math.max(1, Math.floor(days / 30)), "month")} ago`
  return `${plural(Math.floor(days / 365), "year")} ago`
}

/** Whole days between two instants. */
export const daysSince = (then: number, now: number = SAMPLE_NOW): number => Math.max(0, Math.floor((now - then) / DAY))

/** "today", "yesterday", "3 days ago": the tail of "Used today" and "Used 3 days ago". */
export const dayWord = (days: number): string => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`)

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const

/** "4 Aug 2026", in UTC so the sample reads the same everywhere. */
export const formatDay = (ms: number): string => {
  const d = new Date(ms)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

const pad = (n: number): string => String(n).padStart(2, "0")

/** "14:32" or, with seconds, "14:32:09", in UTC. */
export const formatClock = (ms: number, seconds = false): string => {
  const d = new Date(ms)
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}${seconds ? `:${pad(d.getUTCSeconds())}` : ""}`
}

// ----- Status pills, tags and code rows ---------------------------------------

export type Tone = "success" | "warning" | "danger" | "info" | "neutral"

// The theme's success, warning and destructive tokens are dark enough to sit
// behind white text, so a pill on a dark card mixes them toward white for its
// text and keeps the token itself as the tint.
export const toneClass: Record<Tone, string> = {
  success: "bg-success/25 text-[color-mix(in_oklch,var(--success),white_62%)]",
  warning: "bg-warning/20 text-[color-mix(in_oklch,var(--warning),white_42%)]",
  danger: "bg-destructive/45 text-[color-mix(in_oklch,var(--destructive),white_66%)]",
  info: "bg-sky-400/15 text-sky-300",
  neutral: "bg-secondary text-muted-foreground"
}

/** Text-only status color, for a status word beside an icon. */
export const toneText: Record<Tone, string> = {
  success: "text-[color-mix(in_oklch,var(--success),white_62%)]",
  warning: "text-[color-mix(in_oklch,var(--warning),white_42%)]",
  danger: "text-[color-mix(in_oklch,var(--destructive),white_66%)]",
  info: "text-sky-300",
  neutral: "text-muted-foreground"
}

/** A rounded status pill: `Live`, `Healthy`, `2 failing`. The caller chains its children. */
export const StatusPill = <M>(h: Html.H<M>, options: { readonly tone: Tone; readonly className?: string | undefined }) =>
  h.span.attr(
    "class",
    cn(
      "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
      toneClass[options.tone],
      options.className
    )
  )

/** A monospace tag: a scope such as `bookings:read`. */
export const MonoTag = <M>(h: Html.H<M>, options: { readonly className?: string | undefined } = {}) =>
  h.span.attr(
    "class",
    cn("inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-xs text-foreground", options.className)
  )

/**
 * A monospace row for a secret, a record value or a code line, with a copy
 * button at the end. `text` is what the row shows; `copy` is what the button
 * writes to the clipboard (the whole secret behind a masked row).
 */
export const CodeRow = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly text: string
    readonly copy: string
    readonly label: string
    readonly className?: string | undefined
    readonly textClassName?: string | undefined
    readonly labelled?: boolean | undefined
  }
) =>
  h.div
    .attr("class", cn("flex h-10 items-center gap-2 rounded-lg border border-border bg-background pl-3 pr-1.5", options.className))
    .children(
      h.span.attr("class", cn("min-w-0 flex-1 truncate font-mono text-sm text-foreground", options.textClassName)).children(options.text),
      CopyButton(h, { key: options.key, value: options.copy, label: options.label, ...(options.labelled === undefined ? {} : { labelled: options.labelled }) })
    )

// ----- Copy button --------------------------------------------------------------

const CopyMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Done: { run: Schema.Number, ok: Schema.Boolean },
  Reset: { run: Schema.Number }
})

/** `navigator.clipboard`, then the old select-and-copy for pages that may not use it. */
const writeText = async (text: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch {
    // Fall through to the selection route below.
  }
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const area = document.createElement("textarea")
  area.value = text
  area.setAttribute("readonly", "")
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none"
  document.body.append(area)
  area.select()
  const ok = document.execCommand("copy")
  area.remove()
  previous?.focus()
  if (!ok) throw new Error("The browser refused the copy")
}

const WriteClipboard = Command.make(
  "DevtoolsCopyWrite",
  { args: { value: Schema.String, run: Schema.Number } },
  ({ value, run }) =>
    Effect.tryPromise({ try: () => writeText(value), catch: (cause) => cause }).pipe(
      Effect.match({ onSuccess: () => CopyMessage.Done({ run, ok: true }), onFailure: () => CopyMessage.Done({ run, ok: false }) })
    )
)

const ResetCopied = Command.make("DevtoolsCopyReset", { args: { run: Schema.Number } }, ({ run }) =>
  Effect.sleep(1800).pipe(Effect.as(CopyMessage.Reset({ run })))
)

const CopyState = Schema.Literals(["idle", "copied", "failed"])

const CopyButtonState = Html.component({
  name: "DevtoolsCopyButton",
  props: Schema.Struct({ value: Schema.String, label: Schema.String, labelled: Schema.Boolean, className: Schema.String }),
  model: Schema.Struct({ state: CopyState, run: Schema.Number }),
  message: CopyMessage
}).make({
  init: () => ({ state: "idle" as const, run: 0 }),
  update: {
    Pressed: ($) => {
      const run = $.model.run + 1
      return $.evolve({ run }).run(WriteClipboard.make({ value: $.props.value, run }))
    },
    Done: ($, { run, ok }) =>
      run !== $.model.run
        ? $.model
        : $.evolve({ state: ok ? ("copied" as const) : ("failed" as const) }).run(ResetCopied.make({ run })),
    Reset: ($, { run }) => (run === $.model.run ? $.evolve({ state: "idle" as const }) : $.model)
  },
  view: (h, model) => {
    const { label, labelled, className } = h.props
    const copied = model.state === "copied"
    const failed = model.state === "failed"
    return h.button
      .attr("type", "button")
      .attr("aria-label", copied ? `Copied: ${label}` : failed ? `Copy failed: ${label}` : label)
      .attr("data-copy-state", model.state)
      .attr(
        "class",
        cn(
          "inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md text-muted-foreground transition-colors",
          "hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          labelled ? "px-2 text-xs font-medium" : "w-8",
          copied && "text-[color-mix(in_oklch,var(--success),white_62%)]",
          failed && toneText.danger,
          className
        )
      )
      .on("click", CopyMessage.Pressed())
      .children(
        copied ? Icon(h, Check, { size: 14 }) : failed ? Icon(h, CircleXIcon, { size: 14 }) : Icon(h, Copy, { size: 14 }),
        labelled ? h.span.children(copied ? "Copied" : failed ? "Copy failed" : "Copy") : "",
        h.span.attr("role", "status").attr("class", "sr-only").children(copied ? "Copied" : failed ? "Copy failed" : "")
      )
  }
})

export interface CopyButtonOptions {
  /** Tells two buttons in one view apart; unique across the page. */
  readonly key: string
  /** The text to copy. */
  readonly value: string
  /** The accessible name: "Copy secret". */
  readonly label: string
  /** Show "Copy" / "Copied" beside the icon. */
  readonly labelled?: boolean | undefined
  readonly className?: string | undefined
}

/** An icon button that copies `value`, shows a check and "Copied" for a moment, and says so to a screen reader. */
export const CopyButton = <M>(h: Html.H<M>, options: CopyButtonOptions) =>
  CopyButtonState(h, {
    key: options.key,
    props: { value: options.value, label: options.label, labelled: options.labelled === true, className: options.className ?? "" }
  })

// ----- Crypto -------------------------------------------------------------------

const toHex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
const encoder = new TextEncoder()

/** The SHA-256 of a string, as lowercase hex, from `crypto.subtle`. */
export const sha256Hex = (text: string): Effect.Effect<string, unknown> =>
  Effect.tryPromise({
    try: async () => toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)))),
    catch: (cause) => cause
  })

/** The HMAC-SHA-256 of `message` under `secret`, as lowercase hex, from `crypto.subtle`. */
export const hmacSha256Hex = (secret: string, message: string): Effect.Effect<string, unknown> =>
  Effect.tryPromise({
    try: async () => {
      const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
      return toHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message))))
    },
    catch: (cause) => cause
  })

const TOKEN_ALPHABET = "abcdefghijklmnopqrstuvwxyz234567"

/** `length` random characters from a 32-letter alphabet, drawn with `crypto.getRandomValues` (256 divides by 32, so no bias). */
export const randomToken = (length: number): Effect.Effect<string> =>
  Effect.sync(() => {
    const bytes = new Uint8Array(length)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => TOKEN_ALPHABET[b % TOKEN_ALPHABET.length]!).join("")
  })

/** The UTF-8 size of a string in bytes. */
export const byteLength = (text: string): number => encoder.encode(text).length

// ----- Segmented radio group ----------------------------------------------------

export interface SegmentedOption {
  readonly value: string
  readonly label: string
}

/**
 * A pill-shaped radio group on native radio inputs, so the arrow keys, focus
 * and screen readers work as they do for any radio group.
 */
export const Segmented = <M>(
  h: Html.H<M>,
  options: {
    /** Unique across the page: it names the radio group. */
    readonly key: string
    readonly label: string
    readonly value: string
    readonly options: ReadonlyArray<SegmentedOption>
    readonly onChange: (value: string) => M | undefined
    readonly className?: string | undefined
  }
) =>
  h.div
    .key(options.key)
    .attr("role", "radiogroup")
    .attr("aria-label", options.label)
    .attr("class", cn("inline-flex items-center rounded-full", options.className))
    .children(
      options.options.map((option) =>
        h.label
          .key(`${options.key}-${option.value}`)
          .attr(
            "class",
            cn(
              "relative inline-flex h-9 cursor-pointer items-center rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors",
              "hover:text-foreground has-[:checked]:bg-secondary has-[:checked]:text-foreground",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            )
          )
          .children(
            h.input
              .attr("type", "radio")
              .attr("name", options.key)
              .attr("value", option.value)
              .attr("class", "sr-only")
              .checked(option.value === options.value)
              .on("change", () => options.onChange(option.value)),
            option.label
          )
      )
    )

/** Classes that turn the sliding-pill `Tabs` into an underline tab bar. */
export const underlineTabs = {
  list: "h-auto justify-start gap-1 rounded-none border-b border-border bg-transparent p-0",
  trigger:
    "h-9 rounded-none px-3 text-sm font-medium text-muted-foreground data-[state=active]:text-foreground " +
    "[&>div]:inset-x-0 [&>div]:bottom-[-1px] [&>div]:top-auto [&>div]:h-0.5 [&>div]:rounded-none [&>div]:bg-primary [&>div]:shadow-none"
}

/** Focuses the element it is mounted on, as the panel that holds it opens. */
export const FocusOnMount = Mount.make("DevtoolsFocusOnMount", { args: {} }, (node: unknown, _args, changes) =>
  Effect.gen(function*() {
    if (node instanceof HTMLElement) requestAnimationFrame(() => node.focus())
    yield* Stream.runDrain(changes)
    return Component.noop
  })
)

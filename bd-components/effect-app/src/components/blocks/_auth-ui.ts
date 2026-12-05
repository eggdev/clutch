// Shared by the sign-in blocks (login, magic-link, two-factor-setup): the
// lucide icons they need, the brand tile, the "or" divider, a labelled field
// with a reserved error line, email checks with a "did you mean" suggestion,
// and four small mounts (a countdown timer, focus on a heading, copy to the
// clipboard, download a text file).
import { Schema } from "effect"
import type { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Label } from "@/components/ui/label"
import { define, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import ArrowRightNode from "lucide/dist/esm/icons/arrow-right.js"
import Building2Node from "lucide/dist/esm/icons/building-2.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import DownloadNode from "lucide/dist/esm/icons/download.js"
import KeyRoundNode from "lucide/dist/esm/icons/key-round.js"
import MailNode from "lucide/dist/esm/icons/mail.js"
import MailOpenNode from "lucide/dist/esm/icons/mail-open.js"
import ShieldCheckNode from "lucide/dist/esm/icons/shield-check.js"
import SmartphoneNode from "lucide/dist/esm/icons/smartphone.js"
import SproutNode from "lucide/dist/esm/icons/sprout.js"

export const ArrowRightIcon = define("arrow-right", ArrowRightNode)
export const Building2Icon = define("building-2", Building2Node)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const DownloadIcon = define("download", DownloadNode)
export const KeyRoundIcon = define("key-round", KeyRoundNode)
export const MailIcon = define("mail", MailNode)
export const MailOpenIcon = define("mail-open", MailOpenNode)
export const ShieldCheckIcon = define("shield-check", ShieldCheckNode)
export const SmartphoneIcon = define("smartphone", SmartphoneNode)
export const SproutIcon = define("sprout", SproutNode)
export { Icon }

/** The product mark: a green tile with a sprout. */
export const LogoTile = <M>(h: Html.H<M>, className = "size-9") =>
  h.span
    .attr("class", cn("flex shrink-0 items-center justify-center rounded-[10px] bg-green-400/80 text-white", className))
    .attr("aria-hidden", "true")
    .children(Icon(h, SproutIcon, { className: "size-1/2" }))

/** A hairline with a word in the middle: "or". */
export const OrDivider = <M>(h: Html.H<M>, text: string, className?: string) =>
  h.div
    .attr("class", cn("flex items-center gap-4 text-xs text-muted-foreground", className))
    .children(
      h.span.attr("class", "h-px flex-1 bg-border").attr("aria-hidden", "true"),
      text,
      h.span.attr("class", "h-px flex-1 bg-border").attr("aria-hidden", "true")
    )

export interface AuthFieldOptions {
  readonly id: string
  readonly label: string
  /** Shown in muted text after the label, such as "(optional)". */
  readonly note?: string | undefined
  readonly error?: string | undefined
  /** Muted help under the field, replaced by the error while there is one. */
  readonly hint?: string | undefined
  /** Content for the line under the field when there is no error, such as a suggestion to accept. */
  readonly detail?: unknown
  readonly className?: string | undefined
  /** `false` takes the error line out, for a field that has no room to spare. */
  readonly reserve?: boolean | undefined
}

/**
 * A label, the control and a line under it for the error (or a hint). The line
 * keeps its height while empty, so the layout does not jump when an error
 * appears. The caller builds the control and gives it `id`, `aria-invalid`
 * and `aria-describedby` from `fieldProps`.
 */
export const AuthField = <M>(h: Html.H<M>, options: AuthFieldOptions, control: unknown) => {
  const message = options.error ?? options.hint
  return h.div.attr("class", cn("flex flex-col", options.className)).children(
    Label(h, { htmlFor: options.id, className: "mb-2 text-sm font-medium leading-none text-foreground" }).children(
      options.label,
      options.note === undefined ? "" : h.span.attr("class", "ml-1 font-normal text-muted-foreground").children(options.note)
    ),
    control as any,
    options.reserve === false && message === undefined && options.detail === undefined
      ? ""
      : h.p
          .attr(
            "class",
            cn(
              "min-h-5 pt-1.5 text-xs leading-4",
              options.error === undefined ? "text-muted-foreground" : "text-destructive"
            )
          )
          .attr("id", `${options.id}-message`)
          .attr("role", options.error === undefined ? (options.detail === undefined ? undefined : "status") : "alert")
          .children((options.error === undefined && options.detail !== undefined ? options.detail : message ?? "") as any)
  )
}

/** The attributes a control takes from its field. */
export const fieldProps = (id: string, error: string | undefined, hasHint = false): Record<string, string | undefined> => ({
  id,
  "aria-invalid": error === undefined ? undefined : "true",
  "aria-describedby": error !== undefined || hasHint ? `${id}-message` : undefined
})

// ----- Email -------------------------------------------------------------

const KNOWN_DOMAINS = ["gmail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com", "proton.me", "live.com"]

/** Edit distance where swapping two neighbours costs one ("gmial" is one off "gmail"). */
const distance = (a: string, b: string) => {
  const d: Array<Array<number>> = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, d[i - 2]![j - 2]! + 1)
      d[i]![j] = best
    }
  }
  return d[a.length]![b.length]!
}

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

/** What is wrong with an address, or `null` when it can be used. */
export const emailProblem = (value: string): string | null => {
  const text = value.trim()
  if (text === "") return "Enter your work email."
  if (!EMAIL.test(text)) return "Add the @ and the domain, such as name@clinic.org."
  return null
}

/** A corrected address when the domain is a near miss of a common one, else `null`. */
export const suggestEmail = (value: string): string | null => {
  const text = value.trim()
  if (emailProblem(text) !== null) return null
  const at = text.lastIndexOf("@")
  const domain = text.slice(at + 1).toLowerCase()
  if (KNOWN_DOMAINS.includes(domain)) return null
  let best: string | null = null
  let bestDistance = 3
  for (const known of KNOWN_DOMAINS) {
    const away = distance(domain, known)
    if (away < bestDistance) {
      best = known
      bestDistance = away
    }
  }
  return best !== null && bestDistance <= 2 ? `${text.slice(0, at)}@${best}` : null
}

// ----- Mounts ------------------------------------------------------------

/** Sends `message` every `ms` while `on`. */
export const makeTimer = (name: string, message: unknown) =>
  behavior(name, { on: Schema.Boolean, ms: Schema.Number }, ({ args, send }) => {
    if (!args.on) return undefined
    const id = setInterval(() => send(message as never), args.ms)
    return () => clearInterval(id)
  })

/**
 * Moves focus to the element marked `data-step-title` inside the node each
 * time `seq` changes (never on the first render), so a screen reader hears
 * the new step.
 */
export const FocusTitle = behavior("AuthFocusTitle", { seq: Schema.Number }, ({ node, args }) => {
  const seen = node.dataset.titleSeq
  node.dataset.titleSeq = String(args.seq)
  if (seen === undefined || Number(seen) === args.seq) return undefined
  const frame = requestAnimationFrame(() => node.querySelector<HTMLElement>("[data-step-title]")?.focus())
  return () => cancelAnimationFrame(frame)
})

/** Writes `text` to the clipboard each time `seq` changes (not on the first render). */
export const CopyText = behavior("AuthCopyText", { seq: Schema.Number, text: Schema.String }, ({ node, args }) => {
  const seen = node.dataset.copySeq
  node.dataset.copySeq = String(args.seq)
  if (seen === undefined || Number(seen) === args.seq) return undefined
  void navigator.clipboard?.writeText(args.text).catch(() => undefined)
  return undefined
})

/** Saves `text` as a file called `name` each time `seq` changes (not on the first render). */
export const DownloadText = behavior(
  "AuthDownloadText",
  { seq: Schema.Number, name: Schema.String, text: Schema.String },
  ({ node, args }) => {
    const seen = node.dataset.downloadSeq
    node.dataset.downloadSeq = String(args.seq)
    if (seen === undefined || Number(seen) === args.seq) return undefined
    const url = URL.createObjectURL(new Blob([args.text], { type: "text/plain" }))
    const link = document.createElement("a")
    link.href = url
    link.download = args.name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return undefined
  }
)

/** A small deterministic random source (mulberry32), seeded by a string. */
export const seeded = (seed: string) => {
  let a = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    a = Math.imul(a ^ seed.charCodeAt(i), 3432918353)
    a = (a << 13) | (a >>> 19)
  }
  let state = a >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Shared by the Media and motion blocks (media-player, layout-morph,
// exploded-view, semantic-zoom): easing and clock helpers, a numeric tween
// that jumps under reduced motion, a section shell, a keyboard-hint row, an
// icon helper for inline SVG, and a "focus this element when a token
// changes" behavior.
import { animate } from "motion"
import type { Html } from "effect/ui/html"
import { Schema } from "effect"

import { Kbd } from "@/components/ui/kbd"
import { behavior } from "@/components/ui/_ai-shared"
import { reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

// -----------------------------------------------------------------------------
// Math
// -----------------------------------------------------------------------------

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** 0 below `edge0`, 1 above `edge1`, an S curve between. */
export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

// -----------------------------------------------------------------------------
// Data colors
// -----------------------------------------------------------------------------

/**
 * Five accent hues for pictures and bars. The showcase draws these from its
 * chart tokens; this theme's chart tokens are one tonal ramp, so the blocks
 * that need five distinguishable colors take them from here (data colors with
 * no token).
 */
export const dataHues = [
  "oklch(0.77 0.13 245)",
  "oklch(0.79 0.15 150)",
  "oklch(0.74 0.16 45)",
  "oklch(0.74 0.12 290)",
  "oklch(0.77 0.14 350)"
] as const

// -----------------------------------------------------------------------------
// Time
// -----------------------------------------------------------------------------

/** `3:42` */
export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}

/** `3 minutes 42 seconds`, for screen readers. */
export const spokenClock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds))
  const m = Math.floor(whole / 60)
  const s = whole % 60
  return `${m} ${m === 1 ? "minute" : "minutes"} ${s} ${s === 1 ? "second" : "seconds"}`
}

// -----------------------------------------------------------------------------
// Motion
// -----------------------------------------------------------------------------

/** The curves the showcase uses: a strong ease-out for entrances and a gentle ease-in-out for flights. */
export const easeOut = [0.23, 1, 0.32, 1] as const
export const easeInOut = [0.4, 0, 0.2, 1] as const

/** The spring the showcase gives a shared-layout move. */
export const layoutSpring = { type: "spring" as const, stiffness: 350, damping: 32 }

export interface Tween {
  readonly stop: () => void
}

/**
 * Runs `onUpdate(t)` with `t` from 0 to 1 and then `onComplete`. Under
 * reduced motion it jumps: `onUpdate(1)` and `onComplete()` run at once.
 */
export const tween = (options: {
  readonly duration: number
  readonly ease?: ReadonlyArray<number> | "linear" | "easeOut" | "easeInOut"
  readonly onUpdate: (t: number) => void
  readonly onComplete?: () => void
}): Tween => {
  if (reducedMotion() || options.duration <= 0) {
    options.onUpdate(1)
    options.onComplete?.()
    return { stop: () => undefined }
  }
  const controls = animate(0, 1, {
    duration: options.duration,
    ease: (options.ease ?? easeInOut) as never,
    onUpdate: options.onUpdate,
    onComplete: options.onComplete
  } as never)
  return { stop: () => controls.stop() }
}

/** Scrolls a container, smoothly unless the user asked for less motion. */
export const scrollContainerTo = (node: HTMLElement, top: number) =>
  node.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" })

// -----------------------------------------------------------------------------
// Markup
// -----------------------------------------------------------------------------

/** The rounded card every block of the showcase sits in. */
export const Shell = <M>(h: Html.H<M>, options: { readonly labelledBy: string; readonly className?: string }) =>
  h.section
    .attr(
      "class",
      cn(
        "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm",
        options.className
      )
    )
    .attr("aria-labelledby", options.labelledBy)

export interface IconPath {
  readonly d: string
  readonly strokeWidth?: string
  readonly fill?: string
}

/** A small inline icon: `paths` drawn in a `size` by `size` box with the given view box. */
export const Glyph = <M>(
  h: Html.H<M>,
  options: {
    readonly viewBox: string
    readonly paths: ReadonlyArray<IconPath>
    readonly size?: number
    readonly className?: string
    readonly stroke?: boolean
    readonly strokeWidth?: string
  }
) =>
  h.svg
    .attrs({
      viewBox: options.viewBox,
      width: String(options.size ?? 16),
      height: String(options.size ?? 16),
      fill: "none",
      "aria-hidden": "true",
      focusable: "false",
      stroke: "currentColor",
      "stroke-width": options.strokeWidth ?? "1.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    } as never)
    .attr("class", options.className ?? "size-4")
    .children(
      options.paths.map((p, i) =>
        h.path
          .key(`glyph-${i}`)
          .attrs({
            d: p.d,
            ...(p.strokeWidth === undefined ? {} : { "stroke-width": p.strokeWidth }),
            ...(p.fill === undefined ? {} : { fill: p.fill })
          } as never)
      )
    )

/** One line of a shortcut list: the keys as chips, then what they do. */
export const KeyHint = <M>(h: Html.H<M>, keys: ReadonlyArray<string>, label: string) =>
  h.li.key(`hint-${label}`).class("flex items-center gap-1.5").children(
    h.span.class("flex gap-0.5").children(keys.map((k) => Kbd(h).key(`k-${k}`).children(k))),
    label
  )

// -----------------------------------------------------------------------------
// Focus
// -----------------------------------------------------------------------------

/**
 * Focuses the first element under the node that matches `selector` each time
 * `token` changes (not on the first render). Lets the model ask for focus
 * after it moved something.
 */
export const FocusWhen = behavior(
  "MotionKitFocusWhen",
  { token: Schema.Number, selector: Schema.String },
  ({ node, args }) => {
    let seen = args.token
    const cleanup = () => undefined
    cleanup.update = (next: typeof args) => {
      if (next.token === seen) return
      seen = next.token
      requestAnimationFrame(() => node.querySelector<HTMLElement>(next.selector)?.focus({ preventScroll: false }))
    }
    return cleanup
  },
  { restart: "update" }
)

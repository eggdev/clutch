import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// LoadingState: pixel-grid loader for long-running work, with a shimmering
// label and a live elapsed timer in mono tabular figures.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// Variants: Drive (square cells, chevron wavefront), Dots (same, circular
// cells), Orbit (a comet lapping the grid perimeter). Reduced motion freezes
// the grid to its dim state; the timer still ticks.

const chevron = Array.from({ length: 9 }, (_, i) => {
  const r = Math.floor(i / 3)
  const c = i % 3
  return (c + Math.abs(r - 1)) * 90
})

const ORBIT_ORDER = [0, 1, 2, 5, 8, 7, 6, 3]
const orbit = Array.from({ length: 9 }, (_, i) => {
  const k = ORBIT_ORDER.indexOf(i)
  return k === -1 ? null : k * 110
})

const PATTERNS: Record<string, { delays: ReadonlyArray<number | null>; dur: number; round: boolean }> = {
  Drive: { delays: chevron, dur: 650, round: false },
  Dots: { delays: chevron, dur: 650, round: true },
  Orbit: { delays: orbit, dur: 950, round: false }
}

const css = `
@keyframes bui-pixel-on { 0%, 100% { opacity: 0.15; } 40% { opacity: 1; } }
@keyframes bui-shimmer-text { to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) {
  .bui-pixel { animation: none !important; }
}
`

// The original puts these keyframes in a `<style>` inside the component. Effect UI
// has no `<style>` element, so a mount adds them to `<head>` once, under a fixed
// id. The rules are the same, so the pixels are too.
const keyframesId = "bui-loading-state-keyframes"
const Keyframes = Mount.make("LoadingStateKeyframes", {}, () =>
  Effect.sync(() => {
    if (typeof document === "undefined" || document.getElementById(keyframesId) !== null) return Component.noop
    const style = document.createElement("style")
    style.id = keyframesId
    style.textContent = css
    document.head.append(style)
    return Component.noop
  })
)

// Each tenth of a second is one tick of the elapsed counter.
const Ticker = Mount.makeStream("LoadingStateTicker", {}, () => Stream.tick("100 millis"))

const TickMessage = UiSchema.TaggedEnum({ Ticked: {} })

const formatElapsed = (ds: number): string => {
  const total = ds / 10
  if (total < 60) return `${total.toFixed(1)}s`
  return `${Math.floor(total / 60)}m ${(total % 60).toFixed(1)}s`
}

export const LoadingStateComponent = Html.component({
  name: "LoadingState",
  props: Schema.Struct({
    label: Schema.String,
    variant: Schema.Literals(["Drive", "Dots", "Orbit"]),
    showElapsed: Schema.Boolean,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ ds: Schema.Number }),
  message: TickMessage
}).make({
  init: () => ({ ds: 0 }),
  update: {
    Ticked: ($) => $.evolve({ ds: $.model.ds + 1 })
  },
  view: (h, model) => {
    const { label, variant, showElapsed, className } = h.props
    const { delays, dur, round } = PATTERNS[variant] ?? PATTERNS.Drive!
    return h.div
      .attr("role", "status")
      .attr("aria-live", "polite")
      .attr("class", cn("flex w-fit items-center gap-2.5", className))
      .children(
        h.span
          .attr("aria-hidden", "true")
          .attr("class", "grid grid-cols-[repeat(3,0.25rem)] gap-[0.0938rem]")
          .children(
            delays.map((d, i) =>
              h.span
                .key(String(i))
                .attr("class", cn("bui-pixel size-[0.25rem] bg-foreground", round ? "rounded-full" : "rounded-[0.0625rem]"))
                .style({
                  opacity: d === null ? "0.07" : "0.15",
                  animation: d === null ? "none" : `bui-pixel-on ${dur}ms ease-in-out ${d}ms infinite`
                })
            )
          ),
        h.span
          .attr("class", "bg-clip-text text-[0.8125rem] font-medium text-transparent")
          .style({
            backgroundImage:
              "linear-gradient(90deg, var(--muted-foreground) 35%, var(--foreground) 50%, var(--muted-foreground) 65%)",
            backgroundSize: "200% 100%",
            animation: "bui-shimmer-text 1.4s linear infinite"
          })
          .children(label),
        showElapsed
          ? h.span
              .attr("class", "font-mono text-[0.75rem] text-muted-foreground tabular-nums")
              .children(formatElapsed(model.ds))
              .onMount(Ticker({}).pipe(Mount.map(() => TickMessage.Ticked())))
          : null
      )
      .onMount(Keyframes({}))
  }
})

export interface LoadingStateOptions {
  readonly label?: string | undefined
  readonly variant?: "Drive" | "Dots" | "Orbit" | undefined
  /** When false, hides the elapsed counter. Default true. */
  readonly showElapsed?: boolean | undefined
  readonly className?: string | undefined
  readonly key?: string | undefined
}

/**
 * ```ts
 * LoadingState(h, { label: "Churning" })
 * LoadingState(h, { label: "Reading files", variant: "Orbit" })
 * ```
 */
const LoadingState = <M>(h: Html.H<M>, options: LoadingStateOptions = {}) =>
  LoadingStateComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      label: options.label ?? "Churning",
      variant: options.variant ?? "Drive",
      showElapsed: options.showElapsed ?? true,
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

export { LoadingState }

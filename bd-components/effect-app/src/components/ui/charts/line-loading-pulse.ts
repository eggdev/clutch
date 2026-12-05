import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { ChartMessage } from "./chart-message"
import { type AnyH, type ChartCtx, chartCssVars } from "./chart-context"
import type { ChartPhase } from "./chart-phase"
import { animate, attrsOf } from "./chart-motion"
import { fadeGradientStops, resolveFadeSides, viewportFadeGradientAttrs } from "./fade-edges"
import {
  LINE_LOADING_LOOP_PAUSE_MS,
  LINE_LOADING_PULSE_CYCLE_S,
  LINE_LOADING_PULSE_EASE
} from "./line-loading-timing"

const CLIP_PADDING = 10

export type LineLoadingPulseMode = "loop" | "exit" | "enter"

export function resolveLineLoadingPulseMode(phase: ChartPhase): LineLoadingPulseMode | null {
  switch (phase) {
    case "loading":
      return "loop"
    case "exiting":
      return "exit"
    case "revealingLoading":
      return "enter"
    default:
      return null
  }
}

/**
 * `useGrowExitClip`: a progress value 0 -> 1 where the first half grows the
 * clip rect to full width and the second half shrinks it toward the right
 * edge. `loop` runs full cycles with a pause between them; `exit` finishes the
 * current cycle (and reports `LoadingPulseComplete`); `enter` plays the grow
 * half. The progress value survives mode changes, like the React motion value.
 */
const PulseClipMount = Mount.makeStream(
  "ChartLoadingPulseClip",
  { args: { innerWidth: Schema.Number, mode: Schema.String, dataKey: Schema.String } },
  (node: Element, args, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        let progress = 0
        let controls: { stop(): void } | undefined
        let timer: ReturnType<typeof setTimeout> | undefined
        let cancelled = false
        let innerWidth = args.innerWidth
        const write = (p: number) => {
          progress = p
          const full = innerWidth + CLIP_PADDING * 2
          const rightEdge = innerWidth + CLIP_PADDING
          if (p <= 0.5) {
            node.setAttribute("width", String((p / 0.5) * full))
            node.setAttribute("x", String(-CLIP_PADDING))
          } else {
            const shrink = (p - 0.5) / 0.5
            node.setAttribute("width", String((1 - shrink) * full))
            node.setAttribute("x", String(rightEdge - (1 - shrink) * full))
          }
        }
        const run = (to: number, duration: number, onComplete: () => void) => {
          controls?.stop()
          const from = progress
          controls = animate(from, to, {
            duration: Math.max(duration, 0.01),
            ease: [...LINE_LOADING_PULSE_EASE],
            onUpdate: (p: number) => write(p),
            onComplete
          } as never)
        }
        // `onLoadingPulseCycleComplete` hears every finished cycle, a loop's too.
        const cycleDone = () => {
          if (!cancelled && args.dataKey !== "") Queue.offerUnsafe(queue, ChartMessage.PulseCycle({ dataKey: args.dataKey }))
        }
        const send = () => {
          if (cancelled) return
          cycleDone()
          Queue.offerUnsafe(queue, ChartMessage.LoadingPulseComplete())
        }
        const start = (mode: string) => {
          controls?.stop()
          if (timer !== undefined) clearTimeout(timer)
          timer = undefined
          if (innerWidth <= 0) return
          const half = LINE_LOADING_PULSE_CYCLE_S / 2
          if (mode === "loop") {
            const cycle = () => {
              if (cancelled) return
              write(0)
              run(1, LINE_LOADING_PULSE_CYCLE_S, () => {
                if (cancelled) return
                cycleDone()
                timer = setTimeout(cycle, LINE_LOADING_LOOP_PAUSE_MS)
              })
            }
            cycle()
          } else if (mode === "exit") {
            const shrink = (from: number) => run(1, half * ((1 - from) / 0.5), send)
            if (progress < 0.5) run(0.5, half * ((0.5 - progress) / 0.5), () => !cancelled && shrink(0.5))
            else shrink(progress)
          } else if (mode === "enter") {
            write(0)
            run(0.5, half, send)
          }
        }
        let mode = args.mode
        start(mode)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            cancelled = true
            controls?.stop()
            if (timer !== undefined) clearTimeout(timer)
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.mode !== mode || next.innerWidth !== innerWidth) {
              mode = next.mode
              innerWidth = next.innerWidth
              start(mode)
            }
          })
        )
      })
    )
)

export interface LineLoadingPulseStrokeOptions {
  pathD: string
  mode?: LineLoadingPulseMode
  /** Report each finished cycle as `PulseCycle` (the series' `onLoadingPulseCycleComplete`). */
  dataKey?: string | undefined
  stroke?: string
  /** Stroke opacity for the animated segment. Default: 0.5 */
  strokeOpacity?: number
  strokeWidth?: number
  /** Unique id suffix. */
  id: string
}

/** `LineLoadingPulseStroke`: the skeleton line, revealed by a traveling clip. */
export function LineLoadingPulseStroke(h: AnyH, ctx: ChartCtx, options: LineLoadingPulseStrokeOptions) {
  const {
    pathD,
    mode = "loop",
    stroke = chartCssVars.foreground,
    strokeOpacity = 0.5,
    strokeWidth = 2.5,
    id,
    dataKey = ""
  } = options
  const { innerWidth, innerHeight } = ctx
  if (innerWidth <= 0) return null
  const clipPathId = `line-loading-clip-${id}`
  const gradientId = `line-loading-gradient-${id}`
  const fadeStops = fadeGradientStops(resolveFadeSides(true))
  const clipHeight = innerHeight + CLIP_PADDING * 2
  return [
    h.defs.children(
      h.clipPath.attr("id", clipPathId).children(
        h.rect
          .attrs({ height: String(clipHeight), width: "0", x: String(-CLIP_PADDING), y: String(-CLIP_PADDING) })
          .onMount(PulseClipMount({ innerWidth, mode, dataKey }).pipe(Mount.map((m) => m as never)))
      ),
      h.linearGradient
        .attr("id", gradientId)
        .attrs(attrsOf(viewportFadeGradientAttrs(innerWidth)))
        .children(
          fadeStops.map((s) =>
            h.stop.attrs({ offset: String(s.offset), "stop-color": stroke, "stop-opacity": String(s.opacity) })
          )
        )
    ),
    h.path.attrs({
      "clip-path": `url(#${clipPathId})`,
      d: pathD,
      fill: "none",
      opacity: String(strokeOpacity),
      stroke: `url(#${gradientId})`,
      "stroke-linecap": "round",
      "stroke-width": String(strokeWidth)
    })
  ]
}

import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { motionEl } from "@/lib/motion"
import type { AnyH, ChartChild, ChartCtx } from "./chart-context"
import { hmsTimeFmt } from "./chart-formatters"
import { springNumber } from "./chart-motion"

const TICKER_HALF_WIDTH = 50
const FADE_BUFFER = 20

/** Matches TooltipIndicator's spring so the pill and the crosshair line move in lockstep. */
const crosshairSpringConfig = { stiffness: 300, damping: 30 }

function labelFadeOpacity(labelX: number, crosshairX: number | null, isHovering: boolean): number {
  if (!isHovering || crosshairX === null) return 1
  const distance = Math.abs(labelX - crosshairX)
  if (distance < TICKER_HALF_WIDTH) return 0
  if (distance < TICKER_HALF_WIDTH + FADE_BUFFER) return (distance - TICKER_HALF_WIDTH) / FADE_BUFFER
  return 1
}

export interface LiveXAxisProps {
  /** Number of time labels. Default: 5 */
  numTicks?: number
  /** Time formatter. Default: HH:MM:SS */
  formatTime?: (t: number) => string
}

const defaultFormatTime = (t: number) => hmsTimeFmt.format(new Date(t))

/**
 * The pill's `useSpring(pillX)`: the spring belongs to the axis, not to the
 * pill, so it keeps moving (back to 0) while no pill shows, and a new pill
 * flies in from where the spring is. The pill (`[data-live-pill]`) gets
 * `left` from the spring's frames.
 */
const PillSpringMount = Mount.make(
  "LiveXAxisPill",
  { args: { pillX: Schema.Number } },
  (node: HTMLElement, args, changes) =>
    Effect.gen(function*() {
      const apply = (value: number) => {
        const pill = node.querySelector<HTMLElement>(":scope > [data-live-pill]")
        if (pill) pill.style.left = `${value}px`
      }
      const spring = springNumber(args.pillX, crosshairSpringConfig, apply)
      apply(spring.get())
      yield* Effect.addFinalizer(() => Effect.sync(() => spring.destroy()))
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          spring.set(next.pillX)
          apply(spring.get())
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/** Time labels along the bottom edge, and a time pill at the crosshair while hovering. */
export function LiveXAxis(props: LiveXAxisProps = {}): ChartChild {
  return { kind: "LiveXAxis", layer: "clipExcluded", overlay: (h, ctx) => renderLiveXAxis(h, ctx, props) }
}

function renderLiveXAxis(h: AnyH, ctx: ChartCtx, props: LiveXAxisProps) {
  const { numTicks = 5, formatTime = defaultFormatTime } = props
  const { xScale, margin, tooltipData } = ctx

  const domain = xScale.domain() as Date[]
  const startMs = domain[0]?.getTime() ?? 0
  const endMs = domain[1]?.getTime() ?? 0

  const step = (endMs - startMs) / (numTicks - 1)
  const labels = Array.from({ length: numTicks }, (_, i) => {
    const t = startMs + i * step
    const x = (xScale(new Date(t)) ?? 0) + margin.left
    return { x, label: formatTime(t), stableKey: i }
  })

  const isHovering = tooltipData !== null
  const crosshairX = tooltipData ? tooltipData.x + margin.left : null
  const pillLabel = tooltipData ? formatTime((xScale.invert(tooltipData.x) as Date).getTime()) : null
  const pillX = tooltipData ? tooltipData.x + margin.left : 0

  return h.div
    .class("pointer-events-none absolute inset-0")
    .key(`${ctx.id}-live-x-axis`)
    .onMount(PillSpringMount({ pillX }))
    .children(
      labels.map((l) =>
        h.div
          .class("absolute")
          .key(`label-${l.stableKey}`)
          .style({
            left: `${l.x}px`,
            bottom: "12px",
            width: "0px",
            display: "flex",
            justifyContent: "center"
          })
          .children(
            motionEl(h.span.class("whitespace-nowrap text-muted-foreground text-xs"), {
              initial: { opacity: 1 },
              animate: { opacity: labelFadeOpacity(l.x, crosshairX, isHovering) },
              transition: { duration: 0.15, ease: "easeOut" }
            }).children(l.label)
          )
      ),
      isHovering && pillLabel
        ? h.div
            .class("absolute z-50")
            .key("pill")
            .attr("data-live-pill", "")
            .style({ bottom: "4px", transform: "translateX(-50%)" })
            .children(
              h.div
                .class("overflow-hidden rounded-full bg-foreground px-4 py-1 text-background")
                .children(h.span.class("whitespace-nowrap font-medium text-sm").children(pillLabel))
            )
        : null
    )
}

export default LiveXAxis

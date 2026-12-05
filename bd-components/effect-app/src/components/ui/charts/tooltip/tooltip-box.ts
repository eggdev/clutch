import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { motionEl, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { ChartMessage } from "../chart-message"
import { DEFAULT_CHART_CONFIG, type SpringConfig } from "../chart-config-context"
import { chartCssVars, type AnyH } from "../chart-context"
import { animate, springNumber, type SpringNumber } from "../chart-motion"

export interface TooltipBoxOptions {
  /** X position in pixels (relative to container). */
  x: number
  /** Y position in pixels (relative to container). */
  y: number
  /** `x` / `y` at the start of this hover (the element's first position). */
  anchorX: number
  anchorY: number
  /** Whether the tooltip is visible (kept mounted through the exit fade). */
  visible: boolean
  containerWidth: number
  containerHeight: number
  offset?: number
  className?: string | undefined
  children: unknown
  /** Override left / top (bypasses internal calculation). */
  left?: number | undefined
  top?: number | undefined
  flipped?: boolean | undefined
  /** X (container px) that decides which side the panel opens on. Default: `x`. */
  flipX?: number | undefined
  anchorFlipX?: number | undefined
  springConfig?: SpringConfig | undefined
  animate?: boolean | undefined
  /** Fade/scale the panel on show. `false` renders it static: no fade, no scale, removed when `visible` turns false. Default: true */
  entrance?: boolean | undefined
  /** Fade the panel out when `visible` turns false. Requires `entrance`. Default: true */
  exit?: boolean | undefined
  replayOnFlip?: boolean | undefined
  panelStyle?: Record<string, string> | undefined
  backgroundColor?: string | undefined
  /** Flip state reported by the mount (`null` until measured). */
  flip: { flipped: boolean | null; key: number }
}

/**
 * Popover-style panel: the system's radius, a hairline border and its own
 * popover colours, so the tooltip matches each design system's popovers.
 */
export const TOOLTIP_PANEL_CLASS_NAME =
  "relative min-w-40 rounded-lg border border-border text-popover-foreground shadow-sm"

/** Clips content to the panel's inner radius without clipping the edge highlight. */
export const TOOLTIP_PANEL_INNER_CLASS_NAME = "overflow-hidden rounded-[inherit]"

const DEFAULT_TOOLTIP_WIDTH = 180
const DEFAULT_TOOLTIP_HEIGHT = 80

/** Panel position beside the cursor: flips left near the right edge and is clamped vertically inside the container. */
function resolveTooltipTarget({
  x,
  flipX = x,
  y,
  width,
  height,
  offset,
  containerWidth,
  containerHeight
}: {
  x: number
  flipX?: number | undefined
  y: number
  width: number
  height: number
  offset: number
  containerWidth: number
  containerHeight: number
}) {
  const flipped = flipX + width + offset > containerWidth
  return {
    flipped,
    left: flipped ? x - offset - width : x + offset,
    top: Math.max(offset, Math.min(y - height / 2, containerHeight - height - offset))
  }
}

interface BoxSpec {
  present: boolean
  x: number
  y: number
  flipX?: number | undefined
  offset: number
  containerWidth: number
  containerHeight: number
  leftOverride?: number | undefined
  topOverride?: number | undefined
  animate: boolean
  /** Fade the outer element in and out (`entrance`). */
  fade: boolean
  stiffness: number
  damping: number
  /** The first-paint position, for the initial spring values. */
  initialLeft: number
  initialTop: number
  initialFlipped: boolean
}

/**
 * The floating panel's behaviour: measures it, springs `left` / `top` to the
 * target beside the cursor (the first measured position jumps), reports side
 * flips, and fades the outer element in and out. `TooltipBoxExited` goes to
 * the chart once an exit finished, so it can drop the element.
 */
const TooltipBoxMount = Mount.makeStream(
  "ChartTooltipBox",
  { args: { spec: Schema.String } },
  (node: HTMLElement, { spec }, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        let cur = JSON.parse(spec) as BoxSpec
        let width = DEFAULT_TOOLTIP_WIDTH
        let height = DEFAULT_TOOLTIP_HEIGHT
        let hasPositioned = false
        let lastFlipped = cur.initialFlipped
        let opacity: ReturnType<typeof animate> | undefined
        let exitId = 0
        const write = (name: "left" | "top") => (value: number) => {
          node.style[name] = `${value}px`
        }
        const left: SpringNumber = springNumber(cur.initialLeft, { stiffness: cur.stiffness, damping: cur.damping }, write("left"))
        const top: SpringNumber = springNumber(cur.initialTop, { stiffness: cur.stiffness, damping: cur.damping }, write("top"))

        const measure = () => {
          // `entrance={false}` with the springs on: the React box sits where it
          // first showed (its static position only follows when `animate` is
          // false), so nothing moves it here either.
          if (!cur.fade && cur.animate) return
          const w = node.offsetWidth
          const h = node.offsetHeight
          if (w > 0) width = w
          if (h > 0) height = h
          const target = resolveTooltipTarget({
            x: cur.x,
            flipX: cur.flipX,
            y: cur.y,
            width,
            height,
            offset: cur.offset,
            containerWidth: cur.containerWidth,
            containerHeight: cur.containerHeight
          })
          if (target.flipped !== lastFlipped) {
            lastFlipped = target.flipped
            Queue.offerUnsafe(queue, ChartMessage.TooltipBoxFlipped({ flipped: target.flipped }))
          }
          if (!cur.animate) {
            node.style.left = `${target.left}px`
            node.style.top = `${target.top}px`
            return
          }
          const snap = reducedMotion() || !hasPositioned
          hasPositioned = true
          if (cur.leftOverride === undefined) snap ? left.jump(target.left) : left.set(target.left)
          if (cur.topOverride === undefined) snap ? top.jump(target.top) : top.set(target.top)
        }

        const fade = (to: 0 | 1, onDone?: () => void) => {
          opacity?.stop()
          opacity = animate(node, { opacity: to }, { duration: 0.1 } as never)
          if (onDone) opacity.finished.then(onDone, () => undefined)
        }

        measure()
        if (!cur.fade) {
          // `entrance={false}`: nothing to fade, the element only follows the target.
        } else if (cur.present) fade(1)
        else {
          const id = ++exitId
          fade(0, () => id === exitId && Queue.offerUnsafe(queue, ChartMessage.TooltipBoxExited()))
        }

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            opacity?.stop()
            left.destroy()
            top.destroy()
          })
        )

        yield* Stream.runForEach(changes, ({ spec: next }) =>
          Effect.sync(() => {
            const previous = cur
            cur = JSON.parse(next) as BoxSpec
            if (!cur.fade) {
              if (cur.present) measure()
            } else if (cur.present) {
              exitId++
              if (!previous.present) fade(1)
              measure()
            } else if (previous.present) {
              const id = ++exitId
              fade(0, () => id === exitId && Queue.offerUnsafe(queue, ChartMessage.TooltipBoxExited()))
            }
          })
        )
      })
    )
)

/**
 * `TooltipBox`. The element renders the position of the first hover (`anchor`)
 * so a re-render never rewrites what the springs animate; the mount follows
 * `x` / `y` from there.
 */
export function TooltipBox(h: AnyH, options: TooltipBoxOptions) {
  const {
    x,
    y,
    anchorX,
    anchorY,
    visible,
    containerWidth,
    containerHeight,
    offset = 16,
    className = "",
    children,
    left: leftOverride,
    top: topOverride,
    flipped: flippedOverride,
    flipX,
    anchorFlipX,
    springConfig,
    animate: animateProp = true,
    entrance = true,
    exit,
    replayOnFlip = true,
    panelStyle,
    backgroundColor = chartCssVars.tooltipBackground,
    flip
  } = options
  // Without an entrance (or an exit) the box is not kept through a fade-out.
  if (!visible && (exit === false || entrance === false)) return null
  const effectiveSpring = springConfig ?? DEFAULT_CHART_CONFIG.tooltipBoxSpring
  const initialFlipX = anchorFlipX ?? flipX ?? anchorX
  const estimateFlipped = initialFlipX + DEFAULT_TOOLTIP_WIDTH + offset > containerWidth
  const initialTarget = resolveTooltipTarget({
    x: anchorX,
    flipX: anchorFlipX ?? flipX,
    y: anchorY,
    width: DEFAULT_TOOLTIP_WIDTH,
    height: DEFAULT_TOOLTIP_HEIGHT,
    offset,
    containerWidth,
    containerHeight
  })
  const initialLeft = leftOverride ?? (animateProp ? initialTarget.left : anchorX)
  const initialTop = topOverride ?? (animateProp ? initialTarget.top : anchorY)
  const shouldFlipX = flip.flipped ?? estimateFlipped
  const isFlipped = flippedOverride ?? shouldFlipX
  const flipKey = replayOnFlip ? flip.key : 0
  const reduced = reducedMotion()

  const panelClassName = cn(
    TOOLTIP_PANEL_CLASS_NAME,
    panelStyle?.backgroundColor === undefined && backgroundColor === chartCssVars.tooltipBackground && "bg-popover",
    panelStyle?.backdropFilter === undefined && "backdrop-blur-md"
  )
  const panelStyleResolved: Record<string, string> = {
    transformOrigin: isFlipped ? "right top" : "left top",
    ...(panelStyle?.backgroundColor === undefined ? { backgroundColor } : {}),
    ...(panelStyle ?? {})
  }

  const spec: BoxSpec = {
    present: visible,
    x,
    y,
    flipX,
    offset,
    containerWidth,
    containerHeight,
    leftOverride,
    topOverride,
    animate: animateProp,
    fade: entrance,
    stiffness: effectiveSpring.stiffness,
    damping: effectiveSpring.damping,
    initialLeft,
    initialTop,
    initialFlipped: estimateFlipped
  }

  if (!entrance) {
    // Static box: at the cursor first, then at the measured target.
    return h.div
      .attr("class", cn("pointer-events-none absolute z-50", className))
      .style({ left: `${anchorX}px`, top: `${anchorY}px` })
      .onMount(TooltipBoxMount({ spec: JSON.stringify(spec) }).pipe(Mount.map((m) => m as any)))
      .children(
        h.div
          .attr("class", panelClassName)
          .style(panelStyleResolved)
          .children(h.div.class(TOOLTIP_PANEL_INNER_CLASS_NAME).children(children as any))
      )
  }

  const panel = motionEl(
    h.div
      .attr("class", panelClassName)
      .style(panelStyleResolved)
      .key(`panel-${flipKey}`)
      .children(h.div.class(TOOLTIP_PANEL_INNER_CLASS_NAME).children(children as any)),
    {
      initial: reduced ? { opacity: 0 } : { scale: 0.85, opacity: 0, x: isFlipped ? 20 : -20 },
      animate: { scale: 1, opacity: 1, x: 0 },
      transition: { type: "spring", stiffness: 300, damping: 25 }
    }
  )

  return h.div
    .attr("class", cn("pointer-events-none absolute z-50", className))
    .style({ left: `${initialLeft}px`, top: `${initialTop}px`, opacity: "0" })
    .onMount(TooltipBoxMount({ spec: JSON.stringify(spec) }).pipe(Mount.map((m) => m as any)))
    .children(panel)
}

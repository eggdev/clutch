import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { motionEl, Presence, presence, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { DEFAULT_CHART_CONFIG, type SpringConfig } from "../chart-config-context"
import { type AnyH, chartCssVars } from "../chart-context"
import { springNumber } from "../chart-motion"
import { TOOLTIP_PANEL_CLASS_NAME, TOOLTIP_PANEL_INNER_CLASS_NAME } from "./tooltip-box"

export interface CursorTooltipBoxOptions {
  /** Unique across the page: the exit fade is a stateful component. */
  key: string
  /** Whether the tooltip is visible */
  visible: boolean
  /** Gap between the cursor and the panel (px). Default: 16 */
  offset?: number | undefined
  /** Custom class name */
  className?: string | undefined
  /** Tooltip content */
  children: unknown
  /** Fade the panel out when `visible` turns false. Default: true */
  exit?: boolean | undefined
  /** Per-chart override; falls back to the default `tooltipBoxSpring`. */
  springConfig?: SpringConfig | undefined
  /** Inline styles for the inner tooltip panel. */
  panelStyle?: Record<string, string> | undefined
  /** Tooltip panel background color. Default: `var(--chart-tooltip-background, var(--popover))`. */
  backgroundColor?: string | undefined
}

const DEFAULT_TOOLTIP_WIDTH = 180
const DEFAULT_TOOLTIP_HEIGHT = 80

interface FollowSpec {
  visible: boolean
  offset: number
  stiffness: number
  damping: number
}

/**
 * Follows the cursor over the chart container (the wrapper's parent): pointer
 * moves are read by native listeners and written straight into two springs
 * that drive `transform`, so following never re-renders. The panel is placed
 * beside the cursor, flips left near the right edge and is clamped vertically;
 * while hidden the springs jump so it appears at the cursor.
 */
const CursorFollowMount = Mount.make(
  "ChartCursorTooltipFollow",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      // A mount runs before the renderer puts the element in the page.
      for (let i = 0; i < 20 && !node.isConnected; i++) yield* Effect.yieldNow
      const container = node.parentElement
      if (!container) return Component.noop
      let cur = JSON.parse(spec) as FollowSpec
      const pointer = { x: 0, y: 0 }
      const size = { width: DEFAULT_TOOLTIP_WIDTH, height: DEFAULT_TOOLTIP_HEIGHT }
      let x = 0
      let y = 0
      let flipped = false
      const paint = () => {
        node.style.transform = `translateX(${x}px) translateY(${y}px) translateZ(0)`
      }
      const config = () => ({ stiffness: cur.stiffness, damping: cur.damping })
      const sx = springNumber(0, config(), (v) => ((x = v), paint()))
      const sy = springNumber(0, config(), (v) => ((y = v), paint()))
      const panel = () => node.querySelector<HTMLElement>("[data-cursor-panel]")

      const place = () => {
        const { width, height } = size
        const flip = pointer.x + cur.offset + width > container.clientWidth
        const left = flip ? pointer.x - cur.offset - width : pointer.x + cur.offset
        const top = Math.max(cur.offset, Math.min(pointer.y - height / 2, container.clientHeight - height - cur.offset))
        if (reducedMotion() || !cur.visible) {
          sx.jump(left)
          sy.jump(top)
        } else {
          sx.set(left)
          sy.set(top)
        }
        if (flip !== flipped) {
          flipped = flip
          const el = panel()
          if (el) el.style.transformOrigin = flip ? "right center" : "left center"
        }
      }
      const track = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect()
        pointer.x = event.clientX - rect.left
        pointer.y = event.clientY - rect.top
        place()
      }
      const measure = () => {
        const target = panel() ?? node
        const w = target.offsetWidth
        const h = target.offsetHeight
        if (w > 0 && h > 0) {
          size.width = w
          size.height = h
          place()
        }
      }
      const observer = new ResizeObserver(measure)
      observer.observe(node)
      // `pointerover` fires before the hover target's enter handlers, so the
      // panel mounts at the cursor even when entering without a prior move.
      container.addEventListener("pointerover", track, { passive: true })
      container.addEventListener("pointermove", track, { passive: true })
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          observer.disconnect()
          container.removeEventListener("pointerover", track)
          container.removeEventListener("pointermove", track)
          sx.destroy()
          sy.destroy()
        })
      )
      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          cur = JSON.parse(next) as FollowSpec
          measure()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/**
 * Tooltip panel that tracks the cursor across a chart container. Render it as
 * a child of the (relatively positioned) chart container; it fills nothing
 * while hidden. Same panel styling and entrance/exit as `TooltipBox`.
 */
export function CursorTooltipBox(h: AnyH, options: CursorTooltipBoxOptions) {
  const {
    key,
    visible,
    offset = 16,
    exit = true,
    springConfig,
    className,
    children,
    panelStyle,
    backgroundColor = chartCssVars.tooltipBackground
  } = options
  const spring = springConfig ?? DEFAULT_CHART_CONFIG.tooltipBoxSpring
  const reduced = reducedMotion()
  const follow = CursorFollowMount({
    spec: JSON.stringify({ visible, offset, stiffness: spring.stiffness, damping: spring.damping } satisfies FollowSpec)
  })

  const panelStyleResolved: Record<string, string> = {
    transformOrigin: "left center",
    ...(panelStyle?.backgroundColor === undefined ? { backgroundColor } : {}),
    ...(panelStyle ?? {})
  }
  const panel = () =>
    motionEl(
      h.div
        .attr(
          "class",
          cn(
            TOOLTIP_PANEL_CLASS_NAME,
            panelStyle?.backgroundColor === undefined && backgroundColor === chartCssVars.tooltipBackground && "bg-popover",
            panelStyle?.backdropFilter === undefined && "backdrop-blur-md"
          )
        )
        .attr("data-cursor-panel", "")
        .style(panelStyleResolved),
      {
        initial: reduced ? { opacity: 0 } : { scale: 0.85, opacity: 0 },
        animate: { scale: 1, opacity: 1 },
        transition: { type: "spring", stiffness: 300, damping: 25 }
      }
    ).children(h.div.class(TOOLTIP_PANEL_INNER_CLASS_NAME).children(children as never))

  const outer = (content: unknown) =>
    h.div
      .attr("class", cn("pointer-events-none absolute top-0 left-0 z-50", className))
      .style({ transform: "translateX(0px) translateY(0px) translateZ(0)" })
      .onMount(follow.pipe(Mount.map((m) => m as never)))
      .children(content as never)

  if (!exit) return outer(visible ? fadeIn(h, panel()) : null)
  return outer(
    Presence(h, {
      key,
      // The exit finishing is not the owner's business: without a handler the
      // event would reach the owner's `update` as an unknown message.
      onEmit: { ExitComplete: () => undefined },
      props: presence({
        present: visible,
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.1 }
      }),
      view: (p: { element: (b: unknown) => any }) => p.element(h.div)?.children(panel())
    } as never)
  )
}

/** The outer opacity fade of the panel (`initial` 0 to `animate` 1 in 0.1s) when there is no exit. */
function fadeIn(h: AnyH, panel: unknown) {
  return motionEl(h.div.attr("class", ""), { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.1 } }).children(panel as never)
}

export default CursorTooltipBox

import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { motion, motionEl, Presence, presence, reducedMotion } from "@/lib/motion"
import { reactTask } from "@/lib/react-task"
import { ChartMessage } from "../chart-message"
import { type AnyH, type ChartCtx, chartCssVars } from "../chart-context"
import { flat } from "../chart-keys"
import { cn } from "@/lib/utils"

// Fan configuration
const FAN_RADIUS = 50
const FAN_ANGLE = 160

/** Where the markers' hover state lives in `ctx.brush` (the shell's generic per-child state). */
export const MARKERS_STATE_ID = "ChartMarkers"

/** Icon or custom content: a string, or a function building content with the view builder `h`. */
export type MarkerContent = string | ((h: AnyH) => unknown)

export interface ChartMarker {
  /** Date for this marker (will be matched to nearest data point) */
  date: Date
  /** Icon to display in the marker circle */
  icon: MarkerContent
  /** Title shown in tooltip */
  title: string
  /** Optional description */
  description?: string | undefined
  /** Optional custom content for tooltip (overrides title/description) */
  content?: MarkerContent | undefined
  /** Optional color override for the marker circle */
  color?: string | undefined
  /** Click handler (a side effect, not a message) */
  onClick?: (() => void) | undefined
  /** URL to navigate to when clicked */
  href?: string | undefined
  /** Open href in new tab. Default: false */
  target?: "_blank" | "_self" | undefined
}

export interface MarkerGroupProps {
  /** Unique id of this group within the chart (the date key). */
  id: string
  /** X position in pixels */
  x: number
  /** Y position (top of chart area) */
  y: number
  /** Markers at this position */
  markers: ChartMarker[]
  /** Whether this marker group is currently hovered (via chart hover) */
  isActive?: boolean | undefined
  /** Whether the pointer is over this group (the hover state the original keeps in `useState`). */
  isHovered?: boolean | undefined
  /** Size of each marker circle */
  size?: number | undefined
  /** Margin left offset from chart container */
  marginLeft?: number | undefined
  /** Margin top offset from chart container */
  marginTop?: number | undefined
  /** Delay before entrance animation starts */
  animationDelay?: number | undefined
  /** Whether the marker should animate in */
  animate?: boolean | undefined
  /** Height of the vertical guide line below the marker */
  lineHeight?: number | undefined
  /** Whether to show the vertical guide line. Default: true */
  showLine?: boolean | undefined
  /** Force the marker fan to open even when the user isn't hovering this group directly. */
  forceOpen?: boolean | undefined
  /** Make the icon `foreignObject` fill the entire circle (no 4px inset). */
  iconFill?: boolean | undefined
  /** Override the marker circle's stroke color. */
  borderColor?: string | undefined
  /** Marker circle stroke width in px. Default 1.5. */
  borderWidth?: number | undefined
  /** Cap the number of markers rendered in the fan-out arc. */
  maxFanned?: number | undefined
  /** Fade this marker group when another cluster has focus. */
  isMuted?: boolean | undefined
}

// Entrance + fanned + muted variants (`fanned` shrinks and dims the collapsed
// marker while its siblings fly out in the portal; `muted` fades non-active
// clusters).
const markerEntranceVariants = {
  hidden: { scale: 0.85, opacity: 0, filter: "blur(0.125rem)" },
  visible: { scale: 1, opacity: 1, filter: "blur(0rem)" },
  fanned: { scale: 0.6, opacity: 0, filter: "blur(0.125rem)" },
  muted: { scale: 1, opacity: 0.4, filter: "blur(0rem)" }
} as const

/** Content of a marker: a string is text, a function builds vdom. */
export const markerContent = (h: AnyH, content: MarkerContent | undefined): unknown =>
  typeof content === "function" ? content(h) : (content ?? null)

/**
 * The pointer over a marker group (or its fan portal): the original's
 * `onMouseEnter` / `onMouseLeave` / `onMouseMove`. Entering hides the chart's
 * crosshair and records the hovered group in `ctx.brush`; moving stops the
 * chart's pointer handler from seeing the mouse.
 */
const MarkerHoverMount = Mount.makeStream(
  "ChartMarkerHover",
  { args: { id: Schema.String } },
  (node: Element, args, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        let current = args
        const send = (m: ChartMessage) => Queue.offerUnsafe(queue, m)
        // The state these set renders a task later, in order, as in React (`reactTask`).
        const onEnter = (event: Event) => {
          event.stopPropagation()
          const id = current.id
          reactTask(() => {
            send(ChartMessage.Pointer({ kind: "leave", x: 0 }))
            send(ChartMessage.BrushUpdated({ id: MARKERS_STATE_ID, state: { hovered: id }, selections: [] }))
          })
        }
        const onLeave = (event: Event) => {
          event.stopPropagation()
          reactTask(() => send(ChartMessage.BrushUpdated({ id: MARKERS_STATE_ID, state: { hovered: null }, selections: [] })))
        }
        const onMove = (event: Event) => event.stopPropagation()
        // A fanned marker's `href` / `onClick` (the original's `handleClick`), delegated from the portal.
        const onClick = (event: Event) => {
          const target = (event.target as Element | null)?.closest<HTMLElement>("[data-marker-key]")
          if (!target) return
          event.stopPropagation()
          const handler = clickHandlers.get(target.dataset.markerKey ?? "")
          if (handler) handler()
          else if (target.dataset.href) {
            if (target.dataset.target === "_blank") window.open(target.dataset.href, "_blank", "noopener,noreferrer")
            else window.location.href = target.dataset.href
          }
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("mouseenter", onEnter)
            node.addEventListener("mouseleave", onLeave)
            node.addEventListener("mousemove", onMove)
            node.addEventListener("click", onClick)
          }),
          () =>
            Effect.sync(() => {
              node.removeEventListener("mouseenter", onEnter)
              node.removeEventListener("mouseleave", onLeave)
              node.removeEventListener("mousemove", onMove)
              node.removeEventListener("click", onClick)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            current = next
          })
        )
      })
    )
)

/** `onClick` functions by marker id (mount args are data; the handler is read at click time). */
const clickHandlers = new Map<string, () => void>()

function markerCircle(
  h: AnyH,
  options: {
    icon: MarkerContent
    size: number
    color?: string | undefined
    iconFill?: boolean | undefined
    borderColor?: string | undefined
    borderWidth?: number | undefined
  }
) {
  const { icon, size, color, iconFill = false, borderColor, borderWidth = 1.5 } = options
  const inset = iconFill ? 0 : 4
  return h.g.children(
    h.circle.attrs({ cx: "0", cy: "2", fill: "black", opacity: "0.15", r: String(size / 2) }),
    h.circle.attrs({
      cx: "0",
      cy: "0",
      fill: color || chartCssVars.markerBackground,
      r: String(size / 2),
      stroke: borderColor ?? chartCssVars.markerBorder,
      "stroke-width": String(borderWidth)
    }),
    h
      .el("foreignObject")
      .attrs({
        height: String(size - inset * 2),
        width: String(size - inset * 2),
        x: String(-size / 2 + inset),
        y: String(-size / 2 + inset)
      })
      .children(
        h.div
          .attr(
            "style",
            `width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: ${chartCssVars.markerForeground}; font-size: ${size * 0.5}px; overflow: hidden; border-radius: 50%;`
          )
          .children(markerContent(h, icon) as never)
      )
  )
}

function fanPosition(index: number, total: number) {
  const startAngle = -90 - FAN_ANGLE / 2
  const angleStep = total > 1 ? FAN_ANGLE / (total - 1) : 0
  const radians = ((startAngle + index * angleStep) * Math.PI) / 180
  return { x: Math.cos(radians) * FAN_RADIUS, y: Math.sin(radians) * FAN_RADIUS }
}

// A `Presence` that starts absent never shows once `present` turns true (its
// view renders nothing, so the renderer has no anchor to patch). Each hover
// therefore mounts a fresh keyed `Presence` that starts present; the old one
// finishes its exit animation and is replaced on the next hover.
const fanEpoch = new Map<string, number>()
const fanLast = new Map<string, boolean>()
const nextFanEpoch = (instance: string, fanning: boolean): number => {
  if (fanning && !(fanLast.get(instance) ?? false)) fanEpoch.set(instance, (fanEpoch.get(instance) ?? 0) + 1)
  fanLast.set(instance, fanning)
  return fanEpoch.get(instance) ?? 0
}

const shouldFanOf = (props: MarkerGroupProps) => ((props.isHovered ?? false) || (props.forceOpen ?? false)) && props.markers.length > 1

/** The SVG half of `MarkerGroup`: guide line, marker circle, count badge. */
export function MarkerGroup(h: AnyH, ctx: ChartCtx, props: MarkerGroupProps) {
  const {
    id,
    x,
    y,
    markers,
    isActive = false,
    isHovered = false,
    size = 28,
    animationDelay = 0,
    animate = true,
    lineHeight = 0,
    showLine = true,
    iconFill = false,
    borderColor,
    borderWidth = 1.5,
    isMuted = false
  } = props
  const shouldFan = shouldFanOf(props)
  const hasMultiple = markers.length > 1
  let currentVariant: "fanned" | "muted" | "visible" = "visible"
  if (shouldFan) currentVariant = "fanned"
  else if (isMuted) currentVariant = "muted"

  const initialVariant = animate ? "hidden" : currentVariant
  const guideOpacity = isHovered ? 1 : isActive ? 0 : 0.6
  const spring = { type: "spring", stiffness: 300, damping: 25, delay: animationDelay }
  const instance = `${ctx.id}-marker-${id}`
  const mount = MarkerHoverMount({ id }).pipe(Mount.map((m) => m as never))

  return h.g.attr("transform", `translate(${x}, ${y})`).key(instance).children(
    // Vertical guide line: non-interactive, rendered first (behind the marker)
    showLine && lineHeight > 0
      ? motionEl(
          h.line
            .attrs({
              "stroke-opacity": "0.6",
              stroke: chartCssVars.markerBorder,
              "stroke-dasharray": "4,4",
              "stroke-linecap": "round",
              "stroke-width": "1",
              x1: "0",
              x2: "0",
              y1: String(size / 2 + 4),
              y2: String(lineHeight + Math.abs(y))
            })
            .attr("style", "pointer-events: none;"),
          {
            initial: { strokeOpacity: 0.6 },
            animate: { strokeOpacity: guideOpacity },
            transition: { duration: 0.2, ease: "easeOut" }
          }
        )
      : null,
    // Interactive marker group
    h.g
      .attr("style", "cursor: pointer;")
      .onMount(mount)
      .children(
        motionEl(
          h.g.attrs({ opacity: String(markerEntranceVariants[initialVariant].opacity) }),
          {
            initial: markerEntranceVariants[initialVariant] as never,
            animate: markerEntranceVariants[currentVariant] as never,
            transition: spring as never
          }
        )
          .style({ transformBox: "fill-box", transformOrigin: "50% 50%" } as never)
          .children(
            // Hit area: covers the marker circle with padding for the count badge above
            h.rect.attrs({ fill: "transparent", height: String(size * 1.5), width: String(size * 1.5), x: String(-size * 0.75), y: String(-size) }),
            markerCircle(h, { icon: markers[0]!.icon, size, color: markers[0]?.color, iconFill, borderColor, borderWidth }),
            // Count badge
            Presence(h as never, {
              key: `${instance}-badge`,
              props: presence({
                present: hasMultiple && !shouldFan,
                initial: { scale: 0, opacity: 0 },
                animate: { scale: 1, opacity: 1 },
                exit: { scale: 0, opacity: 0 },
                transition: { type: "spring", stiffness: 400, damping: 20 }
              }),
              view: (p: any) =>
                p
                  .element(h.g.attrs({ opacity: "0" }))
                  ?.attr("style", "opacity:0;transform:scale(0);transform-box:fill-box;transform-origin:50% 50%")
                  .children(
                    h.circle.attrs({ cx: String(size / 2 + 2), cy: String(-size / 2 - 2), r: "9", style: `fill: ${chartCssVars.badgeBackground};` }),
                    h.el("text")
                      .attrs({
                        "dominant-baseline": "central",
                        "font-size": "11",
                        "font-weight": "600",
                        style: `fill: ${chartCssVars.badgeForeground};`,
                        "text-anchor": "middle",
                        x: String(size / 2 + 2),
                        y: String(-size / 2 - 2)
                      })
                      .children(String(markers.length))
                  )
            }) as never
          )
      )
  )
}

/** The fan portal of `MarkerGroup`: an HTML layer over the chart that opens while the group is hovered. */
export function MarkerGroupPortal(h: AnyH, ctx: ChartCtx, props: MarkerGroupProps) {
  const {
    id,
    x,
    y,
    markers,
    size = 28,
    marginLeft = 0,
    marginTop = 0,
    iconFill = false,
    borderColor,
    borderWidth = 1.5,
    maxFanned
  } = props
  const shouldFan = shouldFanOf(props)
  const fanned = maxFanned === undefined ? markers : markers.slice(0, maxFanned)
  const instance = `${ctx.id}-marker-${id}`
  const portalX = x + marginLeft
  const portalY = y + marginTop
  const reduced = reducedMotion()
  const mount = MarkerHoverMount({ id }).pipe(Mount.map((m) => m as never))
  const epoch = nextFanEpoch(instance, shouldFan)

  return h.div
    .key(`${instance}-portal`)
    .attr("class", "absolute")
    .attr(
      "style",
      `left: ${portalX - (FAN_RADIUS + size / 2)}px; top: ${portalY - (FAN_RADIUS + size / 2)}px; width: ${FAN_RADIUS * 2 + size}px; height: ${FAN_RADIUS * 2 + size}px; z-index: 100; pointer-events: ${shouldFan ? "auto" : "none"};`
    )
    .onMount(mount)
    .children(
      h.div
        .attr("class", "absolute")
        .attr("style", `left: ${FAN_RADIUS + size / 2}px; top: ${FAN_RADIUS + size / 2}px;`)
        .children(
          flat(epoch === 0 ? [] : [
          fanned.map((marker, index) => {
            const position = fanPosition(index, fanned.length)
            const actionable = !!(marker.onClick || marker.href)
            const key = `${instance}-fan-${epoch}-${marker.title}`
            if (marker.onClick) clickHandlers.set(key, marker.onClick)
            return Presence(h as never, {
              key,
              props: presence({
                present: shouldFan,
                initial: { x: 0, y: 0, scale: 0, opacity: 0 },
                animate: { x: position.x, y: position.y, scale: 1, opacity: 1 },
                exit: { x: 0, y: 0, scale: 0, opacity: 0 },
                transition: reduced ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 22, delay: index * 0.04 },
                style: { width: `${size}px`, height: `${size}px`, left: `${-size / 2}px`, top: `${-size / 2}px` }
              }),
              view: (p: any) =>
                p.element(h.div.attr("class", "absolute"))?.children(
                  (actionable
                    ? h.div.attrs({ "data-marker-key": key, ...(marker.href ? { "data-href": marker.href, "data-target": marker.target ?? "_self" } : {}) }).onMount(
                        motion({
                          whileHover: { scale: 1.15, boxShadow: "0 0.25rem 1.25rem oklch(0 0 0 / 0.25)" },
                          whileTap: { scale: 0.95 },
                          transition: { type: "spring", stiffness: 400, damping: 17 }
                        })
                      )
                    : h.div
                  )
                    .attr(
                      "class",
                      cn(
                        "relative flex h-full w-full items-center justify-center rounded-full shadow-sm",
                        actionable && "cursor-pointer"
                      )
                    )
                    .attr(
                      "style",
                      `background-color: ${marker.color || chartCssVars.markerBackground}; border: ${borderWidth}px solid ${borderColor ?? chartCssVars.markerBorder}; font-size: ${size * 0.5}px; color: ${chartCssVars.markerForeground}; padding: ${iconFill ? 0 : 4}px; overflow: hidden;`
                    )
                    .children(markerContent(h, marker.icon) as never)
                )
            }) as never
          }),
          Presence(h as never, {
            key: `${instance}-center-${epoch}`,
            props: presence({
              present: shouldFan,
              initial: { scale: 0, opacity: 0 },
              animate: { scale: 1, opacity: 0.5 },
              exit: { scale: 0, opacity: 0 },
              transition: { type: "spring", stiffness: 400, damping: 20 },
              style: { width: `${size * 0.5}px`, height: `${size * 0.5}px`, left: `${-size * 0.25}px`, top: `${-size * 0.25}px` }
            }),
            view: (p: any) =>
              p.element(h.div.attr("class", "absolute"))?.children(
                h.div.attr("class", "h-full w-full rounded-full").attr("style", `background-color: ${chartCssVars.markerBorder};`)
              )
          }) as never
          ])
        )
    )
}

export default MarkerGroup

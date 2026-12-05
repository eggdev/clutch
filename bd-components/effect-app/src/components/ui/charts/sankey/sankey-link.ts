import { animate } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { AnyH } from "../chart-context"
import { animateMountProgress } from "../use-mount-progress"
import {
  defaultSankeyColors,
  type NodeOrIndex,
  nodeIndexOf,
  nodeObjectOf,
  type SankeyChild,
  type SankeyCtx,
  type SankeyLayoutLink,
  type SankeyLayoutNode
} from "./sankey-context"

function getDefaultNodeColor(node: SankeyLayoutNode): string {
  const index = node.index ?? 0
  return defaultSankeyColors[index % defaultSankeyColors.length] ?? "var(--chart-1)"
}

export interface SankeyLinkProps {
  /** Stroke color for links (overrides gradient). Default: uses gradient */
  stroke?: string | undefined
  /** Stroke opacity. Default: 0.5 */
  strokeOpacity?: number | undefined
  /** Opacity when another link/node is hovered. Default: 0.1 */
  fadedOpacity?: number | undefined
  /** Use gradient from source to target color. Default: true */
  useGradient?: boolean | undefined
  /** Custom function to get node color (for gradient) */
  getNodeColor?: ((node: SankeyLayoutNode, index: number) => string) | undefined
  /** Custom link color function (overrides gradient) */
  getLinkColor?: ((link: SankeyLayoutLink, index: number) => string) | undefined
  /** Pattern definitions to render in defs (the pattern builders). */
  patterns?: unknown
  /** Return pattern ID for a link, or null/undefined to use gradient/solid color */
  getLinkPattern?: ((link: SankeyLayoutLink, index: number) => string | null | undefined) | undefined
}

/**
 * One link's motion (`AnimatedLink`): the path draws in with the stroke dash
 * (`stroke-dasharray` = its length, `stroke-dashoffset` follows the mount
 * progress after the stagger delay) and its opacity follows the hover state.
 * The element emits only the initial opacity; the mount owns the rest.
 */
const LinkMount = Mount.make(
  "SankeyLink",
  {
    args: {
      d: Schema.String,
      delay: Schema.Number,
      initialOpacity: Schema.Number,
      opacity: Schema.Number,
      replayKey: Schema.String,
      transition: Schema.String
    }
  },
  (node: SVGPathElement, args, changes) =>
    Effect.gen(function*() {
      let cur = args
      let length = 0
      let progress = 0
      let stopProgress: (() => void) | null = null
      let controls: { stop(): void } | undefined

      const apply = () => {
        if (length > 0) node.setAttribute("stroke-dasharray", `${length} ${length}`)
        else node.removeAttribute("stroke-dasharray")
        node.style.strokeDashoffset = String(length * (1 - progress))
      }
      const measure = () => {
        length = node.getTotalLength()
        apply()
      }
      const startProgress = () => {
        stopProgress?.()
        const parsed = JSON.parse(cur.transition) as Record<string, unknown> | null
        stopProgress = animateMountProgress({
          enterTransition: (parsed ?? undefined) as never,
          delaySeconds: cur.delay,
          onUpdate: (p) => {
            progress = p
            apply()
          }
        })
      }
      const fadeTo = (opacity: number) => {
        controls?.stop()
        controls = animate(node, { opacity } as never, { duration: 0.18, ease: "easeOut" } as never)
      }

      node.style.opacity = String(cur.initialOpacity)
      measure()
      startProgress()
      if (cur.opacity !== cur.initialOpacity) fadeTo(cur.opacity)

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          stopProgress?.()
          controls?.stop()
        })
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          const previous = cur
          cur = next
          if (next.d !== previous.d) measure()
          if (next.replayKey !== previous.replayKey) startProgress()
          if (next.opacity !== previous.opacity) fadeTo(next.opacity)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/** The links between nodes, as gradient (or solid / pattern) strokes. */
export function SankeyLink(props: SankeyLinkProps = {}): SankeyChild {
  return { kind: "SankeyLink", render: (h, ctx) => renderLinks(h, ctx, props) }
}

function renderLinks(h: AnyH, ctx: SankeyCtx, props: SankeyLinkProps) {
  const {
    stroke,
    strokeOpacity = 0.5,
    fadedOpacity = 0.1,
    useGradient = true,
    getNodeColor,
    getLinkColor,
    patterns,
    getLinkPattern
  } = props
  const { links, hoveredNodeIndex, hoveredLinkIndex, animationDuration, createPath, revealEpoch, enterTransition } = ctx

  const nodeColor = (node: SankeyLayoutNode): string =>
    getNodeColor ? getNodeColor(node, node.index ?? 0) : getDefaultNodeColor(node)
  const linkColor = (link: SankeyLayoutLink, index: number) =>
    getLinkColor ? getLinkColor(link, index) : stroke || "var(--chart-line-primary, var(--chart-1))"

  const isAnyHovered = hoveredNodeIndex !== null || hoveredLinkIndex !== null

  // Always define a gradient so `url(#...)` never points to a missing id.
  const gradientDefs =
    !useGradient || stroke || getLinkColor
      ? null
      : links.map((link, index) => {
          const sourceNode = nodeObjectOf(link.source as NodeOrIndex)
          const targetNode = nodeObjectOf(link.target as NodeOrIndex)
          const sourceColor = sourceNode ? nodeColor(sourceNode) : "var(--chart-1)"
          const targetColor = targetNode ? nodeColor(targetNode) : "var(--chart-1)"
          const gradientId = `link-gradient-${index}`
          // userSpaceOnUse: a horizontal link's bounding box has zero height
          const x1 = sourceNode?.x1 ?? 0
          const x2 = targetNode?.x0 ?? 100
          return h
            .el("linearGradient")
            .key(gradientId)
            .attrs({ gradientUnits: "userSpaceOnUse", id: gradientId, x1: String(x1), x2: String(x2), y1: "0", y2: "0" })
            .children(
              h.el("stop").attrs({ offset: "0%", "stop-color": sourceColor, "stop-opacity": "1" }),
              h.el("stop").attrs({ offset: "100%", "stop-color": targetColor, "stop-opacity": "1" })
            )
        })

  const transition = JSON.stringify(enterTransition ?? null)

  const elements = links.map((link, index) => {
    const path = createPath(link)
    const linkWidth = link.width ?? 1
    if (!path || path.trim() === "") return null

    const sIdx = nodeIndexOf(link.source as NodeOrIndex)
    const tIdx = nodeIndexOf(link.target as NodeOrIndex)
    const sourceIdx = sIdx ?? (typeof link.source === "number" ? link.source : -1)
    const targetIdx = tIdx ?? (typeof link.target === "number" ? link.target : -1)

    const isHighlighted =
      hoveredLinkIndex === index || hoveredNodeIndex === sourceIdx || hoveredNodeIndex === targetIdx
    const isFaded = isAnyHovered && !isHighlighted
    const targetOpacity = isFaded ? fadedOpacity : isHighlighted ? Math.min(1, strokeOpacity * 1.3) : strokeOpacity

    // Pattern URL, gradient URL, or solid color
    let linkStroke: string
    const patternId = getLinkPattern?.(link, index)
    if (patternId) linkStroke = `url(#${patternId})`
    else if (useGradient && !stroke && !getLinkColor) linkStroke = `url(#link-gradient-${index})`
    else linkStroke = linkColor(link, index)

    // Links animate during the last 80% of total duration, starting at 20%
    const linkStartDelay = animationDuration * 0.2
    const linkAnimDuration = animationDuration * 0.8
    const staggerDelaySeconds = (linkStartDelay + (index / links.length) * linkAnimDuration * 0.4) / 1000

    return h.path
      .key(`link-${sourceIdx}-${targetIdx}-${link.width ?? link.value ?? ""}`)
      .attrs({
        d: path,
        fill: "none",
        opacity: String(strokeOpacity),
        stroke: linkStroke,
        "stroke-width": String(Math.max(1, linkWidth))
      })
      .style({ cursor: "pointer" })
      .on("pointerenter", ctx.msg.LinkHovered({ index }) as never)
      .on("pointerleave", ctx.msg.LinkHovered({ index: null }) as never)
      .onMount(
        LinkMount({
          d: path,
          delay: staggerDelaySeconds,
          initialOpacity: strokeOpacity,
          opacity: targetOpacity,
          replayKey: `${revealEpoch}-${index}`,
          transition
        })
      )
  })

  return h.g
    .attr("class", "sankey-links")
    .children(h.defs.children(patterns as never, gradientDefs as never), elements as never)
}

export default SankeyLink

import type { Transition } from "@/lib/motion"
import type { AnyH } from "../chart-context"
import { intFmt } from "../chart-formatters"
import { transitionWithDelay } from "../motion-utils"
import { anchor } from "../radial-motion"
import { svgMotionEl } from "../svg-motion"
import {
  defaultSankeyColors,
  type NodeOrIndex,
  nodeIndexOf,
  type SankeyChild,
  type SankeyCtx,
  type SankeyLayoutNode
} from "./sankey-context"

export type SankeyLabelOrientation = "horizontal" | "vertical"

export interface SankeyNodeProps {
  /** Fill color for nodes. Default: uses theme colors */
  fill?: string | undefined
  /** Corner radius for nodes. Default: 4 */
  lineCap?: number | undefined
  /** Opacity when another node/link is hovered. Default: 0.4 */
  fadedOpacity?: number | undefined
  /** Show node labels. Default: true */
  showLabels?: boolean | undefined
  /** Show value labels under node names. Default: true */
  showValueLabels?: boolean | undefined
  /**
   * Label reading direction for outside node labels.
   * - "horizontal": labels sit left/right of nodes (default).
   * - "vertical": labels rotate 90deg and read along the node edge.
   */
  labelOrientation?: SankeyLabelOrientation | undefined
  /** Custom node color function */
  getNodeColor?: ((node: SankeyLayoutNode, index: number) => string) | undefined
}

type TextAnchor = "start" | "middle" | "end"

interface NodeLabelLayout {
  x: number
  y: number
  textAnchor: TextAnchor
  dy: string
  textLocalX: number
  rotate: number
  initialX: number
  initialY: number
}

const LABEL_OFFSET = 12
const VALUE_LABEL_GAP = 16

function getNodeLabelLayouts(options: {
  labelOrientation: SankeyLabelOrientation
  isLeftSide: boolean
  x: number
  y: number
  width: number
  height: number
  showValueLabels: boolean
}): { name: NodeLabelLayout; value: NodeLabelLayout | null } {
  const { labelOrientation, isLeftSide, x, y, width, height, showValueLabels } = options
  const centerY = y + height / 2
  const initialX = isLeftSide ? x + 8 : x + width - 8

  if (labelOrientation === "horizontal") {
    const labelX = isLeftSide ? x - LABEL_OFFSET : x + width + LABEL_OFFSET
    const textAnchor: TextAnchor = isLeftSide ? "end" : "start"
    return {
      name: { x: labelX, y: centerY, textAnchor, dy: "0.35em", textLocalX: 0, rotate: 0, initialX, initialY: centerY },
      value: showValueLabels
        ? {
            x: labelX,
            y: centerY + VALUE_LABEL_GAP,
            textAnchor,
            dy: "0.35em",
            textLocalX: 0,
            rotate: 0,
            initialX,
            initialY: centerY + VALUE_LABEL_GAP
          }
        : null
    }
  }

  const labelX = isLeftSide ? x - LABEL_OFFSET : x + width + LABEL_OFFSET
  const rotate = isLeftSide ? -90 : 90
  const halfGap = VALUE_LABEL_GAP / 2
  let nameLocalX = 0
  if (showValueLabels) nameLocalX = isLeftSide ? halfGap : -halfGap
  const valueLocalX = isLeftSide ? -halfGap : halfGap

  return {
    name: {
      x: labelX,
      y: centerY,
      textAnchor: "middle",
      dy: "0.35em",
      textLocalX: nameLocalX,
      rotate,
      initialX,
      initialY: centerY
    },
    value: showValueLabels
      ? {
          x: labelX,
          y: centerY,
          textAnchor: "middle",
          dy: "0.35em",
          textLocalX: valueLocalX,
          rotate,
          initialX,
          initialY: centerY
        }
      : null
  }
}

/** One label: a `motion.g` that fades in from beside its node and carries the `<text>`. */
function nodeLabel(
  h: AnyH,
  options: {
    id: string
    layout: NodeLabelLayout
    opacity: number
    transition: Transition
    className: string
    text: string
  }
) {
  const { id, layout, opacity, transition, className, text } = options
  // The first-paint pose never changes for an element (the mount animates it).
  const initial = anchor(`${id}:initial`, () => ({
    opacity: 0,
    x: layout.initialX,
    y: layout.initialY,
    rotate: layout.rotate
  }))
  return svgMotionEl(h.g.key(id), {
    initial,
    animate: { opacity, x: layout.x, y: layout.y, rotate: layout.rotate },
    transition
  }).children(
    h
      .el("text")
      .attrs({ class: className, dy: layout.dy, "text-anchor": layout.textAnchor, x: String(layout.textLocalX) })
      .children(text)
  )
}

/** The nodes: a bar per node with its name and value labels. */
export function SankeyNode(props: SankeyNodeProps = {}): SankeyChild {
  return { kind: "SankeyNode", render: (h, ctx) => renderNodes(h, ctx, props) }
}

function renderNodes(h: AnyH, ctx: SankeyCtx, props: SankeyNodeProps) {
  const {
    fill,
    lineCap = 4,
    fadedOpacity = 0.4,
    showLabels = true,
    showValueLabels = true,
    labelOrientation = "horizontal",
    getNodeColor: getNodeColorProp
  } = props
  const { nodes, links, margin, width, hoveredNodeIndex, hoveredLinkIndex, animationDuration, enterTransition, revealEpoch } =
    ctx

  const getColor = (node: SankeyLayoutNode, index: number): string => {
    if (fill) return fill
    if (getNodeColorProp) return getNodeColorProp(node, index)
    return defaultSankeyColors[index % defaultSankeyColors.length] ?? "var(--chart-1)"
  }

  // Whether a node is connected to the hovered element
  const isNodeConnected = (nodeIndex: number) => {
    if (hoveredNodeIndex !== null) {
      if (hoveredNodeIndex === nodeIndex) return true
      return links.some((link) => {
        const sIdx = nodeIndexOf(link.source as NodeOrIndex)
        const tIdx = nodeIndexOf(link.target as NodeOrIndex)
        return (
          (sIdx === hoveredNodeIndex && tIdx === nodeIndex) || (tIdx === hoveredNodeIndex && sIdx === nodeIndex)
        )
      })
    }
    if (hoveredLinkIndex !== null) {
      const link = links[hoveredLinkIndex]
      if (!link) return false
      const sIdx = nodeIndexOf(link.source as NodeOrIndex)
      const tIdx = nodeIndexOf(link.target as NodeOrIndex)
      return sIdx === nodeIndex || tIdx === nodeIndex
    }
    return false
  }

  const isAnyHovered = hoveredNodeIndex !== null || hoveredLinkIndex !== null
  const innerWidth = width - margin.left - margin.right

  const elements = nodes.map((node, index) => {
    const nodeX = node.x0 ?? 0
    const nodeY = node.y0 ?? 0
    const nodeWidth = (node.x1 ?? 0) - nodeX
    const nodeHeight = (node.y1 ?? 0) - nodeY

    const isFaded = isAnyHovered && !isNodeConnected(index)
    const isLeftSide = nodeX < innerWidth / 2

    let displayValue = 0
    for (const l of links) {
      const sIdx = nodeIndexOf(l.source as NodeOrIndex)
      const tIdx = nodeIndexOf(l.target as NodeOrIndex)
      if (node.category === "source" && sIdx === index) displayValue += l.value
      else if (node.category !== "source" && tIdx === index) displayValue += l.value
    }

    const nodeAnimDuration = animationDuration * 0.6
    const staggerDelaySec = ((index / nodes.length) * nodeAnimDuration * 0.4) / 1000
    const nameLabelDelaySec = staggerDelaySec + (nodeAnimDuration * 0.6 * 0.3) / 1000
    const valueLabelDelaySec = nameLabelDelaySec + 0.06

    const nodeEnter = transitionWithDelay(enterTransition, staggerDelaySec)
    const nameEnter = transitionWithDelay(enterTransition, nameLabelDelaySec)
    const valueEnter = transitionWithDelay(enterTransition, valueLabelDelaySec)
    const nodeOpacity = isFaded ? fadedOpacity : 1
    const nameOpacity = isFaded ? fadedOpacity : 1
    const valueOpacity = isFaded ? fadedOpacity * 0.8 : 0.6
    const labelLayouts = getNodeLabelLayouts({
      labelOrientation,
      isLeftSide,
      x: nodeX,
      y: nodeY,
      width: nodeWidth,
      height: nodeHeight,
      showValueLabels
    })
    const labelId = (kind: string) => `${ctx.id}:${kind}-${index}-${revealEpoch}`

    return h.g
      .key(`node-${node.name}`)
      .style({ cursor: "pointer" })
      .on("pointerenter", ctx.msg.NodeHovered({ index }) as never)
      .on("pointerleave", ctx.msg.NodeHovered({ index: null }) as never)
      .children(
        svgMotionEl(
          h.rect.key(`node-${index}-${revealEpoch}`).attrs({
            fill: getColor(node, index),
            height: String(nodeHeight),
            rx: String(lineCap),
            ry: String(lineCap),
            width: String(nodeWidth),
            x: String(nodeX),
            y: String(nodeY)
          }),
          {
            initial: { opacity: 0, scaleY: 0 },
            animate: { opacity: nodeOpacity, scaleY: 1 },
            transition: nodeEnter
          }
        ),
        showLabels
          ? [
              nodeLabel(h, {
                id: labelId("name"),
                layout: labelLayouts.name,
                opacity: nameOpacity,
                transition: nameEnter,
                className: "fill-foreground font-medium text-[0.8125rem]",
                text: node.name
              }),
              labelLayouts.value
                ? nodeLabel(h, {
                    id: labelId("value"),
                    layout: labelLayouts.value,
                    opacity: valueOpacity,
                    transition: valueEnter,
                    className: "fill-foreground text-[0.6875rem]",
                    text: `${intFmt(displayValue)} sessions`
                  })
                : null
            ]
          : null
      )
  })

  return h.g.attr("class", "sankey-nodes").children(elements as never)
}

export default SankeyNode

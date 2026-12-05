import type { AnyH } from "../chart-context"
import { intFmt } from "../chart-formatters"
import { TooltipBox } from "../tooltip/tooltip-box"
import { TooltipContent, type TooltipRow } from "../tooltip/tooltip-content"
import type { NodeOrIndex, SankeyChild, SankeyCtx, SankeyLayoutLink, SankeyLayoutNode } from "./sankey-context"

function getNodeName(nodeOrIndex: NodeOrIndex, fallbackIndex: number): string {
  if (typeof nodeOrIndex === "number") return `Node ${nodeOrIndex}`
  return nodeOrIndex.name ?? `Node ${fallbackIndex}`
}

export interface SankeyTooltipProps {
  /** Custom content renderer for node tooltips */
  nodeContent?: ((h: AnyH, props: { node: SankeyLayoutNode; index: number }) => unknown) | undefined
  /** Custom content renderer for link tooltips */
  linkContent?: ((h: AnyH, props: { link: SankeyLayoutLink; index: number }) => unknown) | undefined
  /** Value formatter function */
  formatValue?: ((value: number) => string) | undefined
  /** Custom class name */
  className?: string | undefined
  /** Inline styles merged onto the tooltip panel (e.g. background, backdrop blur). */
  panelStyle?: Record<string, string> | undefined
  /** Fade the panel out when hover ends. Default: true */
  exit?: boolean | undefined
}

/** The tooltip box that follows the pointer over a node or a link. */
export function SankeyTooltip(props: SankeyTooltipProps = {}): SankeyChild {
  return { kind: "SankeyTooltip", overlay: (h, ctx) => renderTooltip(h, ctx, props) }
}

function renderTooltip(h: AnyH, ctx: SankeyCtx, props: SankeyTooltipProps) {
  const { nodeContent, linkContent, formatValue = intFmt, className = "", panelStyle, exit = true } = props
  // The box stays mounted through its fade-out, with the content it last showed.
  if (!ctx.boxMounted) return null
  const visible = ctx.tooltipData !== null
  const shown = ctx.tooltipData ?? ctx.lastTooltip
  const { margin, nodes, links } = ctx

  const anchorPos = ctx.boxAnchor ?? { x: margin.left, y: margin.top }
  const pos = ctx.boxPos ?? anchorPos

  const node = shown?.type === "node" && shown.nodeIndex !== undefined ? nodes[shown.nodeIndex] : undefined
  const link = shown?.type === "link" && shown.linkIndex !== undefined ? links[shown.linkIndex] : undefined

  let body: unknown = null
  if (node && shown?.nodeIndex !== undefined) {
    body = nodeContent
      ? nodeContent(h, { node, index: shown.nodeIndex })
      : TooltipContent(h, {
          rows: [
            { color: "var(--chart-line-primary, var(--chart-1))", label: "Sessions", value: formatValue(node.value ?? 0) }
          ],
          title: node.name
        })
  } else if (link && shown?.linkIndex !== undefined) {
    const index = shown.linkIndex
    if (linkContent) body = linkContent(h, { link, index })
    else {
      const sourceName = getNodeName(link.source as NodeOrIndex, index)
      const targetName = getNodeName(link.target as NodeOrIndex, index)
      const rows: TooltipRow[] = [
        {
          color: "var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))",
          label: "Flow",
          value: formatValue(link.value)
        }
      ]
      body = TooltipContent(h, { rows, title: `${sourceName} → ${targetName}` })
    }
  }

  return TooltipBox(h, {
    anchorX: anchorPos.x,
    anchorY: anchorPos.y,
    children: body,
    className,
    containerHeight: ctx.height,
    containerWidth: ctx.width,
    exit,
    flip: ctx.boxFlip,
    panelStyle,
    visible,
    x: pos.x,
    y: pos.y
  })
}

export default SankeyTooltip

/**
 * Sankey chart types and theme. React shares the chart's state with the
 * nodes, links and tooltip through context (`useSankey`); here a child is a
 * descriptor whose `render` / `overlay` gets the same values as `ctx`.
 */
import type { SankeyGraph, SankeyLink, SankeyNode } from "d3-sankey"
import type { Transition } from "@/lib/motion"
import type { AnyH } from "../chart-context"

export interface Margin {
  top: number
  right: number
  bottom: number
  left: number
}

export interface SankeyNodeDatum {
  name: string
  category?: "source" | "landing" | "outcome"
  [key: string]: unknown
}

export interface SankeyLinkDatum {
  source: number
  target: number
  value: number
  [key: string]: unknown
}

/** What the pointer is over: the index of a node or a link. */
export interface SankeyTooltipData {
  type: "node" | "link"
  nodeIndex?: number | undefined
  linkIndex?: number | undefined
}

export type SankeyLayoutNode = SankeyNode<SankeyNodeDatum, SankeyLinkDatum>
export type SankeyLayoutLink = SankeyLink<SankeyNodeDatum, SankeyLinkDatum>

/** What a sankey child reads from the chart (`useSankey()`). */
export interface SankeyCtx {
  /** Unique per chart instance (for DOM ids and anchors). */
  id: string
  graph: SankeyGraph<SankeyNodeDatum, SankeyLinkDatum>
  nodes: SankeyLayoutNode[]
  links: SankeyLayoutLink[]
  width: number
  height: number
  innerWidth: number
  innerHeight: number
  margin: Margin
  hoveredNodeIndex: number | null
  hoveredLinkIndex: number | null
  tooltipData: SankeyTooltipData | null
  /** The last tooltip, for the box while it fades out. */
  lastTooltip: SankeyTooltipData | null
  /** Pointer position in chart pixels (the tooltip follows it). */
  mousePos: { x: number; y: number } | null
  /** Where the tooltip box sits: the pointer's last position. */
  boxPos: { x: number; y: number } | null
  /** Whether the tooltip box element is mounted (visible or fading out). */
  boxMounted: boolean
  /** The pointer position at the start of this hover (the box's first position). */
  boxAnchor: { x: number; y: number } | null
  boxFlip: { flipped: boolean | null; key: number }
  animationDuration: number
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition: Transition | undefined
  /** Increments when the enter animation should replay. */
  revealEpoch: number
  /** Link path generator. */
  createPath: (link: SankeyLayoutLink) => string
  /** Message constructors, so a child's handlers reach the chart. */
  msg: {
    NodeHovered: (payload: { index: number | null }) => unknown
    LinkHovered: (payload: { index: number | null }) => unknown
  }
}

/** A sankey child: `SankeyLink`, `SankeyNode` (drawn in the plot) or `SankeyTooltip` (an overlay). */
export interface SankeyChild {
  readonly kind: string
  readonly render?: ((h: AnyH, ctx: SankeyCtx, index: number) => unknown) | undefined
  readonly overlay?: ((h: AnyH, ctx: SankeyCtx) => unknown) | undefined
}

// CSS variables for sankey theming
export const sankeyCssVars = {
  background: "var(--chart-background, var(--muted))",
  foreground: "var(--chart-foreground, var(--muted-foreground))",
  nodePrimary: "var(--chart-line-primary, var(--chart-1))",
  nodeSecondary: "var(--chart-line-secondary, var(--chart-2))",
  linkColor: "var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))"
}

/** Default node colours (the chart palette), by node index. */
export const defaultSankeyColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]

/** Index of a link's source / target (d3 replaces the indices with node objects). */
export type NodeOrIndex = SankeyLayoutNode | number

export function nodeIndexOf(nodeOrIndex: NodeOrIndex): number | undefined {
  return typeof nodeOrIndex === "number" ? nodeOrIndex : nodeOrIndex.index
}

export function nodeObjectOf(nodeOrIndex: NodeOrIndex): SankeyLayoutNode | null {
  return typeof nodeOrIndex === "number" ? null : nodeOrIndex
}

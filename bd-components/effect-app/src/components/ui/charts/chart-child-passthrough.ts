/**
 * Child classification helpers (`chart-child-passthrough.ts`).
 *
 * React sorts a chart's children into layers by inspecting `child.type`
 * (`displayName`, `__isChartMarkers`, lazy references, passthrough wrappers).
 * Here a child is a descriptor that already says its layer (`ChartChild.layer`),
 * so there is nothing to unwrap: these helpers flatten nested child lists and
 * answer the same questions by the descriptor's `layer` / `kind`.
 *
 * A wrapper that hides its child (Studio layer toggles) is a function that
 * returns the child or `null`: `visible ? Grid() : null`.
 */
import type { ChartChild, ChartLayer } from "./chart-context"

/** A child slot as written in a chart's `children` array. */
export type ChartChildNode = ChartChild | null | undefined | false | ReadonlyArray<ChartChildNode>

/** Walk chart children, flattening nested arrays (React fragments) and dropping empty slots. */
export function forEachChartChild(children: ChartChildNode, callback: (child: ChartChild, index: number) => void): void {
  let index = 0
  const visit = (nodes: ChartChildNode) => {
    if (Array.isArray(nodes)) {
      for (const node of nodes) visit(node as ChartChildNode)
      return
    }
    if (!nodes) return
    callback(nodes as ChartChild, index)
    index += 1
  }
  visit(children)
}

/** The flattened children as one array. */
export function flattenChartChildren(children: ChartChildNode): ChartChild[] {
  const out: ChartChild[] = []
  forEachChartChild(children, (child) => out.push(child))
  return out
}

/** Markers render after the interaction overlay so they stay clickable. */
export const isPostOverlayComponent = (child: ChartChild): boolean => child.layer === "post"

/** Renders above grid/axes but below series; excluded from grow-clip reveal. */
export const isUnderlayComponent = (child: ChartChild): boolean => child.layer === "underlay"

/** Grid and axes stay visible during series clip reveal (e.g. loading to ready). */
export const isClipExcludedComponent = (child: ChartChild): boolean => child.layer === "clipExcluded"

/** The layer a child draws in. */
export const chartChildLayer = (child: ChartChild): ChartLayer => child.layer

/** Kinds that draw in the clip-excluded layer (`CLIP_EXCLUDED_COMPONENT_NAMES`). */
export const CLIP_EXCLUDED_KINDS: ReadonlySet<string> = new Set([
  "Background",
  "Grid",
  "XAxis",
  "YAxis",
  "BarXAxis",
  "BarYAxis",
  "LiveXAxis",
  "LiveYAxis"
])

/** Kinds that draw in the underlay (`UNDERLAY_COMPONENT_NAMES`). */
export const UNDERLAY_KINDS: ReadonlySet<string> = new Set(["ReferenceArea", "BarColumnTrack", "Weekends", "Deadline"])

/** Groups children by layer, in tree order. */
export function groupChartChildrenByLayer(children: ChartChildNode): Record<ChartLayer, ChartChild[]> {
  const layers: Record<ChartLayer, ChartChild[]> = { defs: [], clipExcluded: [], underlay: [], pre: [], post: [] }
  forEachChartChild(children, (child) => layers[child.layer].push(child))
  return layers
}

import { sankey, sankeyCenter, sankeyLinkHorizontal } from "d3-sankey"
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import type { Transition } from "@/lib/motion"
import { reactTask, reactTaskCommand } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import { flat } from "../chart-keys"
import { parentSize } from "../chart-parent-size"
import { localPointFromSvg } from "../scatter-svg"
import {
  type Margin,
  type SankeyChild,
  type SankeyCtx,
  type SankeyLayoutLink,
  type SankeyLinkDatum,
  type SankeyNodeDatum,
  type SankeyTooltipData
} from "./sankey-context"

export interface SankeyData {
  nodes: SankeyNodeDatum[]
  links: SankeyLinkDatum[]
}

export interface SankeyChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Sankey data with nodes and links */
  data: SankeyData
  /** Chart margins */
  margin?: Partial<Margin> | undefined
  /** Animation duration in milliseconds. Default: 1100 */
  animationDuration?: number | undefined
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition?: Transition | undefined
  /** Signature of motion URL state: triggers enter replay when it changes. */
  revealSignature?: string | undefined
  /** Aspect ratio as "width / height". Default: "2 / 1" */
  aspectRatio?: string | undefined
  /** Node width in pixels. Default: 16 */
  nodeWidth?: number | undefined
  /** Node padding in pixels. Default: 24 */
  nodePadding?: number | undefined
  /** Additional class name for the container */
  className?: string | undefined
  /** Child components (SankeyNode, SankeyLink, SankeyTooltip) */
  children: ReadonlyArray<SankeyChild | null | undefined | false>
  /** Controlled hovered node index (e.g. from ChartLegend). */
  hoveredNodeIndex?: number | null | undefined
  /** The owner's message when node hover changes from the chart surface. */
  onNodeHoverChange?: ((index: number | null) => unknown) | undefined
}

const DEFAULT_MARGIN: Margin = { top: 40, right: 180, bottom: 40, left: 180 }

interface SankeyChartSpec {
  data: SankeyData
  margin: Margin
  animationDuration: number
  enterTransition: Transition | undefined
  revealSignature: string
  aspectRatio: string
  nodeWidth: number
  nodePadding: number
  className: string
  children: ReadonlyArray<SankeyChild | null | undefined | false>
  /** `undefined`: the chart keeps node hover itself. */
  hoveredNodeIndex: number | null | undefined
  id: string
}

/** What the chart reports to its owner (`onEmit`). */
export const SankeyEvents = UiSchema.TaggedEnum({
  /** `onNodeHoverChange`: the node under the pointer changed. */
  NodeHoverChanged: { index: Schema.NullOr(Schema.Number) }
})

const HoverKind = Schema.Literals(["node", "link"])

const SankeyMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  /** The pointer entered or left a node or a link: applied a task later (`HoverApplied`), as React renders it. */
  NodeHovered: { index: Schema.NullOr(Schema.Number) },
  LinkHovered: { index: Schema.NullOr(Schema.Number) },
  HoverApplied: { kind: HoverKind, index: Schema.NullOr(Schema.Number) },
  Moved: { x: Schema.Number, y: Schema.Number },
  Left: {},
  TooltipBoxFlipped: { flipped: Schema.Boolean },
  TooltipBoxExited: {}
})
type SankeyMessage = typeof SankeyMessage.Type

const HoverTask = reactTaskCommand(
  "SankeyHoverTask",
  { kind: HoverKind, index: Schema.NullOr(Schema.Number) },
  ({ kind, index }) => SankeyMessage.HoverApplied({ kind, index })
)

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  hoveredNode: Schema.NullOr(Schema.Number),
  hoveredLink: Schema.NullOr(Schema.Number),
  tooltip: Schema.Any,
  lastTooltip: Schema.Any,
  mousePos: Schema.Any,
  boxPos: Schema.Any,
  boxMounted: Schema.Boolean,
  boxAnchor: Schema.Any,
  flipped: Schema.Any,
  flipKey: Schema.Number
})
type Model = typeof Model.Type

// -----------------------------------------------------------------------------
// Layout: a pure function of the spec and the size
// -----------------------------------------------------------------------------

interface Layout {
  innerWidth: number
  innerHeight: number
  graph: ReturnType<ReturnType<typeof sankey<SankeyNodeDatum, SankeyLinkDatum>>>
  createPath: (link: SankeyLayoutLink) => string
}

const layoutCache = new WeakMap<object, { key: string; out: Layout }>()

function computeLayout(spec: SankeyChartSpec, model: Model): Layout {
  const key = `${model.width}|${model.height}`
  const cached = layoutCache.get(spec)
  if (cached && cached.key === key) return cached.out
  const { margin, nodeWidth, nodePadding, data } = spec
  const innerWidth = model.width - margin.left - margin.right
  const innerHeight = model.height - margin.top - margin.bottom
  const generator = sankey<SankeyNodeDatum, SankeyLinkDatum>()
    .nodeWidth(nodeWidth)
    .nodePadding(nodePadding)
    .nodeAlign(sankeyCenter)
    .extent([
      [0, 0],
      [innerWidth, innerHeight]
    ])
  const graph = generator({
    nodes: data.nodes.map((node) => ({ ...node })),
    links: data.links.map((link) => ({ ...link }))
  })
  const createPath = (link: SankeyLayoutLink) => {
    try {
      return sankeyLinkHorizontal()(link as never) || ""
    } catch {
      return ""
    }
  }
  const out: Layout = { innerWidth, innerHeight, graph, createPath }
  layoutCache.set(spec, { key, out })
  return out
}

/** The reveal epoch per chart: bumped when the motion settings change (the React shell does this during render). */
const epochs = new Map<string, { duration: number; signature: string; epoch: number }>()
function revealEpochOf(spec: SankeyChartSpec): number {
  const entry = epochs.get(spec.id)
  if (!entry) {
    epochs.set(spec.id, { duration: spec.animationDuration, signature: spec.revealSignature, epoch: 1 })
    return 1
  }
  if (entry.duration !== spec.animationDuration || entry.signature !== spec.revealSignature) {
    entry.duration = spec.animationDuration
    entry.signature = spec.revealSignature
    entry.epoch += 1
  }
  return entry.epoch
}

// -----------------------------------------------------------------------------
// Pointer input on the svg: its position in chart pixels, for the tooltip
// -----------------------------------------------------------------------------

const PointerMount = Mount.makeStream(
  "SankeyPointer",
  { args: { enabled: Schema.Boolean } },
  (node: SVGSVGElement, _args, _changes) =>
    Stream.callback<SankeyMessage>(
      Effect.fnUntraced(function*(queue) {
        let raf: number | null = null
        let pending: SankeyMessage | null = null
        const send = (m: SankeyMessage) => Queue.offerUnsafe(queue, m)
        const cancel = () => {
          if (raf !== null) cancelAnimationFrame(raf)
          raf = null
          pending = null
        }
        const onMove = (e: MouseEvent) => {
          const p = localPointFromSvg(node, e.clientX, e.clientY)
          if (!p) return
          pending = SankeyMessage.Moved({ x: p.x, y: p.y })
          if (raf !== null) return
          raf = requestAnimationFrame(() => {
            raf = null
            const next = pending
            pending = null
            if (next) send(next)
          })
        }
        const onLeave = () => {
          cancel()
          // Rendered a task later, in order with the hover messages, as React does.
          reactTask(() => send(SankeyMessage.Left()))
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("mousemove", onMove)
            node.addEventListener("mouseleave", onLeave)
          }),
          () =>
            Effect.sync(() => {
              cancel()
              node.removeEventListener("mousemove", onMove)
              node.removeEventListener("mouseleave", onLeave)
            })
        )
      })
    )
)

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

/** What the pointer is over starts (or ends) a hover; the box mounts once the pointer position is known. */
function hoverPatch(model: Model, tip: SankeyTooltipData | null) {
  if (tip === null) return { tooltip: null }
  const pos = model.mousePos as { x: number; y: number } | null
  return {
    tooltip: tip,
    lastTooltip: tip,
    ...(model.boxMounted || pos === null ? {} : { boxMounted: true, boxAnchor: pos })
  }
}

export const SankeyChartShell = Html.component({
  name: "SankeyChartShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Model,
  message: SankeyMessage,
  events: SankeyEvents
}).make({
  init: () => ({
    width: 0,
    height: 0,
    hoveredNode: null,
    hoveredLink: null,
    tooltip: null,
    lastTooltip: null,
    mousePos: null,
    boxPos: null,
    boxMounted: false,
    boxAnchor: null,
    flipped: null,
    flipKey: 0
  }),
  update: {
    Resized: ($, { width, height }) =>
      $.model.width === width && $.model.height === height ? $.model : $.evolve({ width, height }),

    NodeHovered: ($, { index }) => $.run(HoverTask.make({ kind: "node", index })),

    LinkHovered: ($, { index }) => $.run(HoverTask.make({ kind: "link", index })),

    HoverApplied: ($, { kind, index }) => {
      if (kind === "link") {
        const tip: SankeyTooltipData | null = index === null ? null : { type: "link", linkIndex: index }
        return $.evolve({ hoveredLink: index, ...hoverPatch($.model, tip) })
      }
      const controlled = ($.props.spec as SankeyChartSpec).hoveredNodeIndex !== undefined
      const tip: SankeyTooltipData | null = index === null ? null : { type: "node", nodeIndex: index }
      const next = $.evolve({ ...(controlled ? {} : { hoveredNode: index }), ...hoverPatch($.model, tip) })
      return controlled ? next.emit(SankeyEvents.NodeHoverChanged({ index })) : next
    },

    Moved: ($, { x, y }) => {
      const pos = { x, y }
      const model = $.model
      // A hover that began before the pointer position was known mounts the box here.
      const mount = model.tooltip !== null && !model.boxMounted ? { boxMounted: true, boxAnchor: pos } : {}
      return $.evolve({ mousePos: pos, boxPos: pos, ...mount })
    },

    Left: ($) => {
      const controlled = ($.props.spec as SankeyChartSpec).hoveredNodeIndex !== undefined
      const next = $.evolve({
        ...(controlled ? {} : { hoveredNode: null }),
        hoveredLink: null,
        tooltip: null,
        mousePos: null
      })
      return controlled ? next.emit(SankeyEvents.NodeHoverChanged({ index: null })) : next
    },

    TooltipBoxFlipped: ($, { flipped }) => $.evolve({ flipped, flipKey: $.model.flipKey + 1 }),

    TooltipBoxExited: ($) => {
      if ($.model.tooltip !== null) return $.model
      return $.evolve({ boxMounted: false, lastTooltip: null, boxAnchor: null, flipped: null, flipKey: 0 })
    }
  },

  view: (h, model) => {
    const spec = h.props.spec as SankeyChartSpec
    const hasSize = model.width >= 10 && model.height >= 10
    return h.div
      .attr("class", cn("relative w-full", spec.className))
      .style({ aspectRatio: spec.aspectRatio })
      .children(
        parentSize(h, {
          onSize: (size) => SankeyMessage.Resized({ width: size.width, height: size.height }),
          children: hasSize ? chartBody(h, spec, model) : null
        })
      )
  }
})

function chartBody(h: AnyH, spec: SankeyChartSpec, model: Model) {
  const layout = computeLayout(spec, model)
  const { margin } = spec
  const controlled = spec.hoveredNodeIndex !== undefined
  const ctx: SankeyCtx = {
    id: h.id("sankey", spec.id),
    graph: layout.graph,
    nodes: layout.graph.nodes,
    links: layout.graph.links,
    width: model.width,
    height: model.height,
    innerWidth: layout.innerWidth,
    innerHeight: layout.innerHeight,
    margin,
    hoveredNodeIndex: controlled ? (spec.hoveredNodeIndex ?? null) : model.hoveredNode,
    hoveredLinkIndex: model.hoveredLink,
    tooltipData: model.tooltip as SankeyTooltipData | null,
    lastTooltip: model.lastTooltip as SankeyTooltipData | null,
    mousePos: model.mousePos as { x: number; y: number } | null,
    boxPos: model.boxPos as { x: number; y: number } | null,
    boxMounted: model.boxMounted,
    boxAnchor: model.boxAnchor as { x: number; y: number } | null,
    boxFlip: { flipped: model.flipped as boolean | null, key: model.flipKey },
    animationDuration: spec.animationDuration,
    enterTransition: spec.enterTransition,
    revealEpoch: revealEpochOf(spec),
    createPath: layout.createPath,
    msg: SankeyMessage as never
  }
  const children = spec.children.filter(Boolean) as SankeyChild[]
  const plot = children.flatMap((child, i) => (child.render ? flat(child.render(h, ctx, i)) : []))
  const overlays = children.flatMap((child) => (child.overlay ? flat(child.overlay(h, ctx)) : []))
  return h.div
    .attr("class", "relative h-full w-full")
    .children(
      h.svg
        .attrs({ "aria-hidden": "true", class: "overflow-visible", height: String(model.height), width: String(model.width) })
        .onMount(PointerMount({ enabled: true }).pipe(Mount.map((m) => m as never)))
        .children(h.g.attr("transform", `translate(${margin.left},${margin.top})`).children(plot as never)),
      overlays as never
    )
}

/**
 * `SankeyChart(h, { key, data, children: [SankeyLink(), SankeyNode(), SankeyTooltip()] })`.
 * Node hover is controlled with `hoveredNodeIndex` (and `onNodeHoverChange`
 * returns the owner's message) or kept by the chart.
 */
export function SankeyChart(h: AnyH, props: SankeyChartProps) {
  const spec: SankeyChartSpec = {
    data: props.data,
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    animationDuration: props.animationDuration ?? 1100,
    enterTransition: props.enterTransition,
    revealSignature: props.revealSignature ?? "",
    aspectRatio: props.aspectRatio ?? "2 / 1",
    nodeWidth: props.nodeWidth ?? 16,
    nodePadding: props.nodePadding ?? 24,
    className: props.className ?? "",
    children: props.children,
    hoveredNodeIndex: props.hoveredNodeIndex,
    id: props.key
  }
  const { onNodeHoverChange } = props
  return SankeyChartShell(h, {
    key: props.key,
    props: { spec },
    onEmit: { NodeHoverChanged: ({ index }: { index: number | null }) => onNodeHoverChange?.(index) }
  } as never)
}

export default SankeyChart

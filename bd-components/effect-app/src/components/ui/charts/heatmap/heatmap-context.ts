/**
 * Heatmap context. The React library publishes two contexts: the chart's
 * layout and lifecycle (`HeatmapProvider`), and the hover state shared between
 * the chart and a legend (`HeatmapInteractionProvider`).
 *
 * Here the chart view builds one plain `HeatmapCtx` per render and hands it to
 * each child's `render` / `overlay`. The hover state lives in a small stateful
 * component, `HeatmapInteractionProvider`, whose `view` receives a
 * `HeatmapInteraction`: the hovered cell / legend level / tooltip data, and
 * binders that add the pointer handlers to an element builder (the handlers
 * reach the provider wherever the element is rendered, so a cell inside the
 * chart and a swatch in the legend feed one state).
 */
import { Schema } from "effect"
import { UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import type { Transition } from "@/lib/motion"
import { reactTaskCommand } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import type { AnyH, Margin } from "../chart-context"
import type { ChartPhase, ChartStatus } from "../chart-phase"
import type { scaleLinear, scaleTime } from "../visx-scale"
import { HEATMAP_DEFAULT_LEVEL_COLORS, type HeatmapLevelStyles } from "./heatmap-colors"
import type { HeatmapSeparatorLayout, HeatmapWeekStartDay } from "./heatmap-utils"

type HeatmapTimeScale = ReturnType<typeof scaleTime<number>>
type HeatmapLinearScale = ReturnType<typeof scaleLinear<number>>

export interface HeatmapBin {
  count: number
  bin: number
  date: Date
}

export interface HeatmapColumn {
  bin: number
  bins: HeatmapBin[]
}

export interface HeatmapTooltipData {
  column: number
  row: number
  count: number
  date: Date
  x: number
  y: number
}

/** How cells transition into view after loading or on first mount. */
export type HeatmapRevealMode = "enter" | "fromLoading" | null

// -----------------------------------------------------------------------------
// Interaction state
// -----------------------------------------------------------------------------

const CellArgs = Schema.Struct({
  column: Schema.Number,
  row: Schema.Number,
  count: Schema.Number,
  dateMs: Schema.Number,
  x: Schema.Number,
  y: Schema.Number
})
type CellArgs = typeof CellArgs.Type

/** What a pointer event sets, applied a task later as React renders it. */
const PointerKind = Schema.Literals(["cellEntered", "cellLeft", "legendEntered", "legendLeft", "cleared"])

const InteractionMessage = UiSchema.TaggedEnum({
  /** Pointer events: each is applied a task later (`PointerApplied`), as React renders it. */
  CellEntered: CellArgs.fields,
  CellLeft: {},
  LegendEntered: { level: Schema.Number },
  LegendLeft: {},
  Cleared: {},
  PointerApplied: { kind: PointerKind, cell: Schema.NullOr(CellArgs), level: Schema.Number }
})

const PointerTask = reactTaskCommand(
  "HeatmapPointerTask",
  { kind: PointerKind, cell: Schema.NullOr(CellArgs), level: Schema.Number },
  ({ kind, cell, level }) => InteractionMessage.PointerApplied({ kind, cell, level })
)

const InteractionModel = Schema.Struct({
  hoveredCell: Schema.NullOr(Schema.Struct({ column: Schema.Number, row: Schema.Number })),
  hoveredLegendLevel: Schema.NullOr(Schema.Number),
  tooltip: Schema.NullOr(CellArgs)
})

const InteractionState = Html.component({
  name: "HeatmapInteraction",
  model: InteractionModel,
  message: InteractionMessage
}).make({
  init: () => ({ hoveredCell: null, hoveredLegendLevel: null, tooltip: null }),
  update: {
    CellEntered: ($, cell) => $.run(PointerTask.make({ kind: "cellEntered", cell, level: 0 })),
    CellLeft: ($) => $.run(PointerTask.make({ kind: "cellLeft", cell: null, level: 0 })),
    LegendEntered: ($, { level }) => $.run(PointerTask.make({ kind: "legendEntered", cell: null, level })),
    LegendLeft: ($) => $.run(PointerTask.make({ kind: "legendLeft", cell: null, level: 0 })),
    Cleared: ($) => $.run(PointerTask.make({ kind: "cleared", cell: null, level: 0 })),
    PointerApplied: ($, { kind, cell, level }) => {
      switch (kind) {
        case "cellEntered":
          return cell === null
            ? $.model
            : $.evolve({ hoveredLegendLevel: null, hoveredCell: { column: cell.column, row: cell.row }, tooltip: cell })
        case "cellLeft":
          return $.evolve({ hoveredCell: null, tooltip: null })
        case "legendEntered":
          return $.evolve({ hoveredLegendLevel: level, hoveredCell: null, tooltip: null })
        case "legendLeft":
          return $.evolve({ hoveredLegendLevel: null })
        case "cleared":
          return $.evolve({ hoveredCell: null, hoveredLegendLevel: null, tooltip: null })
      }
    }
  },
  parts: (p, model) => ({
    hoveredCell: model.hoveredCell,
    hoveredLegendLevel: model.hoveredLegendLevel,
    tooltip: model.tooltip,
    /** A cell's pointer handlers. */
    cell: p.part((b: any, cell: CellArgs) =>
      b.on("pointerenter", InteractionMessage.CellEntered(cell)).on("pointerleave", InteractionMessage.CellLeft())
    ),
    /** A legend swatch's pointer handlers. */
    legend: p.part((b: any, level: number) =>
      b.on("pointerenter", InteractionMessage.LegendEntered({ level })).on("pointerleave", InteractionMessage.LegendLeft())
    ),
    /** The element whose pointer-leave clears the whole interaction (the chart surface, or a chart + legend boundary). */
    boundary: p.part((b: any) => b.on("pointerleave", InteractionMessage.Cleared()))
  })
})

type StateParts = Parameters<Parameters<typeof InteractionState>[1]["view"]>[0]

/** What a chart or a legend reads from the provider. */
export interface HeatmapInteraction {
  readonly hoveredCell: { column: number; row: number } | null
  readonly hoveredLegendLevel: number | null
  readonly tooltipData: HeatmapTooltipData | null
  /** Adds the cell's `pointerenter` / `pointerleave` handlers to an element builder. */
  readonly cell: (b: any, cell: Omit<HeatmapTooltipData, "date"> & { date: Date }) => any
  /** Adds a legend swatch's `pointerenter` / `pointerleave` handlers to an element builder. */
  readonly legend: (b: any, level: number) => any
  /** Adds the clearing `pointerleave` to an element builder. */
  readonly boundary: (b: any) => any
}

const toInteraction = (parts: StateParts): HeatmapInteraction => ({
  hoveredCell: parts.hoveredCell,
  hoveredLegendLevel: parts.hoveredLegendLevel,
  tooltipData: parts.tooltip
    ? {
        column: parts.tooltip.column,
        row: parts.tooltip.row,
        count: parts.tooltip.count,
        date: new Date(parts.tooltip.dateMs),
        x: parts.tooltip.x,
        y: parts.tooltip.y
      }
    : null,
  cell: (b, cell) => parts.cell(b, { ...cell, dateMs: cell.date.getTime() } as never),
  legend: (b, level) => parts.legend(b, level as never),
  boundary: (b) => (parts.boundary as any)(b)
})

export interface HeatmapInteractionProviderOptions<C> {
  /** Tells two providers in one view apart (unique across the page). */
  readonly key: string
  readonly view: (interaction: HeatmapInteraction) => C
}

/**
 * `HeatmapInteractionProvider`: holds the hover state for its `view`. Pass the
 * `interaction` to `HeatmapChart` and `HeatmapLegend`, and wrap both in
 * `HeatmapInteractionBoundary` to clear the hover when the pointer leaves
 * both.
 */
export const HeatmapInteractionProvider = <M, C extends View.Content<M, any>>(
  h: Html.H<M>,
  options: HeatmapInteractionProviderOptions<C>
) =>
  InteractionState(h, {
    key: options.key,
    view: (parts: StateParts) => options.view(toInteraction(parts))
  } as never)

/** Clears hover state when the pointer leaves chart + legend. */
export function HeatmapInteractionBoundary(
  h: AnyH,
  options: { interaction: HeatmapInteraction; className?: string | undefined; children: unknown }
) {
  return options.interaction
    .boundary(h.div.class(cn("size-full min-h-0 min-w-0", options.className)))
    .children(options.children as never)
}

// -----------------------------------------------------------------------------
// Chart context
// -----------------------------------------------------------------------------

export interface HeatmapCtx {
  /** Unique across the page: ids and keys derive from it. */
  id: string
  data: HeatmapColumn[]
  width: number
  height: number
  innerWidth: number
  innerHeight: number
  margin: Margin
  binWidth: number
  binHeight: number
  gap: number
  weekStartDay: HeatmapWeekStartDay
  xScale: (columnIndex: number) => number
  yScale: (rowIndex: number) => number
  separatorLayout: HeatmapSeparatorLayout | null
  timeXScale: HeatmapTimeScale
  brushYScale: HeatmapLinearScale
  isReady: boolean
  colorScale: (count: number | null | undefined) => string
  fillScale: (count: number | null | undefined) => string
  levelStyles: HeatmapLevelStyles
  chartStatus: ChartStatus
  chartPhase: ChartPhase
  isLoaded: boolean
  revealEpoch: number
  animationDuration: number
  enterTransition?: Transition | undefined
  enterStaggerScale: number
  animateCells: boolean
  loadingOpacity: number
  showLoadingCells: boolean
  loadingCellMaxOpacity: number
  loadingCellRandomness: number
  revealMode: HeatmapRevealMode
  loadingLabel?: string | undefined
  showLoadingLabel: boolean
  /** Hover state (from the provider). */
  interaction: HeatmapInteraction
  /** The delayed tooltip data the `HeatmapTooltip` shows (`null` when hidden). */
  tooltipDisplay: HeatmapTooltipData | null
  /** `tooltipDisplay` when it last had data (the box fades out showing it). */
  tooltipLast: HeatmapTooltipData | null
  boxMounted: boolean
  boxAnchor: { x: number; y: number } | null
  boxFlip: { flipped: boolean | null; key: number }
  /** The chart's messages (the tooltip box reports `TooltipBoxFlipped` / `TooltipBoxExited`). */
  msg: Record<string, (...args: any[]) => unknown>
}

/** A heatmap child: plot content, an overlay in the chart container, or both. */
export interface HeatmapChild {
  kind: string
  /** Plot content, drawn inside the `<g>` at the plot origin (cells, separator lines). */
  render?: (h: AnyH, ctx: HeatmapCtx, index: number) => unknown
  /** Content in the chart container, outside the svg (axis labels, tooltip). */
  overlay?: (h: AnyH, ctx: HeatmapCtx) => unknown
  /** Read by the chart for layout: a separator's `every` / `groupBy` / `spacing`. */
  /** Read by the shell for the delayed tooltip: the tooltip child's delays. */
  tooltip?: { showDelay: number; hideDelay: number }
  separator?: { every?: number | undefined; groupBy?: "every" | "quarter" | undefined; spacing?: number | undefined }
}

/** @deprecated Use {@link HEATMAP_DEFAULT_LEVEL_COLORS} */
export const heatmapCssVars = {
  empty: HEATMAP_DEFAULT_LEVEL_COLORS[0],
  level1: HEATMAP_DEFAULT_LEVEL_COLORS[1],
  level2: HEATMAP_DEFAULT_LEVEL_COLORS[2],
  level3: HEATMAP_DEFAULT_LEVEL_COLORS[3],
  level4: HEATMAP_DEFAULT_LEVEL_COLORS[4]
} as const

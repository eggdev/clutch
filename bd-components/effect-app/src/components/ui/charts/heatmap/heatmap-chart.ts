import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { reducedMotion, type Transition } from "@/lib/motion"
import { cn } from "@/lib/utils"
import type { AnyH, Margin } from "../chart-context"
import { flat } from "../chart-keys"
import { ChartLoadingLabel } from "../chart-loading-label"
import { ElementSizeMount } from "../chart-parent-size"
import {
  type ChartStatus,
  DEFAULT_CHART_STATUS,
  resolveRestingChartPhase
} from "../chart-phase"
import { DelayedTooltipMount } from "../delayed-tooltip-mount"
import { scaleLinear, scaleTime } from "../visx-scale"
import {
  HEATMAP_DEFAULT_ENTER_DURATION_MS,
  HEATMAP_DEFAULT_ENTER_TRANSITION,
  HEATMAP_DEFAULT_LOADING_CELL_MAX_OPACITY,
  HEATMAP_DEFAULT_LOADING_CELL_RANDOMNESS,
  HEATMAP_LOADING_CHART_OPACITY,
  HEATMAP_LOADING_CONCEAL_MS
} from "./heatmap-animation"
import type { HeatmapLevelColors, HeatmapLevelStyles } from "./heatmap-colors"
import {
  buildHeatmapColorScaleFromStyles,
  buildHeatmapFillScale,
  resolveHeatmapLevelStyles
} from "./heatmap-colors"
import {
  type HeatmapChild,
  type HeatmapColumn,
  type HeatmapCtx,
  type HeatmapInteraction,
  HeatmapInteractionProvider,
  type HeatmapRevealMode,
  type HeatmapTooltipData
} from "./heatmap-context"
import { HeatmapPatternDefs } from "./heatmap-pattern-defs"
import { resolveHeatmapSeparatorConfigWithData } from "./heatmap-resolve-separator"
import {
  filterHeatmapColumns,
  getHeatmapColumnXOffset,
  getHeatmapPlotInnerWidth,
  getHeatmapSeparatorCount,
  getHeatmapTimeExtent,
  type HeatmapSeparatorLayout,
  type HeatmapSeparatorParsedConfig,
  type HeatmapWeekStartDay,
  rotateHeatmapColumnBins
} from "./heatmap-utils"

export type HeatmapLayout = "fluid" | "fill"

export interface HeatmapChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Column data: one entry per week (or category) with row bins inside. */
  data: HeatmapColumn[]
  /** Visible time range: filters week columns that overlap the domain. */
  xDomain?: [Date, Date] | undefined
  /**
   * Week columns used for cell sizing when `xDomain` is set. Keeps bin height
   * stable while scrubbing (filtered columns can vary by +-1 at boundaries).
   */
  sizingColumnCount?: number | undefined
  /**
   * `fluid`: width drives square cells; chart height hugs the grid (GitHub-style).
   * `fill`: expands cells to fill the parent.
   */
  layout?: HeatmapLayout | undefined
  /** Chart margins */
  margin?: Partial<Margin> | undefined
  /** Fixed cell size in pixels. When 0, cells are square and sized to fit the plot. Default: 0 */
  binSize?: number | undefined
  /** Gap between cells in pixels. Default: 2 */
  gap?: number | undefined
  /** Override the default color scale. */
  colorScale?: ((count: number | null | undefined) => string) | undefined
  /** Per-level colors for the Less -> More scale (5 entries). */
  levelColors?: HeatmapLevelColors | undefined
  /** Per-level fill styles (color and optional pattern). Takes precedence over `levelColors`. */
  levelStyles?: HeatmapLevelStyles | undefined
  /** Optional outer aspect ratio (e.g. "2 / 1"). Omit to fill the parent. */
  aspectRatio?: string | undefined
  /** Additional class name for the container */
  className?: string | undefined
  /** Fetch / display status. Default: `"ready"`. */
  status?: ChartStatus | undefined
  /** Centered label while loading. */
  loadingLabel?: string | undefined
  /** Enter animation duration in milliseconds. Default: 1600 */
  animationDuration?: number | undefined
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition?: Transition | undefined
  /** Signature of motion URL state: triggers enter replay when it changes. */
  revealSignature?: string | undefined
  /** Scales wave stagger delays (1 = default). */
  enterStaggerScale?: number | undefined
  /** Play enter fade-in / loading shimmer animations. Default: true */
  animate?: boolean | undefined
  /** Chart opacity while loading. Default: 1 */
  loadingOpacity?: number | undefined
  /** Show loading cell shimmer while loading. Default: true */
  showLoadingCells?: boolean | undefined
  /** Max opacity loading cells animate toward (0-1). Default: 0.85 */
  loadingCellMaxOpacity?: number | undefined
  /** Share of cells that participate in loading shimmer (0-1). Default: 1 */
  loadingCellRandomness?: number | undefined
  /**
   * Inserts horizontal gaps between column groups. Overridden when a
   * `HeatmapSeparator` child sets `every` / `spacing`.
   */
  columnSeparators?: HeatmapSeparatorParsedConfig | undefined
  /**
   * First row of the grid: `0` = Sunday (GitHub default), `1` = Monday, etc.
   * Rotates column bins for display without reshaping source data.
   */
  weekStartDay?: HeatmapWeekStartDay | undefined
  /**
   * The hover state shared with a `HeatmapLegend` (from `HeatmapInteractionProvider`).
   * Without it the chart keeps its own.
   */
  interaction?: HeatmapInteraction | undefined
  /** Child components (HeatmapCells, HeatmapXAxis, HeatmapYAxis, HeatmapTooltip, HeatmapSeparator) */
  children: ReadonlyArray<HeatmapChild | null | undefined | false>
}

const DEFAULT_MARGIN: Margin = { top: 28, right: 16, bottom: 0, left: 40 }

interface HeatmapChartSpec {
  id: string
  data: HeatmapColumn[]
  xDomain: [Date, Date] | undefined
  sizingColumnCount: number | undefined
  layout: HeatmapLayout
  margin: Margin
  binSize: number
  gap: number
  colorScale: ((count: number | null | undefined) => string) | undefined
  levelColors: HeatmapLevelColors | undefined
  levelStyles: HeatmapLevelStyles | undefined
  aspectRatio: string | undefined
  className: string
  status: ChartStatus
  loadingLabel: string | undefined
  animationDuration: number
  enterTransition: Transition
  revealSignature: string
  enterStaggerScale: number
  animate: boolean
  loadingOpacity: number
  showLoadingCells: boolean
  loadingCellMaxOpacity: number
  loadingCellRandomness: number
  columnSeparators: HeatmapSeparatorParsedConfig | undefined
  weekStartDay: HeatmapWeekStartDay
  interaction: HeatmapInteraction
  children: ReadonlyArray<HeatmapChild | null | undefined | false>
}

function computeHeatmapDimensions({
  width,
  parentHeight,
  margin,
  columnCount,
  rowCount,
  binSize,
  layout,
  separator
}: {
  width: number
  parentHeight: number
  margin: Margin
  columnCount: number
  rowCount: number
  binSize: number
  layout: HeatmapLayout
  separator: Pick<HeatmapSeparatorLayout, "spacing" | "atColumns"> | null
}) {
  const innerWidth = Math.max(width - margin.left - margin.right, 0)
  const availableHeight = Math.max(parentHeight - margin.top - margin.bottom, 0)
  const separatorCount = separator ? getHeatmapSeparatorCount(separator) : 0
  const totalSpacing = separatorCount * (separator?.spacing ?? 0)

  let binWidth: number
  let binHeight: number

  if (binSize > 0) {
    binWidth = binSize
    binHeight = binSize
  } else if (layout === "fluid") {
    const cellSize = Math.max((innerWidth - totalSpacing) / columnCount, 0)
    binWidth = cellSize
    binHeight = cellSize
  } else {
    const cellSize = Math.min(Math.max((innerWidth - totalSpacing) / columnCount, 0), availableHeight / rowCount)
    binWidth = cellSize
    binHeight = cellSize
  }

  const plotInnerWidth = getHeatmapPlotInnerWidth(columnCount, binWidth, separator)
  const innerHeight = rowCount * binHeight
  const height =
    layout === "fluid"
      ? margin.top + innerHeight + margin.bottom
      : Math.max(parentHeight, margin.top + innerHeight + margin.bottom)
  const chartWidth = binSize > 0 && layout === "fluid" ? margin.left + plotInnerWidth + margin.right : width

  return {
    binWidth,
    binHeight,
    innerWidth: plotInnerWidth,
    innerHeight,
    height,
    width: chartWidth
  }
}

// -----------------------------------------------------------------------------
// Messages and model
// -----------------------------------------------------------------------------

const HeatmapMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  /** `status` / `animationDuration` / `revealSignature` / the enter animation switch changed (the React hook derives this during render). */
  InputsChanged: {
    status: Schema.String,
    animateEnter: Schema.Boolean,
    animationDuration: Schema.Number,
    revealSignature: Schema.String
  },
  RevealFinished: {},
  ConcealFinished: {},
  /** The delayed tooltip data changed (`null` hides). */
  TooltipDisplay: { data: Schema.Any },
  TooltipBoxFlipped: { flipped: Schema.Boolean },
  TooltipBoxExited: {}
})
type HeatmapMessage = typeof HeatmapMessage.Type

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  status: Schema.String,
  phase: Schema.String,
  isLoaded: Schema.Boolean,
  revealEpoch: Schema.Number,
  revealMode: Schema.NullOr(Schema.String),
  prevAnimateEnter: Schema.Boolean,
  prevDuration: Schema.Number,
  prevSignature: Schema.String,
  tipDisplay: Schema.Any,
  tipLast: Schema.Any,
  boxMounted: Schema.Boolean,
  boxAnchor: Schema.Any,
  flipped: Schema.Any,
  flipKey: Schema.Number
})
type Model = typeof Model.Type

const animateEnterOf = (spec: HeatmapChartSpec) => spec.animate && !reducedMotion() && spec.animationDuration > 0

function initialModel(spec: HeatmapChartSpec): Model {
  const animateEnter = animateEnterOf(spec)
  const reveal = animateEnter && spec.status === "ready"
  return {
    width: 0,
    height: 0,
    status: spec.status,
    // Mount state already reflects the enter reveal.
    phase: reveal ? "revealing" : resolveRestingChartPhase(spec.status),
    isLoaded: !animateEnter,
    revealEpoch: reveal ? 1 : 0,
    revealMode: reveal ? "enter" : null,
    prevAnimateEnter: animateEnter,
    prevDuration: spec.animationDuration,
    prevSignature: spec.revealSignature,
    tipDisplay: null,
    tipLast: null,
    boxMounted: false,
    boxAnchor: null,
    flipped: null,
    flipKey: 0
  }
}

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

interface LifecycleArgs {
  status: string
  animateEnter: boolean
  duration: number
  signature: string
  phase: string
  epoch: number
}

/**
 * The chart's clock (`useHeatmapChartLifecycle`'s effects): reports the props
 * that drive the phase machine, runs the reveal timer while revealing and the
 * conceal timer while a ready chart exits to loading. It reports its inputs on
 * mount too, so a status change while the chart had no size is not missed.
 */
const LifecycleMount = Mount.makeStream(
  "HeatmapLifecycle",
  {
    args: {
      status: Schema.String,
      animateEnter: Schema.Boolean,
      duration: Schema.Number,
      signature: Schema.String,
      phase: Schema.String,
      epoch: Schema.Number
    }
  },
  (_node: Element, args: LifecycleArgs, changes) =>
    Stream.callback<HeatmapMessage>(
      Effect.fnUntraced(function*(queue) {
        const send = (m: HeatmapMessage) => Queue.offerUnsafe(queue, m)
        let revealTimer: ReturnType<typeof setTimeout> | undefined
        let concealTimer: ReturnType<typeof setTimeout> | undefined
        let revealKey = ""
        let concealKey = ""
        let sentInputs = ""
        const apply = (a: LifecycleArgs) => {
          const inputs = `${a.status}|${a.animateEnter}|${a.duration}|${a.signature}`
          if (inputs !== sentInputs) {
            sentInputs = inputs
            send(
              HeatmapMessage.InputsChanged({
                status: a.status,
                animateEnter: a.animateEnter,
                animationDuration: a.duration,
                revealSignature: a.signature
              })
            )
          }
          const rk = a.animateEnter && a.phase === "revealing" ? `${a.duration}:${a.epoch}` : ""
          if (rk !== revealKey) {
            revealKey = rk
            if (revealTimer !== undefined) clearTimeout(revealTimer)
            revealTimer = rk ? setTimeout(() => send(HeatmapMessage.RevealFinished()), a.duration) : undefined
          }
          const ck = a.phase === "exitingReady" ? "1" : ""
          if (ck !== concealKey) {
            concealKey = ck
            if (concealTimer !== undefined) clearTimeout(concealTimer)
            concealTimer = ck ? setTimeout(() => send(HeatmapMessage.ConcealFinished()), HEATMAP_LOADING_CONCEAL_MS) : undefined
          }
        }
        apply(args)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (revealTimer !== undefined) clearTimeout(revealTimer)
            if (concealTimer !== undefined) clearTimeout(concealTimer)
          })
        )
        yield* Stream.runForEach(changes, (next: LifecycleArgs) => Effect.sync(() => apply(next)))
      })
    )
)

/** The tooltip data a `DelayedTooltipMount` reports, back from its JSON. */
function parseTip(tip: string): HeatmapTooltipData | null {
  if (tip === "null") return null
  const raw = JSON.parse(tip) as Omit<HeatmapTooltipData, "date"> & { dateMs: number }
  return { column: raw.column, row: raw.row, count: raw.count, date: new Date(raw.dateMs), x: raw.x, y: raw.y }
}

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

export const HeatmapChartShell = Html.component({
  name: "HeatmapChartShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Model,
  message: HeatmapMessage
}).make({
  init: ($) => initialModel($.props.spec as HeatmapChartSpec),
  update: {
    Resized: ($, { width, height }) =>
      $.model.width === width && $.model.height === height ? $.model : $.evolve({ width, height }),

    InputsChanged: ($, { status, animateEnter, animationDuration, revealSignature }) => {
      const model = $.model
      const prev = {
        status: model.status,
        animateEnter: model.prevAnimateEnter,
        duration: model.prevDuration,
        signature: model.prevSignature
      }
      if (
        prev.status === status &&
        prev.animateEnter === animateEnter &&
        prev.duration === animationDuration &&
        prev.signature === revealSignature
      ) {
        return model
      }

      let phase = model.phase
      let isLoaded = model.isLoaded
      let revealMode = model.revealMode
      let revealEpoch = model.revealEpoch

      // Status transitions (loading <-> ready).
      if (prev.status !== status) {
        if (status === "ready" && prev.status === "loading") {
          revealMode = "fromLoading"
          isLoaded = false
          phase = "revealing"
        } else if (status === "loading" && prev.status === "ready") {
          revealMode = null
          isLoaded = false
          phase = "exitingReady"
        }
      }

      if (!animateEnter) {
        // No enter animation: settle straight into the resting phase.
        isLoaded = true
        phase = resolveRestingChartPhase(status as ChartStatus)
      } else if (status === "ready" && model.phase === "ready") {
        // Motion replay (revealSignature / duration) while resting.
        revealMode = "enter"
        revealEpoch += 1
        isLoaded = false
        phase = "revealing"
      }

      return $.evolve({
        status,
        phase,
        isLoaded,
        revealMode,
        revealEpoch,
        prevAnimateEnter: animateEnter,
        prevDuration: animationDuration,
        prevSignature: revealSignature
      })
    },

    RevealFinished: ($) => $.evolve({ isLoaded: true, phase: "ready", revealMode: null }),

    ConcealFinished: ($) => $.evolve({ phase: "loading" }),

    TooltipDisplay: ($, { data }) => {
      const model = $.model
      if (data === null) return $.evolve({ tipDisplay: null })
      const mount = model.boxMounted ? {} : { boxMounted: true, boxAnchor: { x: data.x, y: data.y } }
      return $.evolve({ tipDisplay: data, tipLast: data, ...mount })
    },

    TooltipBoxFlipped: ($, { flipped }) => $.evolve({ flipped, flipKey: $.model.flipKey + 1 }),

    TooltipBoxExited: ($) => {
      if ($.model.tipDisplay !== null) return $.model
      return $.evolve({ boxMounted: false, tipLast: null, boxAnchor: null, flipped: null, flipKey: 0 })
    }
  },

  view: (h, model) => {
    const spec = h.props.spec as HeatmapChartSpec
    return h.div
      .attr("class", cn("relative w-full", spec.layout === "fill" && "h-full min-h-0", spec.className))
      .style(spec.aspectRatio ? { aspectRatio: spec.aspectRatio } : {})
      .onMount(
        ElementSizeMount({ debounceTime: 300 }).pipe(
          Mount.map((size) => HeatmapMessage.Resized({ width: size.width, height: size.height }) as never)
        )
      )
      .children(model.width >= 10 ? chartBody(h, spec, model) : null)
  }
})

function chartBody(h: AnyH, spec: HeatmapChartSpec, model: Model) {
  const { margin, data, xDomain, binSize, gap, layout, weekStartDay, interaction } = spec
  const width = model.width
  const parentHeight = model.height
  const children = flat(spec.children) as HeatmapChild[]

  const levelStyles = resolveHeatmapLevelStyles(spec.levelColors, spec.levelStyles)
  const colorScale = spec.colorScale ?? buildHeatmapColorScaleFromStyles(levelStyles)
  const fillScale = buildHeatmapFillScale(levelStyles)

  const filteredData = filterHeatmapColumns(data, xDomain)
  const visibleData = rotateHeatmapColumnBins(filteredData, weekStartDay)
  const visibleColumnCount = Math.max(visibleData.length, 1)
  const columnCount =
    xDomain && spec.sizingColumnCount != null ? Math.max(spec.sizingColumnCount, 1) : visibleColumnCount
  const rowCount = Math.max(visibleData[0]?.bins.length ?? 7, 1)

  const separatorLayout = resolveHeatmapSeparatorConfigWithData(children, visibleData, spec.columnSeparators)

  const {
    binWidth,
    binHeight,
    innerWidth,
    innerHeight,
    height,
    width: chartWidth
  } = computeHeatmapDimensions({
    width,
    parentHeight,
    margin,
    columnCount,
    rowCount,
    binSize,
    layout,
    separator: separatorLayout
  })

  if (chartWidth < 10 || height < 10) return null

  const xScale = (columnIndex: number) =>
    columnIndex * binWidth + getHeatmapColumnXOffset(columnIndex, separatorLayout)
  const yScale = (rowIndex: number) => rowIndex * binHeight

  const timeExtent = getHeatmapTimeExtent(data)
  const timeXScale = scaleTime({ domain: timeExtent ?? [new Date(), new Date()], range: [0, innerWidth] })
  const brushYScale = scaleLinear({ domain: [0, 1], range: [innerHeight, 0] })

  const animateCells = spec.animate && !reducedMotion()
  const chartStatus = model.status as ChartStatus
  const chartPhase = model.phase as HeatmapCtx["chartPhase"]
  const showLoadingLabel = Boolean(
    spec.loadingLabel?.trim() && chartStatus === "loading" && (chartPhase === "loading" || chartPhase === "exitingReady")
  )

  const tooltipChild = children.find((c) => c.tooltip)
  const tooltipData = interaction.tooltipData
  const tooltipDisplay = model.tipDisplay as HeatmapTooltipData | null
  const tooltipLast = model.tipLast as HeatmapTooltipData | null

  const id = h.id("heatmap", spec.id)
  const ctx: HeatmapCtx = {
    id,
    data: visibleData,
    width: chartWidth,
    height,
    innerWidth,
    innerHeight,
    margin,
    binWidth,
    binHeight,
    gap,
    weekStartDay,
    xScale,
    yScale,
    separatorLayout,
    timeXScale,
    brushYScale,
    isReady: chartWidth >= 10 && height >= 10,
    colorScale,
    fillScale,
    levelStyles,
    chartStatus,
    chartPhase,
    isLoaded: model.isLoaded,
    revealEpoch: model.revealEpoch,
    animationDuration: spec.animationDuration,
    enterTransition: spec.enterTransition,
    enterStaggerScale: spec.enterStaggerScale,
    animateCells,
    loadingOpacity: spec.loadingOpacity,
    showLoadingCells: spec.showLoadingCells,
    loadingCellMaxOpacity: spec.loadingCellMaxOpacity,
    loadingCellRandomness: spec.loadingCellRandomness,
    revealMode: model.revealMode as HeatmapRevealMode,
    loadingLabel: spec.loadingLabel,
    showLoadingLabel,
    interaction,
    tooltipDisplay,
    tooltipLast,
    boxMounted: model.boxMounted,
    boxAnchor: model.boxAnchor as { x: number; y: number } | null,
    boxFlip: { flipped: model.flipped as boolean | null, key: model.flipKey },
    msg: HeatmapMessage as never
  }

  const plot = children.flatMap((child, i) => (child.render ? flat(child.render(h, ctx, i)) : []))
  const overlays = children.flatMap((child) => (child.overlay ? flat(child.overlay(h, ctx)) : []))
  const reducedOpacity = chartPhase === "loading" || chartPhase === "exitingReady" ? spec.loadingOpacity : 1

  const tipKey = tooltipData
    ? JSON.stringify({
        column: tooltipData.column,
        row: tooltipData.row,
        count: tooltipData.count,
        dateMs: tooltipData.date.getTime(),
        x: tooltipData.x,
        y: tooltipData.y
      })
    : "null"

  const svg = h.svg
    .attrs({ "aria-hidden": "true", class: "overflow-visible", height: String(height), width: String(chartWidth) })
    .children(
      HeatmapPatternDefs(h, levelStyles),
      h.g.attr("transform", `translate(${margin.left},${margin.top})`).children(plot as never)
    )

  const surface = interaction
    .boundary(h.div.attr("class", cn("relative w-full", layout === "fill" && "h-full")))
    .style({ opacity: String(reducedOpacity) })
    .onMount(
      LifecycleMount({
        status: spec.status,
        animateEnter: animateEnterOf(spec),
        duration: spec.animationDuration,
        signature: spec.revealSignature,
        phase: chartPhase,
        epoch: model.revealEpoch
      }).pipe(Mount.map((m) => m as never))
    )

  return surface.children(
    tooltipChild?.tooltip
      ? svg.onMount(
          DelayedTooltipMount({
            tip: tipKey,
            showDelay: tooltipChild.tooltip.showDelay,
            hideDelay: tooltipChild.tooltip.hideDelay
          }).pipe(Mount.map(({ tip }) => HeatmapMessage.TooltipDisplay({ data: parseTip(tip) }) as never))
        )
      : svg,
    showLoadingLabel && spec.loadingLabel?.trim()
      ? h.div
          .attr("class", "pointer-events-none absolute")
          .style({
            top: `${margin.top}px`,
            left: `${margin.left}px`,
            width: `${Math.max(chartWidth - margin.left - margin.right, 0)}px`,
            height: `${Math.max(height - margin.top - margin.bottom, 0)}px`
          })
          .key("loading-label")
          .children(ChartLoadingLabel(h, { exiting: chartPhase !== "loading", text: spec.loadingLabel }))
      : null,
    overlays as never
  )
}

/**
 * `HeatmapChart(h, { key, data, children: [HeatmapCells(), HeatmapXAxis(), ...] })`.
 * Pass `interaction` (from `HeatmapInteractionProvider`) to share the hover
 * state with a `HeatmapLegend`; without it the chart keeps its own.
 */
export function HeatmapChart(h: AnyH, props: HeatmapChartProps) {
  const make = (interaction: HeatmapInteraction) => {
    const spec: HeatmapChartSpec = {
      id: props.key,
      data: props.data,
      xDomain: props.xDomain,
      sizingColumnCount: props.sizingColumnCount,
      layout: props.layout ?? "fluid",
      margin: { ...DEFAULT_MARGIN, ...props.margin },
      binSize: props.binSize ?? 0,
      gap: props.gap ?? 2,
      colorScale: props.colorScale,
      levelColors: props.levelColors,
      levelStyles: props.levelStyles,
      aspectRatio: props.aspectRatio,
      className: props.className ?? "",
      status: props.status ?? DEFAULT_CHART_STATUS,
      loadingLabel: props.loadingLabel,
      animationDuration: props.animationDuration ?? HEATMAP_DEFAULT_ENTER_DURATION_MS,
      enterTransition: props.enterTransition ?? HEATMAP_DEFAULT_ENTER_TRANSITION,
      revealSignature: props.revealSignature ?? "",
      enterStaggerScale: props.enterStaggerScale ?? 1,
      animate: props.animate ?? true,
      loadingOpacity: props.loadingOpacity ?? HEATMAP_LOADING_CHART_OPACITY,
      showLoadingCells: props.showLoadingCells ?? true,
      loadingCellMaxOpacity: props.loadingCellMaxOpacity ?? HEATMAP_DEFAULT_LOADING_CELL_MAX_OPACITY,
      loadingCellRandomness: props.loadingCellRandomness ?? HEATMAP_DEFAULT_LOADING_CELL_RANDOMNESS,
      columnSeparators: props.columnSeparators,
      weekStartDay: props.weekStartDay ?? 0,
      interaction,
      children: props.children
    }
    return HeatmapChartShell(h, { key: props.key, props: { spec } } as never)
  }
  // `HeatmapInteractionRoot`: nest a provider only when none is passed.
  return props.interaction
    ? make(props.interaction)
    : HeatmapInteractionProvider(h, { key: `${props.key}:interaction`, view: make })
}

HeatmapChart.displayName = "HeatmapChart"

export default HeatmapChart


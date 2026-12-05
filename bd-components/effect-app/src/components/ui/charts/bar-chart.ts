import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { Html } from "effect/ui/html"
import type { Transition } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { DEFAULT_ANIMATION_EASING } from "./animation"
import { topSquareCenterY } from "./bar-squares-layout"
import {
  type AnyH,
  type BarCtx,
  type ChartChild,
  type ChartCtx,
  type LineConfig,
  type Margin,
  type TooltipData
} from "./chart-context"
import { shortDateFmt } from "./chart-formatters"
import { flat } from "./chart-keys"
import { ChartMessage } from "./chart-message"
import { parentSize } from "./chart-parent-size"
import {
  type ChartPhase,
  type ChartStatus,
  DEFAULT_CHART_LIFECYCLE,
  DEFAULT_CHART_STATUS,
  resolveRestingChartPhase
} from "./chart-phase"
import { BarLoadingSkeleton } from "./loading-sweep"
import { ChartEvents } from "./time-series-chart-shell"
import { tooltipDedupeKey } from "./use-scheduled-tooltip"
import { type ScaleLinear, scaleBand, scaleLinear } from "./visx-scale"
import { buildYScalesForLines, getPrimaryYScale, normalizeYAxisId, wrapSingleYScale } from "./y-axis-scales"
import { collectBarValueExtents, resolveBarValueDomain } from "./y-domain-utils"
import { flushReactTasks, reactTask } from "@/lib/react-task"

/** Skeleton bars to show when `status="loading"` and `data` is empty. */
const FALLBACK_LOADING_BARS = 12

export type BarOrientation = "vertical" | "horizontal"

export interface BarChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Data array - each item should have an x-axis key and numeric values */
  data: Record<string, unknown>[]
  /** Key in data for the categorical axis. Default: "name" */
  xDataKey?: string
  /** Chart margins */
  margin?: Partial<Margin>
  /** Animation duration in milliseconds. Default: 1100 */
  animationDuration?: number
  /** CSS easing for bar grow transitions. */
  animationEasing?: string
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition?: Transition
  /** Signature of motion URL state: triggers an enter replay when it changes. */
  revealSignature?: string
  /** Aspect ratio as "width / height". Default: "2 / 1" */
  aspectRatio?: string
  /** Additional class name for the container */
  className?: string
  /** Gap between bar groups as a fraction of band width (0-1). Default: 0.2 */
  barGap?: number
  /** Fixed bar width in pixels. If not set, bars auto-size to fill the band. */
  barWidth?: number
  /** Bar chart orientation. Default: "vertical" */
  orientation?: BarOrientation
  /** Whether to stack bars instead of grouping them. Default: false */
  stacked?: boolean
  /** Gap between stacked bar segments in pixels. Default: 0 */
  stackGap?: number
  /** When set, tooltip Y positions snap to the top square center (shape variant). */
  squareSnap?: { squareGap: number; groupGap?: number; fit?: boolean }
  /** Child components (Bar, Grid, ChartTooltip, ...). Optional: omit for a pure `status="loading"` skeleton. */
  children?: ReadonlyArray<ChartChild | null | undefined | false>
  /** Reports reveal lifecycle. Returns the owner's message (like `LineChart`'s). */
  onPhaseChange?: (phase: ChartPhase) => unknown
  /** Fetch / display status. When `"loading"`, a shimmer skeleton replaces the bars. Default: `"ready"`. */
  status?: ChartStatus
  /** Fill color for the loading skeleton. Defaults to the first bar's `stroke`, falling back to `var(--foreground)`. */
  loadingFill?: string
  /** Index of the legend item the pointer is over (a `ChartLegend` sibling owns it). */
  legendHoveredIndex?: number | null
}

const DEFAULT_MARGIN: Margin = { top: 40, right: 40, bottom: 40, left: 40 }

interface BarChartSpec {
  data: Record<string, unknown>[]
  xDataKey: string
  margin: Margin
  animationDuration: number
  animationEasing: string
  enterTransition: Transition | undefined
  revealSignature: string
  aspectRatio: string
  className: string
  barGap: number
  barWidthProp: number | undefined
  orientation: BarOrientation
  stacked: boolean
  stackGap: number
  squareSnap: BarChartProps["squareSnap"]
  children: ReadonlyArray<ChartChild | null | undefined | false>
  status: ChartStatus
  loadingFill: string | undefined
  legendHoveredIndex: number | null
  id: string
}

// -----------------------------------------------------------------------------
// Model
// -----------------------------------------------------------------------------

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  isLoaded: Schema.Boolean,
  revealEpoch: Schema.Number,
  prevStatus: Schema.String,
  prevDuration: Schema.Number,
  prevSignature: Schema.String,
  tooltip: Schema.Any,
  lastTooltip: Schema.Any,
  anchor: Schema.Any,
  boxAnchor: Schema.Any,
  boxMounted: Schema.Boolean,
  flipped: Schema.Any,
  flipKey: Schema.Number,
  lastKey: Schema.Any,
  sweepTick: Schema.Number
})
type Model = typeof Model.Type

const initialModel = (spec: BarChartSpec): Model => ({
  width: 0,
  height: 0,
  // A zero-duration reveal is loaded from the first render.
  isLoaded: spec.animationDuration <= 0 && spec.status !== "loading",
  revealEpoch: 1,
  prevStatus: spec.status,
  prevDuration: spec.animationDuration,
  prevSignature: spec.revealSignature,
  tooltip: null,
  lastTooltip: null,
  anchor: null,
  boxAnchor: null,
  boxMounted: false,
  flipped: null,
  flipKey: 0,
  lastKey: null,
  sweepTick: 0
})

// -----------------------------------------------------------------------------
// Layout (scales, offsets): a pure function of the spec and the size
// -----------------------------------------------------------------------------

interface Layout {
  width: number
  height: number
  innerWidth: number
  innerHeight: number
  lines: LineConfig[]
  referenceAreas: NonNullable<ChartChild["referenceArea"]>[]
  categoryAccessor: (d: Record<string, unknown>) => string
  categoryScale: ReturnType<typeof scaleBand<string>>
  bandWidth: number
  valueScale: ScaleLinear<number>
  yScales: Record<string, ScaleLinear<number>>
  primaryYScale: ScaleLinear<number>
  stackOffsets: Map<number, Map<string, number>> | undefined
  columnWidth: number
  dateLabels: string[]
}

const layoutCache = new WeakMap<object, { key: string; out: Layout }>()

function computeLayout(spec: BarChartSpec, model: Pick<Model, "width" | "height">): Layout {
  const key = `${model.width}|${model.height}`
  const cached = layoutCache.get(spec)
  if (cached && cached.key === key) return cached.out

  const { margin, data, xDataKey, orientation, stacked, barGap, barWidthProp } = spec
  const { width, height } = model
  const isHorizontal = orientation === "horizontal"
  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom

  const children = spec.children.filter((c): c is ChartChild => Boolean(c))
  const lines = children.flatMap((c) => (c.series ? [c.series] : []))
  const referenceAreas = children.flatMap((c) => (c.referenceArea ? [c.referenceArea] : []))

  // Category accessor: returns a string for the categorical scale.
  const categoryAccessor = (d: Record<string, unknown>): string => {
    const value = d[xDataKey]
    if (value instanceof Date) return shortDateFmt.format(value)
    return String(value ?? "")
  }

  const categoryScale = scaleBand<string>({
    range: isHorizontal ? [0, innerHeight] : [0, innerWidth],
    domain: data.map((d) => categoryAccessor(d)),
    padding: barGap
  })
  const bandWidth = barWidthProp ?? categoryScale.bandwidth()

  const valueExtents = collectBarValueExtents(data, lines.map((line) => line.dataKey), stacked)
  // The value scale always includes zero so bars grow from the zero line in either direction.
  const valueScale = scaleLinear<number>({
    range: isHorizontal ? [0, innerWidth] : [innerHeight, 0],
    domain: resolveBarValueDomain(valueExtents),
    nice: true
  })
  const yScales = isHorizontal
    ? wrapSingleYScale(valueScale)
    : buildYScalesForLines({
        lines,
        data,
        innerHeight,
        resolveDomain: (dataKeys) => resolveBarValueDomain(collectBarValueExtents(data, dataKeys, stacked))
      })
  const primaryYScale = getPrimaryYScale(yScales, valueScale)

  // Stack offsets for stacked bars.
  let stackOffsets: Map<number, Map<string, number>> | undefined
  if (stacked) {
    stackOffsets = new Map()
    for (let i = 0; i < data.length; i++) {
      const d = data[i]
      if (!d) continue
      const pointOffsets = new Map<string, number>()
      let cumulative = 0
      for (const line of lines) {
        pointOffsets.set(line.dataKey, cumulative)
        const value = d[line.dataKey]
        if (typeof value === "number") cumulative += value
      }
      stackOffsets.set(i, pointOffsets)
    }
  }

  const columnWidth = data.length < 1 ? 0 : isHorizontal ? innerHeight / data.length : innerWidth / data.length
  const dateLabels = data.map((d) => categoryAccessor(d))

  const out: Layout = {
    width,
    height,
    innerWidth,
    innerHeight,
    lines,
    referenceAreas,
    categoryAccessor,
    categoryScale,
    bandWidth,
    valueScale,
    yScales,
    primaryYScale,
    stackOffsets,
    columnWidth,
    dateLabels
  }
  layoutCache.set(spec, { key, out })
  return out
}

/** The tooltip for the pointer at `pos` along the category axis (chart-local px). */
function resolveBarTooltip(spec: BarChartSpec, layout: Layout, pos: number): TooltipData | null {
  const { data, orientation, stacked, stackGap, squareSnap } = spec
  const isHorizontal = orientation === "horizontal"
  const {
    categoryScale,
    categoryAccessor,
    bandWidth,
    columnWidth,
    lines,
    yScales,
    valueScale,
    primaryYScale,
    innerHeight
  } = layout

  // Which band the pointer is over.
  const bandIndex = Math.floor(pos / columnWidth)
  const clampedIndex = Math.max(0, Math.min(data.length - 1, bandIndex))
  const d = data[clampedIndex]
  if (!d) return null

  const yPositions: Record<string, number> = {}
  const xPositions: Record<string, number> = {}
  const barPos = categoryScale(categoryAccessor(d)) ?? 0

  if (isHorizontal) {
    // Horizontal bars: dots at the end of the bar (x = value), centred vertically in the band.
    const seriesCount = lines.length
    const groupGap = seriesCount > 1 ? 4 : 0
    const individualBarHeight = seriesCount > 0 ? (bandWidth - groupGap * (seriesCount - 1)) / seriesCount : bandWidth

    if (stacked) {
      let cumulative = 0
      for (const line of lines) {
        const value = d[line.dataKey]
        if (typeof value === "number") {
          cumulative += value
          const axisScale = yScales[normalizeYAxisId(line.yAxisId)] ?? valueScale
          xPositions[line.dataKey] = axisScale(cumulative) ?? 0
          yPositions[line.dataKey] = barPos + bandWidth / 2
        }
      }
    } else {
      lines.forEach((line, idx) => {
        const value = d[line.dataKey]
        if (typeof value === "number") {
          const axisScale = yScales[normalizeYAxisId(line.yAxisId)] ?? valueScale
          xPositions[line.dataKey] = axisScale(value) ?? 0
          yPositions[line.dataKey] = barPos + idx * (individualBarHeight + groupGap) + individualBarHeight / 2
        }
      })
    }
  } else if (stacked) {
    // Vertical stacked bars
    let cumulative = 0
    let seriesIdx = 0
    for (const line of lines) {
      const value = d[line.dataKey]
      if (typeof value === "number") {
        cumulative += value
        const axisScale = yScales[normalizeYAxisId(line.yAxisId)] ?? primaryYScale
        const gapOffset = seriesIdx * stackGap
        yPositions[line.dataKey] = (axisScale(cumulative) ?? 0) - gapOffset
        seriesIdx++
      }
    }
  } else {
    // Vertical grouped bars
    const seriesCount = lines.length
    const groupGap = seriesCount > 1 ? 4 : 0
    const individualBarWidth = seriesCount > 0 ? (bandWidth - groupGap * (seriesCount - 1)) / seriesCount : bandWidth

    lines.forEach((line, idx) => {
      const value = d[line.dataKey]
      if (typeof value === "number") {
        const axisScale = yScales[normalizeYAxisId(line.yAxisId)] ?? primaryYScale
        const baselineY = axisScale(0) ?? innerHeight
        const valueY = axisScale(value) ?? 0
        const barLengthPx = baselineY - valueY

        if (squareSnap && value > 0) {
          yPositions[line.dataKey] = topSquareCenterY({
            baselineY,
            barLengthPx,
            squareSize: individualBarWidth,
            gap: squareSnap.squareGap,
            fit: squareSnap.fit === undefined ? false : squareSnap.fit
          })
        } else {
          yPositions[line.dataKey] = valueY
        }
        xPositions[line.dataKey] = barPos + idx * (individualBarWidth + groupGap) + individualBarWidth / 2
      }
    })
  }

  // Tooltip position: horizontal at the right-most bar edge (the value end
  // for positive bars, the zero line for negative ones); vertical at the
  // centre of the band.
  const tooltipX = isHorizontal ? Math.max(...Object.values(xPositions), valueScale(0) ?? 0) : barPos + bandWidth / 2

  return {
    point: d,
    index: clampedIndex,
    x: tooltipX,
    yPositions,
    ...(Object.keys(xPositions).length > 0 ? { xPositions } : {})
  }
}

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

interface ClockArgs {
  inputs: string
}

/**
 * The chart's clock. Reports props that drive the reveal (`InputsChanged`) and
 * runs the reveal timer: `animationDuration` plus the stagger spread, then
 * `RevealFinished` (the chart is loaded and interactive). A loading chart
 * holds the skeleton and starts no timer.
 */
const ClockMount = Mount.makeStream(
  "BarChartClock",
  { args: { inputs: Schema.String } },
  (_node: Element, args: ClockArgs, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        const send = (m: ChartMessage) => Queue.offerUnsafe(queue, m)
        let timer: ReturnType<typeof setTimeout> | undefined
        const parse = (inputs: string) =>
          JSON.parse(inputs) as { status: string; animationDuration: number; revealSignature: string; multi: boolean }
        const start = (inputs: string) => {
          if (timer !== undefined) clearTimeout(timer)
          timer = undefined
          const { status, animationDuration, multi } = parse(inputs)
          if (status === "loading") return
          const staggerMs = multi ? animationDuration * 0.4 : 0
          timer = setTimeout(() => send(ChartMessage.RevealFinished()), Math.max(0, animationDuration + staggerMs))
        }
        let last = args.inputs
        send(ChartMessage.Mounted())
        start(last)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearTimeout(timer)))
        yield* Stream.runForEach(changes, (next: ClockArgs) =>
          Effect.sync(() => {
            if (next.inputs === last) return
            const previous = parse(last)
            const parsed = parse(next.inputs)
            last = next.inputs
            if (
              previous.status !== parsed.status ||
              previous.animationDuration !== parsed.animationDuration ||
              previous.revealSignature !== parsed.revealSignature
            ) {
              send(
                ChartMessage.InputsChanged({
                  status: parsed.status,
                  animationDuration: parsed.animationDuration,
                  revealSignature: parsed.revealSignature
                })
              )
              start(next.inputs)
            }
          })
        )
      })
    )
)

/**
 * Pointer input on the interaction `<g>`: mouse moves become `Pointer`
 * messages in plot-local coordinates (the plot's top-left corner is 0, 0),
 * one per animation frame.
 */
const PointerMount = Mount.makeStream(
  "BarChartPointer",
  { args: { enabled: Schema.Boolean, marginLeft: Schema.Number, marginTop: Schema.Number } },
  (node: SVGGElement, args, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        let cur = args
        let raf: number | null = null
        let pending: ChartMessage | null = null
        const send = (m: ChartMessage) => Queue.offerUnsafe(queue, m)
        // The leave is sent a task late, as React renders it (`reactTask`), and ahead of any later input.
        let cancelLeave: (() => void) | null = null
        const cancel = () => {
          if (raf !== null) cancelAnimationFrame(raf)
          raf = null
          pending = null
        }
        const onMove = (e: MouseEvent) => {
          if (!cur.enabled) return
          const rect = node.ownerSVGElement?.getBoundingClientRect()
          const svg = node.ownerSVGElement
          const x = e.clientX - (rect?.left ?? 0) - (svg?.clientLeft ?? 0) - cur.marginLeft
          const y = e.clientY - (rect?.top ?? 0) - (svg?.clientTop ?? 0) - cur.marginTop
          pending = ChartMessage.Pointer({ kind: "move", x, y })
          if (raf !== null) return
          raf = requestAnimationFrame(() => {
            raf = null
            const next = pending
            pending = null
            flushReactTasks()
            if (next) send(next)
          })
        }
        const onLeave = () => {
          if (!cur.enabled) return
          cancel()
          flushReactTasks()
          cancelLeave = reactTask(() => {
            cancelLeave = null
            send(ChartMessage.Pointer({ kind: "leave", x: 0 }))
          })
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("mousemove", onMove)
            node.addEventListener("mouseleave", onLeave)
          }),
          () =>
            Effect.sync(() => {
              cancel()
              cancelLeave?.()
              cancelLeave = null
              node.removeEventListener("mousemove", onMove)
              node.removeEventListener("mouseleave", onLeave)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (cur.enabled && !next.enabled) {
              cancel()
              flushReactTasks()
            }
            cur = next
          })
        )
      })
    )
)

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

const PropsSchema = Schema.Struct({ spec: Schema.Any })

const layersOf = (children: ReadonlyArray<ChartChild | null | undefined | false>) => {
  const layers = {
    defs: [] as ChartChild[],
    clipExcluded: [] as ChartChild[],
    underlay: [] as ChartChild[],
    pre: [] as ChartChild[],
    /** Trend lines draw above every bar regardless of child order. */
    seriesOverlay: [] as ChartChild[],
    post: [] as ChartChild[]
  }
  for (const child of children) {
    if (!child) continue
    if (child.kind === "TrendLine") layers.seriesOverlay.push(child)
    else layers[child.layer].push(child)
  }
  return layers
}

/** Tooltip bookkeeping: `anchor` at the start of a hover, the box stays mounted through its fade-out. */
function setTooltip(model: Model, tip: TooltipData | null) {
  if (tip === null) return { tooltip: null }
  return {
    tooltip: tip,
    lastTooltip: tip,
    ...(model.tooltip === null ? { anchor: tip } : {}),
    ...(model.boxMounted ? {} : { boxAnchor: tip, boxMounted: true })
  }
}

const idle = ($: any) => $.model

const BarChartShell = Html.component({
  name: "BarChart",
  props: PropsSchema,
  model: Model,
  message: ChartMessage,
  events: ChartEvents
}).make({
  init: ($) => initialModel($.props.spec as BarChartSpec),
  update: {
    Resized: ($, { width, height }) => $.evolve({ width, height }),

    InputsChanged: ($, { status, animationDuration, revealSignature }) => {
      // Replay the reveal when motion settings or status change.
      const isLoaded = animationDuration <= 0 && status !== "loading"
      const next = $.evolve({
        prevStatus: status,
        prevDuration: animationDuration,
        prevSignature: revealSignature,
        revealEpoch: $.model.revealEpoch + 1,
        isLoaded
      })
      return isLoaded !== $.model.isLoaded
        ? next.emit(ChartEvents.PhaseChanged({ phase: isLoaded ? "ready" : "revealing" }))
        : next
    },

    RevealFinished: ($) => {
      if ($.model.isLoaded) return $.model
      return $.evolve({ isLoaded: true }).emit(ChartEvents.PhaseChanged({ phase: "ready" }))
    },

    Mounted: ($) => $.emit(ChartEvents.PhaseChanged({ phase: $.model.isLoaded ? "ready" : "revealing" })),

    SweepPassComplete: ($) => $.evolve({ sweepTick: $.model.sweepTick + 1 }),

    TooltipBoxFlipped: ($, { flipped }) => $.evolve({ flipped, flipKey: $.model.flipKey + 1 }),

    TooltipBoxExited: ($) => {
      if ($.model.tooltip !== null) return $.model
      return $.evolve({ boxMounted: false, lastTooltip: null, boxAnchor: null, flipped: null, flipKey: 0 })
    },

    Pointer: ($, { kind, x, y }) => {
      const spec = $.props.spec as BarChartSpec
      const model = $.model
      if (!model.isLoaded) return $.model
      switch (kind) {
        case "move": {
          const layout = computeLayout(spec, model)
          const pos = spec.orientation === "horizontal" ? (y ?? 0) : x
          const tip = resolveBarTooltip(spec, layout, pos)
          if (!tip) return $.model
          const key = tooltipDedupeKey(tip)
          if (key === model.lastKey) return $.model
          return $.evolve({ ...setTooltip(model, tip), lastKey: key })
        }
        case "leave":
          return $.evolve({ tooltip: null, lastKey: null })
        default:
          return $.model
      }
    },

    LoadingPulseComplete: idle,
    PulseCycle: idle,
    RevealConcealComplete: idle,
    YFrame: idle,
    YSettled: idle,
    TargetDomainChanged: idle,
    ClearSelection: idle,
    BrushUpdated: idle
  },

  view: (h, model) => {
    const spec = h.props.spec as BarChartSpec
    const { animationDuration, aspectRatio, className, status, data } = spec
    const hasSize = model.width >= 10 && model.height >= 10
    let chart: unknown = null
    let overlays: unknown[] = []
    if (hasSize) {
      const layout = computeLayout(spec, model)
      const ctx = makeCtx(h, spec, model, layout)
      chart = chartSvg(h, spec, model, ctx, layout, layersOf(spec.children))
      overlays = spec.children.flatMap((child) => (child && child.overlay ? flat(child.overlay(h, ctx)) : []))
    }
    const clock = ClockMount({
      inputs: JSON.stringify({
        status,
        animationDuration,
        revealSignature: spec.revealSignature,
        multi: data.length > 1
      })
    })
    return h.div
      .attr("class", cn("relative w-full overflow-visible", className))
      .style({ aspectRatio })
      .onMount(clock.pipe(Mount.map((m) => m as never)))
      .children(
        parentSize(h, {
          debounceTime: 10,
          onSize: (size) => ChartMessage.Resized({ width: size.width, height: size.height }),
          children: chart
        }),
        overlays as never
      )
  }
})

function makeCtx(h: AnyH, spec: BarChartSpec, model: Model, layout: Layout): ChartCtx {
  const { margin, orientation, stacked, squareSnap } = spec
  const isHorizontal = orientation === "horizontal"
  const tooltip = model.tooltip as TooltipData | null
  const bar: BarCtx = {
    barScale: layout.categoryScale,
    bandWidth: layout.bandWidth,
    barXAccessor: layout.categoryAccessor,
    orientation,
    stacked,
    stackOffsets: layout.stackOffsets,
    squareSnap,
    hoveredBarIndex: tooltip?.index ?? null
  }
  // A Date-based scale for compatibility with the time-series context fields.
  const now = Date.now()
  const start = now - spec.data.length * 24 * 60 * 60 * 1000
  const fakeTimeScale = {
    domain: () => [new Date(start), new Date(now)],
    range: () => [0, layout.innerWidth] as [number, number],
    invert: (x: number) => new Date(start + (x / layout.innerWidth) * (now - start))
  }
  const xAccessor = (d: Record<string, unknown>): Date => {
    const value = d[spec.xDataKey]
    return value instanceof Date ? value : new Date()
  }
  return {
    ...DEFAULT_CHART_LIFECYCLE,
    chartPhase: resolveRestingChartPhase(spec.status),
    chartStatus: spec.status,
    data: spec.data,
    renderData: spec.data,
    xScale: fakeTimeScale as never,
    yScale: (isHorizontal ? layout.valueScale : layout.primaryYScale) as never,
    yScales: layout.yScales as never,
    width: layout.width,
    height: layout.height,
    innerWidth: layout.innerWidth,
    innerHeight: layout.innerHeight,
    margin,
    columnWidth: layout.columnWidth,
    lines: layout.lines,
    bands: [],
    referenceAreas: layout.referenceAreas,
    isLoaded: model.isLoaded,
    animationDuration: spec.animationDuration,
    animationEasing: spec.animationEasing,
    enterTransition: spec.enterTransition,
    revealEpoch: model.revealEpoch,
    sweepTick: model.sweepTick,
    xAccessor,
    dateLabels: layout.dateLabels,
    tooltipData: tooltip,
    anchor: model.anchor as TooltipData | null,
    boxAnchor: model.boxAnchor as TooltipData | null,
    lastTooltip: model.lastTooltip as TooltipData | null,
    boxMounted: model.boxMounted,
    boxFlip: { flipped: model.flipped as boolean | null, key: model.flipKey },
    selection: null,
    legendHoveredIndex: spec.legendHoveredIndex,
    brush: {},
    msg: ChartMessage as never,
    id: h.id("chart", spec.id),
    canInteract: model.isLoaded,
    bar
  }
}

function chartSvg(
  h: AnyH,
  spec: BarChartSpec,
  model: Model,
  ctx: ChartCtx,
  layout: Layout,
  layers: ReturnType<typeof layersOf>
) {
  const { margin, status, data } = spec
  const { width, height, innerWidth, innerHeight } = layout
  const renderLayer = (children: ChartChild[]) =>
    children.flatMap((c) => (c.render ? flat(c.render(h, ctx, spec.children.indexOf(c))) : []))
  const defs = renderLayer(layers.defs)
  const effectiveLoadingFill = spec.loadingFill ?? layout.lines[0]?.stroke ?? "var(--foreground)"
  const canInteract = model.isLoaded
  return h.svg
    .attrs({ "aria-hidden": "true", class: "overflow-visible", height: String(height), width: String(width) })
    .children(
      defs.length > 0 ? h.defs.children(defs) : null,
      h.rect.attrs({ fill: "transparent", height: String(height), width: String(width), x: "0", y: "0" }),
      h.g
        .attrs({
          style: `cursor:${canInteract ? "crosshair" : "default"}`,
          transform: `translate(${margin.left},${margin.top})`
        })
        .onMount(
          PointerMount({ enabled: canInteract, marginLeft: margin.left, marginTop: margin.top }).pipe(
            Mount.map((m) => m as never)
          )
        )
        .children(
          h.rect.attrs({ fill: "transparent", height: String(innerHeight), width: String(innerWidth), x: "0", y: "0" }),
          renderLayer(layers.clipExcluded),
          renderLayer(layers.underlay),
          status === "loading"
            ? BarLoadingSkeleton(h, {
                barCount: data.length || FALLBACK_LOADING_BARS,
                fill: effectiveLoadingFill,
                id: ctx.id,
                innerHeight,
                innerWidth,
                tick: model.sweepTick
              })
            : [...renderLayer(layers.pre), ...renderLayer(layers.seriesOverlay)],
          renderLayer(layers.post)
        )
    )
}

/** `BarChart(h, { key, data, children: [Grid(), Bar({ dataKey }), BarXAxis(), ChartTooltip()] })`. */
export function BarChart(h: AnyH, props: BarChartProps) {
  const spec: BarChartSpec = {
    data: props.data,
    xDataKey: props.xDataKey ?? "name",
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    animationDuration: props.animationDuration ?? 1100,
    animationEasing: props.animationEasing ?? DEFAULT_ANIMATION_EASING,
    enterTransition: props.enterTransition,
    revealSignature: props.revealSignature ?? "",
    aspectRatio: props.aspectRatio ?? "2 / 1",
    className: props.className ?? "",
    barGap: props.barGap ?? 0.2,
    barWidthProp: props.barWidth,
    orientation: props.orientation ?? "vertical",
    stacked: props.stacked ?? false,
    stackGap: props.stackGap ?? 0,
    squareSnap: props.squareSnap,
    children: props.children ?? [],
    status: props.status ?? DEFAULT_CHART_STATUS,
    loadingFill: props.loadingFill,
    legendHoveredIndex: props.legendHoveredIndex ?? null,
    id: props.key
  }
  const { onPhaseChange } = props
  return BarChartShell(h, {
    key: props.key,
    props: { spec },
    onEmit: {
      PhaseChanged: ({ phase }: { phase: string }) => onPhaseChange?.(phase as ChartPhase),
      PulseCycle: () => undefined,
      ChildEvent: () => undefined
    }
  } as never)
}

BarChart.displayName = "BarChart"

export default BarChart

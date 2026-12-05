import { extent } from "d3-array"
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { reducedMotion, type Transition } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { DEFAULT_ANIMATION_EASING, DEFAULT_CHART_ENTER_TRANSITION } from "./animation"
import {
  type AnyH,
  type ChartChild,
  type ChartCtx,
  type ChartSelection,
  type ComposedCtx,
  type LineConfig,
  type Margin,
  type TooltipData
} from "./chart-context"
import { lazyLabels, shortDateFmt } from "./chart-formatters"
import { flat } from "./chart-keys"
import { ChartLoadingLabel } from "./chart-loading-label"
import { ChartMessage } from "./chart-message"
import { tween } from "./chart-motion"
import { parentSize } from "./chart-parent-size"
import {
  type ChartPhase,
  type ChartStatus,
  DEFAULT_CHART_STATUS,
  DEFAULT_Y_DOMAIN_TWEEN_MS,
  isChartInteractionPhase
} from "./chart-phase"
import { ChartRevealClip } from "./chart-reveal-clip"
import { decimateTimeSeries, maxRenderPointsForWidth } from "./decimate-time-series"
import { filterDataByXDomain } from "./filter-data-by-x-domain"
import { generateChartSkeletonData, generateChartSkeletonFromTarget } from "./generate-chart-skeleton-data"
import { LINE_LOADING_PULSE_EASE } from "./line-loading-timing"
import {
  afterLoadingPulseComplete,
  afterRevealConcealComplete,
  afterYDomainTweenComplete,
  phaseInputsEqual,
  type PhaseInputs,
  resolveInitialChartPhase,
  resolvePhaseTransition,
  resolvePlotData
} from "./use-chart-phase-orchestrator"
import {
  type InteractionInputs,
  resolveIndexFromX,
  resolveSelection,
  resolveTooltipFromX
} from "./use-chart-interaction"
import { tooltipDedupeKey } from "./use-scheduled-tooltip"
import { scaleLinear, scaleTime } from "./visx-scale"
import {
  buildYScalesFromDomains,
  DEFAULT_Y_AXIS_ID,
  getPrimaryYScale,
  groupLinesByYAxisId
} from "./y-axis-scales"
import {
  computeYDomainsByAxis,
  domainsEqual,
  isYDomainTweenPhase,
  resolveAnimatedYDestinationDomains,
  resolveTimeSeriesYDomain,
  shouldTweenYDomain,
  type YDomain
} from "./y-domain-utils"
import { computeSeriesBarRevealClipPadding, computeSeriesBarWidth } from "./series-bar-layout"
import { mergeProjectionXDomainMax, mergeProjectionYDomain, type ProjectionLineConfig } from "./projection-config"
import { flushReactTasks, reactTask } from "@/lib/react-task"

/**
 * Bleed around the series reveal clip so glyphs centred on the plot edge
 * (point markers, active rings, round stroke caps at min/max values) are not
 * cut in half once the reveal settles.
 */
const SERIES_CLIP_EDGE_BLEED = 24

export interface TimeSeriesChartSpec {
  data: Record<string, unknown>[]
  xDataKey: string
  margin: Margin
  animationDuration: number
  animationEasing?: string | undefined
  enterTransition?: Transition | undefined
  revealSignature: string
  aspectRatio: string
  className: string
  style?: Record<string, string> | undefined
  status: ChartStatus
  loadingLabel?: string | undefined
  yDomainTweenDuration: number
  yDomainTween: boolean
  xDomain?: [Date, Date] | undefined
  xDomainSlotCount?: number | undefined
  tweenYDomainOnXDomainChange: boolean
  yScaleDomainMax?: number | undefined
  children: ReadonlyArray<ChartChild | null | undefined | false>
  /** Base SVG clipPath id for the grow animation; uniquified per instance. */
  clipPathId: string
  /** Skip the enter reveal (static docs previews). */
  staticPreview?: boolean | undefined
  /** Index of the legend item the pointer is over; a `ChartLegend` sibling owns it. */
  legendHoveredIndex?: number | null | undefined
  /** Stable id for the chart's DOM ids. */
  id: string
  /** `ComposedChart`: the `SeriesBar` layout (bar columns on the time scale). */
  composed?: ComposedSpec | undefined
  /** `CandlestickChart`: band-padded time scale, y-domain from low/high, no reveal clip. */
  candlestick?: { candleGap: number; candleWidth?: number | undefined } | undefined
}

/** `ComposedChart` bar options (the `SeriesBar` keys come from the children). */
export interface ComposedSpec {
  barSize?: number | undefined
  maxBarSize?: number | undefined
  barGap?: number | undefined
  stacked: boolean
  stackGap?: number | undefined
}

/** What the chart reports to its owner (`onEmit`). */
export const ChartEvents = UiSchema.TaggedEnum({
  /** `onPhaseChange`: the phase on mount and after each change. */
  PhaseChanged: { phase: Schema.String },
  /** A series' `onLoadingPulseCycleComplete`. */
  PulseCycle: { dataKey: Schema.String },
  /** A child reports to its owner through its own `onEvent` (the brush's `onSelectionChange`); `id` is the child's `kind`. */
  ChildEvent: { id: Schema.String, payload: Schema.Any }
})

// -----------------------------------------------------------------------------
// Model
// -----------------------------------------------------------------------------

type Domains = Record<string, YDomain>

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  phase: Schema.String,
  revealEpoch: Schema.Number,
  concealEpoch: Schema.Number,
  isLoaded: Schema.Boolean,
  prevStatus: Schema.String,
  prevDuration: Schema.Number,
  prevSignature: Schema.String,
  /** Animated y-domains while a tween phase is running, else null (the phase's destination shows). */
  yShown: Schema.Any,
  /** The domains the running tween started from. */
  yFrom: Schema.Any,
  /**
   * The y-domains on screen in the ready phase (the React hook's animated
   * state): a data change keeps showing them until the ready-phase tween
   * moves to the new target.
   */
  yAck: Schema.Any,
  tooltip: Schema.Any,
  lastTooltip: Schema.Any,
  anchor: Schema.Any,
  boxAnchor: Schema.Any,
  boxMounted: Schema.Boolean,
  flipped: Schema.Any,
  flipKey: Schema.Number,
  selection: Schema.Any,
  dragging: Schema.Boolean,
  dragStartX: Schema.Number,
  lastKey: Schema.Any,
  sweepTick: Schema.Number,
  /** State of children that keep their own (the brush), by child kind. */
  brush: Schema.Any
})
type Model = typeof Model.Type

const initialModel = (spec: TimeSeriesChartSpec): Model => {
  const skip = spec.staticPreview === true
  const phase = resolveInitialChartPhase(spec.status, skip, spec.animationDuration)
  return {
    width: 0,
    height: 0,
    phase,
    revealEpoch: spec.status === "ready" && !skip ? 1 : 0,
    concealEpoch: 0,
    isLoaded: spec.status === "ready" && (skip || spec.animationDuration <= 0),
    prevStatus: spec.status,
    prevDuration: spec.animationDuration,
    prevSignature: spec.revealSignature,
    yShown: null,
    yFrom: null,
    yAck: null,
    tooltip: null,
    lastTooltip: null,
    anchor: null,
    boxAnchor: null,
    boxMounted: false,
    flipped: null,
    flipKey: 0,
    selection: null,
    dragging: false,
    dragStartX: 0,
    lastKey: null,
    sweepTick: 0,
    brush: {}
  }
}

// -----------------------------------------------------------------------------
// Layout (scales, data, domains): a pure function of the spec and the model
// -----------------------------------------------------------------------------

interface Layout {
  width: number
  height: number
  innerWidth: number
  innerHeight: number
  plotData: Record<string, unknown>[]
  visiblePlotData: Record<string, unknown>[]
  renderData: Record<string, unknown>[]
  xScale: ReturnType<typeof scaleTime>
  yScale: ReturnType<typeof scaleLinear>
  yScales: Record<string, ReturnType<typeof scaleLinear>>
  columnWidth: number
  lines: LineConfig[]
  bands: NonNullable<ChartChild["band"]>[]
  referenceAreas: NonNullable<ChartChild["referenceArea"]>[]
  xAccessor: (d: Record<string, unknown>) => Date
  dateLabels: ArrayLike<string> & { readonly length: number }
  skeletonByAxis: Domains
  targetByAxis: Domains
  destination: Domains
  /** Ready phase: the target moved away from the domains on screen. */
  readyPending: boolean
  composed?: ComposedCtx | undefined
  /** Bar padding of the reveal clip (composed bars), 0 otherwise. */
  barRevealClipPadding: number
  candleBandWidth?: number | undefined
}

const bandKeysByAxis = (bands: Layout["bands"]): Record<string, string[]> => {
  const out: Record<string, string[]> = {}
  for (const band of bands) {
    const keys = (out[band.yAxisId] ??= [])
    for (const key of [band.upperKey, band.lowerKey]) if (!keys.includes(key)) keys.push(key)
  }
  return out
}

/** Max of the stacked bar sums and the other series' row max (`computeComposedYScaleDomainMax`). */
function composedYScaleDomainMax(
  data: Record<string, unknown>[],
  lines: LineConfig[],
  barDataKeys: string[]
): number | undefined {
  const barSet = new Set(barDataKeys)
  let max = 0
  for (const d of data) {
    let barSum = 0
    for (const k of barDataKeys) {
      const v = d[k]
      if (typeof v === "number") barSum += v
    }
    let rowMaxOther = 0
    for (const line of lines) {
      if (barSet.has(line.dataKey)) continue
      const v = d[line.dataKey]
      if (typeof v === "number") rowMaxOther = Math.max(rowMaxOther, v)
    }
    max = Math.max(max, barSum, rowMaxOther)
  }
  return max > 0 ? max : undefined
}

/** Candlestick y-domain: the low..high extent plus 5% padding (nice'd by the caller). */
function candlestickYDomain(data: Record<string, unknown>[]): YDomain {
  let minVal = Number.POSITIVE_INFINITY
  let maxVal = Number.NEGATIVE_INFINITY
  for (const d of data) {
    const low = d.low as number | undefined
    const high = d.high as number | undefined
    if (typeof low === "number" && low < minVal) minVal = low
    if (typeof high === "number" && high > maxVal) maxVal = high
  }
  if (minVal === Number.POSITIVE_INFINITY) minVal = 0
  if (maxVal === Number.NEGATIVE_INFINITY) maxVal = 100
  const padding = (maxVal - minVal) * 0.05 || 1
  return [minVal - padding, maxVal + padding]
}

const layoutCache = new WeakMap<object, { key: string; yShown: unknown; yAck: unknown; out: Layout }>()

/** Whether a target change in the ready phase tweens (`useAnimatedYDomains`' `mayTween` outside the grid-tween phases). */
const readyTweenEnabled = (spec: TimeSeriesChartSpec) =>
  spec.yDomainTween && spec.yDomainTweenDuration > 0 && !reducedMotion()

function computeLayout(spec: TimeSeriesChartSpec, model: Model): Layout {
  const key = `${model.width}|${model.height}|${model.phase}`
  const cached = layoutCache.get(spec)
  if (cached && cached.key === key && cached.yShown === model.yShown && cached.yAck === model.yAck) return cached.out

  const { margin, data, xDomain, xDomainSlotCount, xDataKey } = spec
  const width = model.width
  const height = model.height
  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom
  const phase = model.phase as ChartPhase

  const children = spec.children.filter((c): c is ChartChild => Boolean(c))
  let lines = children.flatMap((c) => (c.series ? [c.series] : []))
  // ComposedChart: Area + Line pairs share a dataKey, the later config wins.
  if (spec.composed) {
    const merged: LineConfig[] = []
    for (const line of lines) {
      const at = merged.findIndex((m) => m.dataKey === line.dataKey)
      if (at === -1) merged.push(line)
      else merged[at] = line
    }
    lines = merged
  }
  const composedBarDataKeys = spec.composed
    ? children.flatMap((c) => (c.kind === "SeriesBar" && c.series?.dataKey ? [c.series.dataKey] : []))
    : []
  const bands = children.flatMap((c) => (c.band ? [c.band] : []))
  const referenceAreas = children.flatMap((c) => (c.referenceArea ? [c.referenceArea] : []))

  const primaryKey = lines[0]?.dataKey ?? "value"
  const skeletonData = data.length === 0
    ? generateChartSkeletonData({ dataKey: primaryKey })
    : generateChartSkeletonFromTarget(data, primaryKey)
  const plotData = resolvePlotData(phase, spec.status, skeletonData, data)

  const xAccessor = (d: Record<string, unknown>): Date => {
    const value = d[xDataKey]
    return value instanceof Date ? value : new Date(value as string | number)
  }

  const visiblePlotData = xDomain ? filterDataByXDomain(plotData, xDomain, xAccessor) : plotData
  const xExtent = extent(plotData, (d) => xAccessor(d).getTime())
  const minTime = xDomain ? xDomain[0].getTime() : (xExtent[0] ?? 0)
  const projections = children.flatMap((c) => (c.projection ? [c.projection as ProjectionLineConfig] : []))
  let maxTime = xDomain ? xDomain[1].getTime() : (xExtent[1] ?? minTime)
  // A brush defines the viewport: the projection horizon is not added to it.
  if (!xDomain) maxTime = mergeProjectionXDomainMax(maxTime, projections)
  const candle = spec.candlestick
  const candleSlotCount = xDomain && xDomainSlotCount != null ? xDomainSlotCount : data.length
  const candleSlotWidth = innerWidth / Math.max(candleSlotCount, 1)
  const xScale = candle
    ? scaleTime({ range: [candleSlotWidth / 2, innerWidth - candleSlotWidth / 2], domain: [minTime, maxTime] })
    : scaleTime({ range: [0, innerWidth], domain: [minTime, maxTime] })

  const seriesSourceData = xDomain ? plotData : visiblePlotData
  const bandKeys = bandKeysByAxis(bands)
  const valueKeys = lines.map((line) => line.dataKey)
  for (const keys of Object.values(bandKeys)) for (const k of keys) if (!valueKeys.includes(k)) valueKeys.push(k)
  const renderData = decimateTimeSeries(seriesSourceData, maxRenderPointsForWidth(innerWidth), valueKeys)

  const slotCount = xDomain && xDomainSlotCount != null ? xDomainSlotCount : visiblePlotData.length
  const columnWidth = candle ? candleSlotWidth : slotCount < 2 ? 0 : innerWidth / (slotCount - 1)

  const composedStacked = Boolean(spec.composed?.stacked) && composedBarDataKeys.length > 0
  const composedStackOffsets = composedStacked
    ? (() => {
        const offsets = new Map<number, Map<string, number>>()
        for (let i = 0; i < data.length; i++) {
          const d = data[i]
          if (!d) continue
          const pointOffsets = new Map<string, number>()
          let cumulative = 0
          for (const key of composedBarDataKeys) {
            pointOffsets.set(key, cumulative)
            const v = d[key]
            if (typeof v === "number") cumulative += v
          }
          offsets.set(i, pointOffsets)
        }
        return offsets
      })()
    : undefined
  const composedDomainMax = composedStacked ? composedYScaleDomainMax(data, lines, composedBarDataKeys) : undefined
  const resolveYDomain = (source: Record<string, unknown>[], dataKeys: string[]) => {
    if (candle) return candlestickYDomain(source)
    const axisGroups = groupLinesByYAxisId(lines)
    const usesDefaultOnly = axisGroups.size === 1 && axisGroups.has(DEFAULT_Y_AXIS_ID)
    const configuredMax = spec.composed ? composedDomainMax : spec.yScaleDomainMax
    const domainMax = usesDefaultOnly && configuredMax != null ? configuredMax : undefined
    return resolveTimeSeriesYDomain(source, dataKeys, domainMax)
  }
  const skeletonByAxis = computeYDomainsByAxis({
    lines,
    resolveDomain: (dataKeys) => resolveYDomain(skeletonData, dataKeys)
  }) as Domains
  const baseTargetByAxis = computeYDomainsByAxis({
    extraKeysByAxis: bandKeys,
    lines,
    resolveDomain: (dataKeys) => resolveYDomain(xDomain ? visiblePlotData : data, dataKeys)
  }) as Domains
  let targetByAxis = baseTargetByAxis
  if (projections.length > 0) {
    // Projection paths extend each axis' domain, and an axis only a projection uses gets one.
    targetByAxis = { ...baseTargetByAxis }
    for (const axisId of Object.keys(baseTargetByAxis)) {
      targetByAxis[axisId] = mergeProjectionYDomain(baseTargetByAxis[axisId] ?? [0, 100], projections, axisId)
    }
    for (const config of projections) {
      if (!targetByAxis[config.yAxisId]) {
        targetByAxis[config.yAxisId] = mergeProjectionYDomain([0, 100], projections, config.yAxisId)
      }
    }
  }
  const destination = resolveAnimatedYDestinationDomains(phase, skeletonByAxis, targetByAxis) as Domains
  // In the ready phase the domains on screen lag the target until the tween
  // moves them: a data change shows the old domain for the frame before it.
  const holdReady = phase === "ready" && readyTweenEnabled(spec) && model.yAck != null
  const shown = (model.yShown as Domains | null) ?? (holdReady ? (model.yAck as Domains) : destination)
  const readyPending = holdReady && !domainsEqual(model.yAck as Domains, destination)

  const yScales = buildYScalesFromDomains({ domainsByAxis: shown, innerHeight, lines })
  const yScale = getPrimaryYScale(yScales, scaleLinear({ range: [innerHeight, 0], domain: [0, 100], nice: true }))

  const dateLabels = lazyLabels(visiblePlotData.length, (index) =>
    shortDateFmt.format(xAccessor(visiblePlotData[index] as Record<string, unknown>))
  )

  const composed: ComposedCtx | undefined = spec.composed
    ? {
        barDataKeys: composedBarDataKeys,
        barSize: spec.composed.barSize,
        maxBarSize: spec.composed.maxBarSize,
        barGap: spec.composed.barGap,
        stacked: composedStacked,
        stackOffsets: composedStackOffsets,
        stackGap: spec.composed.stackGap
      }
    : undefined
  let barRevealClipPadding = 0
  if (composed && composedBarDataKeys.length > 0) {
    const barWidth = computeSeriesBarWidth({
      columnWidth,
      ...(spec.composed?.barGap === undefined ? {} : { composedBarGap: spec.composed.barGap }),
      ...(spec.composed?.barSize === undefined ? {} : { composedBarSize: spec.composed.barSize }),
      ...(spec.composed?.maxBarSize === undefined ? {} : { composedMaxBarSize: spec.composed.maxBarSize }),
      dataLength: plotData.length,
      innerWidth,
      seriesCount: composedBarDataKeys.length,
      stacked: composedStacked
    })
    barRevealClipPadding = computeSeriesBarRevealClipPadding({
      barWidth,
      ...(spec.composed?.barGap === undefined ? {} : { gap: spec.composed.barGap }),
      seriesCount: composedBarDataKeys.length,
      stacked: composedStacked
    })
  }

  const out: Layout = {
    composed,
    barRevealClipPadding,
    candleBandWidth: candle ? (candle.candleWidth ?? candleSlotWidth * (1 - candle.candleGap)) : undefined,
    width,
    height,
    innerWidth,
    innerHeight,
    plotData,
    visiblePlotData,
    renderData,
    xScale,
    yScale,
    yScales,
    columnWidth,
    lines,
    bands,
    referenceAreas,
    xAccessor,
    dateLabels,
    skeletonByAxis,
    targetByAxis,
    destination,
    readyPending
  }
  layoutCache.set(spec, { key, yShown: model.yShown, yAck: model.yAck, out })
  return out
}

const interactionInputs = (layout: Layout): InteractionInputs => ({
  xScale: layout.xScale as never,
  yScale: layout.yScale as never,
  yScales: layout.yScales as never,
  data: layout.visiblePlotData,
  lines: layout.lines,
  bands: layout.bands,
  xAccessor: layout.xAccessor
})

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

interface ControllerArgs {
  inputs: string
  phase: string
  /** Changes when the same phase is entered again (a new reveal, a new tween). */
  phaseKey: string
  duration: number
  tween: string
}

interface TweenSpec {
  from: Domains
  to: Domains
  ms: number
  enabled: boolean
}

/**
 * The chart's clock. On the root element it (1) reports props that drive the
 * phase machine (`InputsChanged`), (2) runs the reveal timer while the phase is
 * "revealing", and (3) runs the y-domain tween in the grid-tween phases,
 * sending a `YFrame` per frame and `YSettled` when it ends.
 */
const ControllerMount = Mount.makeStream(
  "ChartController",
  {
    args: {
      inputs: Schema.String,
      phase: Schema.String,
      phaseKey: Schema.String,
      duration: Schema.Number,
      tween: Schema.String
    }
  },
  (_node: Element, args: ControllerArgs, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        const send = (m: ChartMessage) => Queue.offerUnsafe(queue, m)
        let lastInputs = args.inputs
        let timer: ReturnType<typeof setTimeout> | undefined
        let controls: { stop(): void } | undefined
        let lastFrame: Domains | null = null
        const stopPhase = () => {
          if (timer !== undefined) clearTimeout(timer)
          timer = undefined
          controls?.stop()
          controls = undefined
        }
        const startPhase = (a: ControllerArgs) => {
          stopPhase()
          if (a.phase === "revealing") {
            timer = setTimeout(() => send(ChartMessage.RevealFinished()), Math.max(0, a.duration))
            return
          }
          // The grid-tween phases and a ready-phase target change (the view
          // gives a tween spec then) run the y-domain tween.
          const spec = JSON.parse(a.tween) as TweenSpec | null
          if (spec === null) return
          const axisIds = Object.keys(spec.to)
          const settle = () => {
            lastFrame = null
            send(ChartMessage.YSettled({ domains: spec.to }))
          }
          // A tween cut short by a new target continues from the frame on screen.
          const start = a.phase === "ready" && lastFrame ? lastFrame : spec.from
          if (domainsEqual(start, spec.to)) return settle()
          if (!spec.enabled || spec.ms <= 0 || reducedMotion()) return settle()
          const needsTween = axisIds.some((id) => shouldTweenYDomain(start[id] ?? spec.to[id]!, spec.to[id]!))
          if (!needsTween) return settle()
          controls = tween({
            duration: spec.ms / 1000,
            ease: LINE_LOADING_PULSE_EASE,
            onUpdate: (progress) => {
              const next: Domains = {}
              for (const id of axisIds) {
                const from = start[id] ?? spec.to[id]!
                const to = spec.to[id]!
                next[id] = shouldTweenYDomain(from, to)
                  ? [from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress]
                  : to
              }
              lastFrame = next
              send(ChartMessage.YFrame({ domains: next }))
            },
            onComplete: settle
          })
        }
        send(ChartMessage.Mounted())
        startPhase(args)
        let current = args
        yield* Effect.addFinalizer(() => Effect.sync(stopPhase))
        yield* Stream.runForEach(changes, (next: ControllerArgs) =>
          Effect.sync(() => {
            if (next.inputs !== lastInputs) {
              lastInputs = next.inputs
              const parsed = JSON.parse(next.inputs) as {
                status: string
                animationDuration: number
                revealSignature: string
              }
              send(ChartMessage.InputsChanged(parsed))
            }
            if (next.phaseKey !== current.phaseKey) startPhase(next)
            current = next
          })
        )
      })
    )
)

/**
 * Pointer input on the interaction `<g>`: mouse and touch become `Pointer`
 * messages in chart-local x (the plot's left edge is 0). Moves are coalesced
 * to one message per animation frame.
 */
const PointerMount = Mount.makeStream(
  "ChartPointer",
  { args: { enabled: Schema.Boolean, marginLeft: Schema.Number } },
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
        const schedule = (m: ChartMessage) => {
          pending = m
          if (raf !== null) return
          raf = requestAnimationFrame(() => {
            raf = null
            const next = pending
            pending = null
            flushReactTasks()
            if (next) send(next)
          })
        }
        const svgLeft = () => node.ownerSVGElement?.getBoundingClientRect().left ?? 0
        const chartX = (clientX: number) => clientX - svgLeft() - cur.marginLeft - (node.ownerSVGElement?.clientLeft ?? 0)

        const onMove = (e: MouseEvent) => cur.enabled && schedule(ChartMessage.Pointer({ kind: "move", x: chartX(e.clientX) }))
        const onLeave = () => {
          if (!cur.enabled) return
          cancel()
          flushReactTasks()
          cancelLeave = reactTask(() => {
            cancelLeave = null
            send(ChartMessage.Pointer({ kind: "leave", x: 0 }))
          })
        }
        const onDown = (e: MouseEvent) => {
          if (!cur.enabled) return
          cancel()
          flushReactTasks()
          send(ChartMessage.Pointer({ kind: "down", x: chartX(e.clientX) }))
        }
        const onUp = () => {
          if (!cur.enabled) return
          flushReactTasks()
          send(ChartMessage.Pointer({ kind: "up", x: 0 }))
        }
        const onTouch = (kind: "touchstart" | "touchmove") => (e: TouchEvent) => {
          if (!cur.enabled) return
          const first = e.touches[0]
          if (!first) return
          if (e.touches.length === 1 || e.touches.length === 2) e.preventDefault()
          const second = e.touches[1]
          const message = ChartMessage.Pointer({
            kind,
            x: chartX(first.clientX),
            ...(second ? { x2: chartX(second.clientX) } : {})
          })
          if (kind === "touchmove") schedule(message)
          else {
            cancel()
            flushReactTasks()
            send(message)
          }
        }
        const onTouchEnd = () => {
          if (!cur.enabled) return
          cancel()
          flushReactTasks()
          send(ChartMessage.Pointer({ kind: "touchend", x: 0 }))
        }
        const touchStart = onTouch("touchstart")
        const touchMove = onTouch("touchmove")
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("mousemove", onMove)
            node.addEventListener("mouseleave", onLeave)
            node.addEventListener("mousedown", onDown)
            node.addEventListener("mouseup", onUp)
            node.addEventListener("touchstart", touchStart, { passive: false })
            node.addEventListener("touchmove", touchMove, { passive: false })
            node.addEventListener("touchend", onTouchEnd)
          }),
          () =>
            Effect.sync(() => {
              cancel()
              cancelLeave?.()
              cancelLeave = null
              node.removeEventListener("mousemove", onMove)
              node.removeEventListener("mouseleave", onLeave)
              node.removeEventListener("mousedown", onDown)
              node.removeEventListener("mouseup", onUp)
              node.removeEventListener("touchstart", touchStart)
              node.removeEventListener("touchmove", touchMove)
              node.removeEventListener("touchend", onTouchEnd)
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

/** Layer a child belongs to, in tree order. */
const byLayer = (children: ReadonlyArray<ChartChild | null | undefined | false>) => {
  const layers = { defs: [] as ChartChild[], clipExcluded: [] as ChartChild[], underlay: [] as ChartChild[], pre: [] as ChartChild[], post: [] as ChartChild[] }
  for (const child of children) {
    if (child) layers[child.layer].push(child)
  }
  return layers
}

export const TimeSeriesChart = Html.component({
  name: "TimeSeriesChart",
  props: PropsSchema,
  model: Model,
  message: ChartMessage,
  events: ChartEvents
}).make({
  init: ($) => initialModel($.props.spec as TimeSeriesChartSpec),
  update: {
    Resized: ($, { width, height }) => {
      // The first size: the domains on screen in the ready phase start as the target.
      const spec = $.props.spec as TimeSeriesChartSpec
      const model = $.model
      const sized = { ...model, width, height }
      const live = model.yAck == null && width >= 10 && height >= 10 && (model.phase === "ready" || model.phase === "revealing")
      return $.evolve({ width, height, ...(live ? { yAck: computeLayout(spec, sized).destination } : {}) })
    },

    InputsChanged: ($, { status, animationDuration, revealSignature }) => {
      const model = $.model
      const spec = $.props.spec as TimeSeriesChartSpec
      const skip = spec.staticPreview === true
      const prev: PhaseInputs = {
        chartStatus: model.prevStatus as ChartStatus,
        chartPhase: model.phase as ChartPhase,
        animationDuration: model.prevDuration,
        revealSignature: model.prevSignature,
        skipEnterReveal: skip
      }
      const next: PhaseInputs = {
        chartStatus: status as ChartStatus,
        chartPhase: model.phase as ChartPhase,
        animationDuration,
        revealSignature,
        skipEnterReveal: skip
      }
      const base = { prevStatus: status, prevDuration: animationDuration, prevSignature: revealSignature }
      if (phaseInputsEqual(prev, next)) return $.evolve(base)
      const t = resolvePhaseTransition(prev, next, spec.yDomainTweenDuration)
      return phased($, {
        ...base,
        ...phaseChange(spec, model, t.nextPhase),
        ...(t.resetLoaded ? { isLoaded: false } : {}),
        ...(t.bumpConceal ? { concealEpoch: model.concealEpoch + 1 } : {}),
        ...(t.bumpReveal ? { revealEpoch: model.revealEpoch + 1 } : {})
      })
    },

    RevealFinished: ($) => {
      if ($.model.phase !== "revealing") return $.model
      const spec = $.props.spec as TimeSeriesChartSpec
      const yAck = computeLayout(spec, $.model).destination
      return phased($, { phase: "ready", isLoaded: true, yShown: null, yFrom: null, yAck })
    },

    LoadingPulseComplete: ($) => {
      const spec = $.props.spec as TimeSeriesChartSpec
      const next = afterLoadingPulseComplete($.model.phase as ChartPhase)
      if (next === $.model.phase) return $.model
      return phased($, phaseChange(spec, $.model, next, true))
    },

    RevealConcealComplete: ($) => {
      const spec = $.props.spec as TimeSeriesChartSpec
      const next = afterRevealConcealComplete($.model.phase as ChartPhase)
      if (next === $.model.phase) return $.model
      return phased($, phaseChange(spec, $.model, next))
    },

    YFrame: ($, { domains }) => {
      const phase = $.model.phase as ChartPhase
      if (!isYDomainTweenPhase(phase) && phase !== "ready") return $.model
      return $.evolve({ yShown: domains })
    },

    YSettled: ($, { domains }) => {
      const spec = $.props.spec as TimeSeriesChartSpec
      const model = $.model
      // Ready phase: the target tween ended; the domains on screen are the target.
      if (model.phase === "ready") return $.evolve({ yShown: null, yFrom: null, yAck: domains })
      const next = afterYDomainTweenComplete(model.phase as ChartPhase)
      if (next === model.phase) return $.model
      return phased($, {
        ...phaseChange(spec, { ...model, yShown: null }, next),
        ...(next === "revealing" ? { revealEpoch: model.revealEpoch + 1 } : {})
      })
    },

    TargetDomainChanged: ($) => $.model,

    Mounted: ($) => $.emit(ChartEvents.PhaseChanged({ phase: $.model.phase })),

    PulseCycle: ($, { dataKey }) => $.emit(ChartEvents.PulseCycle({ dataKey })),

    BrushUpdated: ($, { id, state, selections }) =>
      $.evolve({ brush: { ...($.model.brush as Record<string, unknown>), [id]: state } }).emit(
        ...(selections as unknown[]).map((payload) => ChartEvents.ChildEvent({ id: "ChartBrush", payload }))
      ),

    SweepPassComplete: ($) => $.evolve({ sweepTick: $.model.sweepTick + 1 }),

    ClearSelection: ($) => $.evolve({ selection: null, dragging: false }),

    TooltipBoxFlipped: ($, { flipped }) => $.evolve({ flipped, flipKey: $.model.flipKey + 1 }),

    TooltipBoxExited: ($) => {
      if ($.model.tooltip !== null) return $.model
      return $.evolve({ boxMounted: false, lastTooltip: null, boxAnchor: null, flipped: null, flipKey: 0 })
    },

    Pointer: ($, { kind, x, x2 }) => {
      const spec = $.props.spec as TimeSeriesChartSpec
      const model = $.model
      const canInteract = model.isLoaded && isChartInteractionPhase(model.phase as ChartPhase)
      if (!canInteract) return $.model
      const inputs = () => interactionInputs(computeLayout(spec, model))
      const withTooltip = (tip: TooltipData | null) => setTooltip(model, tip)
      switch (kind) {
        case "move": {
          if (model.dragging) {
            return $.evolve({ selection: resolveSelection(inputs(), model.dragStartX, x) })
          }
          const tip = resolveTooltipFromX(inputs(), x)
          if (!tip) return $.model
          const key = tooltipDedupeKey(tip)
          if (key === model.lastKey) return $.model
          return $.evolve({ ...withTooltip(tip), lastKey: key })
        }
        case "leave":
          return $.evolve({ ...withTooltip(null), lastKey: null, dragging: false, selection: null })
        case "down":
          return $.evolve({ ...withTooltip(null), lastKey: null, dragging: true, dragStartX: x, selection: null })
        case "up":
          return $.evolve({ dragging: false, selection: null })
        case "touchstart":
        case "touchmove": {
          if (x2 === undefined) {
            const tip = resolveTooltipFromX(inputs(), x)
            if (!tip) return $.model
            const key = tooltipDedupeKey(tip)
            if (key === model.lastKey) return $.model
            return $.evolve({ ...withTooltip(tip), lastKey: key })
          }
          return $.evolve({
            ...(kind === "touchstart" ? { ...withTooltip(null), lastKey: null } : {}),
            selection: resolveSelection(inputs(), x, x2)
          })
        }
        case "touchend":
          return $.evolve({ ...withTooltip(null), lastKey: null, selection: null })
        default:
          return $.model
      }
    }
  },

  view: (h, model) => {
    const spec = h.props.spec as TimeSeriesChartSpec
    const {
      margin,
      animationDuration,
      animationEasing = DEFAULT_ANIMATION_EASING,
      enterTransition,
      aspectRatio,
      className,
      loadingLabel
    } = spec
    const phase = model.phase as ChartPhase

    const showLoadingLabel = Boolean(
      loadingLabel?.trim() &&
        (phase === "loading" || phase === "exiting" || phase === "gridTweenReady" || phase === "revealingLoading")
    )

    const hasSize = model.width >= 10 && model.height >= 10
    let chart: unknown = null
    let overlays: unknown[] = []
    if (hasSize) {
      const layout = computeLayout(spec, model)
      const ctx = makeCtx(h, spec, model, layout)
      const layers = byLayer(spec.children)
      chart = chartSvg(h, spec, model, ctx, layout, layers)
      overlays = spec.children.flatMap((child) => (child && child.overlay ? flat(child.overlay(h, ctx)) : []))
    }

    const interactionKey = `${spec.id}`
    // A ready-phase target change starts a new tween: the key carries the target.
    // A tween cut short by a target equal to the settled one (not pending, but
    // domains still mid-flight on screen) must run back to it, not stay stale.
    const readyTween = hasSize && phase === "ready" && (computeLayout(spec, model).readyPending || model.yShown != null)
    const readyTarget = readyTween ? JSON.stringify(computeLayout(spec, model).destination) : ""
    const phaseKey = `${model.phase}:${model.revealEpoch}:${model.concealEpoch}:${readyTarget}`
    const controller = ControllerMount({
      inputs: JSON.stringify({
        status: spec.status,
        animationDuration,
        revealSignature: spec.revealSignature
      }),
      phase: model.phase,
      phaseKey,
      duration: animationDuration,
      tween: JSON.stringify(
        hasSize && (isYDomainTweenPhase(phase) || readyTween)
          ? ({
              from: isYDomainTweenPhase(phase)
                ? (model.yFrom ?? computeLayout(spec, model).destination)
                : ((model.yShown ?? model.yAck) as Domains),
              to: computeLayout(spec, model).destination,
              ms: spec.yDomainTweenDuration,
              enabled: spec.yDomainTween
            } satisfies TweenSpec)
          : null
      )
    })
    void interactionKey
    void animationEasing
    void enterTransition
    void margin

    return h.div
      .attr("class", cn("relative w-full", className))
      .style({
        ...(aspectRatio ? { aspectRatio } : {}),
        touchAction: "none",
        ...(spec.style ?? {})
      })
      .onMount(controller.pipe(Mount.map((m) => m as never)))
      .children(
        parentSize(h, {
          debounceTime: 10,
          onSize: (size) => ChartMessage.Resized({ width: size.width, height: size.height }),
          children: chart
        }),
        showLoadingLabel
          ? ChartLoadingLabel(h, { exiting: phase !== "loading", ...(loadingLabel === undefined ? {} : { text: loadingLabel }) })
          : null,
        overlays as never
      )
  }
})

// -----------------------------------------------------------------------------
// Pieces of the view
// -----------------------------------------------------------------------------

/**
 * Phase change bookkeeping: entering a y-tween phase starts from the domains
 * on screen now (the previous phase's destination, or a running tween's
 * frame); leaving one drops the tween value.
 */
function phaseChange(spec: TimeSeriesChartSpec, model: Model, next: ChartPhase, _isPulse = false) {
  const shown = (model.yShown as Domains | null) ?? computeLayout(spec, model).destination
  const tweenPhase = isYDomainTweenPhase(next)
  return {
    phase: next,
    yShown: tweenPhase ? shown : null,
    yFrom: tweenPhase ? shown : null,
  }
}

/** `$.evolve(patch)` that also reports a phase change to the owner (`onPhaseChange`). */
function phased($: any, patch: { phase?: string } & Record<string, unknown>) {
  const next = $.evolve(patch)
  return patch.phase !== undefined && patch.phase !== $.model.phase
    ? next.emit(ChartEvents.PhaseChanged({ phase: patch.phase }))
    : next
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

function makeCtx(h: AnyH, spec: TimeSeriesChartSpec, model: Model, layout: Layout): ChartCtx {
  const phase = model.phase as ChartPhase
  return {
    data: layout.visiblePlotData,
    renderData: layout.renderData,
    xScale: layout.xScale as never,
    yScale: layout.yScale as never,
    yScales: layout.yScales as never,
    width: layout.width,
    height: layout.height,
    innerWidth: layout.innerWidth,
    innerHeight: layout.innerHeight,
    margin: spec.margin,
    columnWidth: layout.columnWidth,
    lines: layout.lines,
    bands: layout.bands,
    referenceAreas: layout.referenceAreas,
    chartPhase: phase,
    chartStatus: spec.status,
    loadingLabel: spec.loadingLabel,
    yDomainTweenDuration: spec.yDomainTweenDuration,
    yDomainSkeletonByAxis: layout.skeletonByAxis,
    yDomainTargetByAxis: layout.targetByAxis,
    isLoaded: model.isLoaded,
    animationDuration: spec.animationDuration,
    animationEasing: spec.animationEasing,
    enterTransition: spec.enterTransition,
    revealEpoch: model.revealEpoch,
    sweepTick: model.sweepTick,
    xAccessor: layout.xAccessor,
    dateLabels: layout.dateLabels,
    xDomain: spec.xDomain,
    xDomainSlotCount: spec.xDomainSlotCount,
    tooltipData: model.tooltip as TooltipData | null,
    anchor: model.anchor as TooltipData | null,
    boxAnchor: model.boxAnchor as TooltipData | null,
    lastTooltip: model.lastTooltip as TooltipData | null,
    boxMounted: model.boxMounted,
    boxFlip: { flipped: model.flipped as boolean | null, key: model.flipKey },
    selection: model.selection as ChartSelection | null,
    legendHoveredIndex: spec.legendHoveredIndex ?? null,
    brush: model.brush as Record<string, unknown>,
    msg: ChartMessage as never,
    id: h.id("chart", spec.id),
    canInteract: model.isLoaded && isChartInteractionPhase(phase),
    ...(layout.composed ? { composed: layout.composed } : {}),
    ...(layout.candleBandWidth === undefined ? {} : { candle: { bandWidth: layout.candleBandWidth } })
  }
}

function chartSvg(
  h: AnyH,
  spec: TimeSeriesChartSpec,
  model: Model,
  ctx: ChartCtx,
  layout: Layout,
  layers: ReturnType<typeof byLayer>
) {
  const { margin, animationDuration } = spec
  const { width, height, innerWidth, innerHeight, renderData } = layout
  const phase = model.phase as ChartPhase
  const staticPreview = spec.staticPreview === true
  const clipId = `${spec.clipPathId}-${ctx.id.replace(/:/g, "")}`

  const useClipReveal =
    !staticPreview && spec.candlestick === undefined && renderData.length > 1 && innerWidth > 0 && animationDuration > 0
  const isRevealAnimating = phase === "revealing"
  const isRevealConcealing = phase === "exitingReady" && animationDuration > 0
  const effectiveEnter: Transition =
    spec.enterTransition ??
    ({ ...DEFAULT_CHART_ENTER_TRANSITION, duration: animationDuration / 1000 } as Transition)
  const barPadding = layout.barRevealClipPadding
  const revealClipPadding = spec.xDomain ? barPadding : Math.max(barPadding, SERIES_CLIP_EDGE_BLEED)
  const revealClipPaddingY = Math.max(barPadding, SERIES_CLIP_EDGE_BLEED)

  const renderLayer = (children: ChartChild[]) => children.flatMap((c) => (c.render ? flat(c.render(h, ctx, spec.children.indexOf(c))) : []))

  const canInteract = ctx.canInteract
  return h.svg
    .attrs({ "aria-hidden": "true", class: "overflow-visible", height: String(height), width: String(width) })
    .children(
      h.defs.children(
        renderLayer(layers.defs),
        useClipReveal
          ? ChartRevealClip(h, {
              animating: isRevealAnimating || isRevealConcealing,
              clipPathId: clipId,
              enterTransition: effectiveEnter,
              height: innerHeight,
              mode: isRevealConcealing ? "conceal" : "reveal",
              padding: revealClipPadding,
              paddingY: revealClipPaddingY,
              revealEpoch: isRevealConcealing ? model.concealEpoch : model.revealEpoch,
              targetWidth: innerWidth
            })
          : null
      ),
      h.rect.attrs({ fill: "transparent", height: String(height), width: String(width), x: "0", y: "0" }),
      h.g
        .attrs({
          style: `cursor:${canInteract ? "crosshair" : "default"};touch-action:none`,
          transform: `translate(${margin.left},${margin.top})`
        })
        .onMount(
          PointerMount({ enabled: canInteract, marginLeft: margin.left }).pipe(Mount.map((m) => m as never))
        )
        .children(
          h.rect.attrs({ fill: "transparent", height: String(innerHeight), width: String(innerWidth), x: "0", y: "0" }),
          renderLayer(layers.clipExcluded),
          renderLayer(layers.underlay),
          useClipReveal
            ? h.g.attr("clip-path", `url(#${clipId})`).children(renderLayer(layers.pre))
            : renderLayer(layers.pre),
          renderLayer(layers.post)
        )
    )
}

export { flat, resolveIndexFromX }
export { DEFAULT_CHART_STATUS, DEFAULT_Y_DOMAIN_TWEEN_MS }

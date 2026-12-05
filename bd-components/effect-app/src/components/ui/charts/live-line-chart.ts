import { bisector } from "d3-array"
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { reactTask } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import { DEFAULT_ANIMATION_EASING } from "./animation"
import { type AnyH, type ChartChild, type ChartCtx, type LineConfig, type Margin, type TooltipData } from "./chart-context"
import { hmsTimeFmt, lazyLabels } from "./chart-formatters"
import { flat } from "./chart-keys"
import { parentSize } from "./chart-parent-size"
import { DEFAULT_CHART_LIFECYCLE } from "./chart-phase"
import type { LiveLineProps } from "./live-line"
import { localPointFromSvg } from "./scatter-svg"
import { scaleLinear, scaleTime } from "./visx-scale"
import { wrapSingleYScale } from "./y-axis-scales"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface LiveLinePoint {
  time: number
  value: number
}

export interface LiveLineChartSpec {
  data: LiveLinePoint[]
  value: number
  dataKey: string
  windowSecs: number
  numXTicks: number
  nowOffsetUnits: number
  exaggerate: boolean
  lerpSpeed: number
  margin: Margin
  paused: boolean
  className: string
  style: Record<string, string>
  children: ReadonlyArray<ChartChild | null | undefined | false>
  /** Stable id for the chart's DOM ids and live inputs. */
  id: string
}

// ---------------------------------------------------------------------------
// Helpers (the pure parts of the React chart, unchanged)
// ---------------------------------------------------------------------------

const LERP_SPEED = 0.08
/** Commit interval for the live animation loop (~30fps). */
const LIVE_FRAME_COMMIT_MS = 32

interface AnimFrame {
  now: number
  yMin: number
  yMax: number
  displayValue: number
}

function computeTargetRange(data: LiveLinePoint[], value: number, exaggerate: boolean) {
  if (data.length === 0) return { yMin: 0, yMax: 100 }
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const d of data) {
    if (d.value < min) min = d.value
    if (d.value > max) max = d.value
  }
  if (value < min) min = value
  if (value > max) max = value
  const rawRange = max - min
  const paddingFactor = exaggerate ? 0.03 : 0.15
  const rangePad = rawRange * paddingFactor || (exaggerate ? 0.04 : 10)
  return { yMin: min - rangePad, yMax: max + rangePad }
}

function nextAnimFrame(
  prev: AnimFrame,
  targetRange: { yMin: number; yMax: number },
  targetValue: number,
  speed: number,
  isPaused: boolean
): AnimFrame {
  const nextNow = isPaused ? prev.now : Date.now()
  const nextYMin = targetRange.yMin < prev.yMin ? targetRange.yMin : prev.yMin + (targetRange.yMin - prev.yMin) * speed
  const nextYMax = targetRange.yMax > prev.yMax ? targetRange.yMax : prev.yMax + (targetRange.yMax - prev.yMax) * speed
  const nextValue = prev.displayValue + (targetValue - prev.displayValue) * speed
  return { now: nextNow, yMin: nextYMin, yMax: nextYMax, displayValue: nextValue }
}

function interpolateAtTime(points: LiveLinePoint[], timeSec: number): number | null {
  if (points.length === 0) return null
  const firstPt = points[0] as LiveLinePoint
  const lastPt = points.at(-1) as LiveLinePoint
  if (timeSec <= firstPt.time) return firstPt.value
  if (timeSec >= lastPt.time) return lastPt.value
  let lo = 0
  let hi = points.length - 1
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    const midPt = points[mid]
    if (midPt && midPt.time <= timeSec) lo = mid
    else hi = mid
  }
  const p1 = points[lo]
  if (!p1) return null
  const p2 = points[hi]
  if (!p2) return null
  const dt = p2.time - p1.time
  if (dt === 0) return p1.value
  const t = (timeSec - p1.time) / dt
  return p1.value + (p2.value - p1.value) * t
}

const bisectTime = bisector<LiveLinePoint, number>((d) => d.time).left

function extractLiveLineConfigs(children: LiveLineChartSpec["children"]): LineConfig[] {
  const configs: LineConfig[] = []
  for (const child of children) {
    if (!child) continue
    const props = child.props as LiveLineProps | undefined
    if (child.kind === "LiveLine" && props?.dataKey) {
      configs.push({
        dataKey: props.dataKey,
        stroke: props.stroke || "var(--chart-line-primary, var(--chart-1))",
        strokeWidth: props.strokeWidth || 2
      })
    }
  }
  return configs
}

function liveTooltipKey(tooltip: TooltipData | null, dataKey: string): string | null {
  if (!tooltip) return null
  return `${Math.round(tooltip.x)}:${Math.round(tooltip.yPositions[dataKey] ?? 0)}`
}

function resolveLiveTooltip(
  cursorX: number | null,
  innerWidth: number,
  innerHeight: number,
  frame: AnimFrame,
  leadingMs: number,
  windowMs: number,
  xTickUnitMs: number,
  data: LiveLinePoint[],
  dataKey: string
): TooltipData | null {
  if (cursorX === null || innerWidth <= 0 || innerHeight <= 0) return null

  const domainEndMs = frame.now + leadingMs
  const xScaleNext = scaleTime({
    domain: [new Date(domainEndMs - windowMs), new Date(domainEndMs)],
    range: [0, innerWidth]
  })
  const yScaleNext = scaleLinear({ domain: [frame.yMin, frame.yMax], range: [innerHeight, 0], nice: true })
  const timeMs = xScaleNext.invert(cursorX).getTime()
  const timeSec = timeMs / 1000
  const visible = data.filter((p) => p.time >= (domainEndMs - windowMs) / 1000)
  visible.push({ time: frame.now / 1000, value: frame.displayValue })
  visible.push({ time: (frame.now + xTickUnitMs) / 1000, value: frame.displayValue })
  const val = interpolateAtTime(visible, timeSec)
  if (val === null) return null

  return {
    point: { date: new Date(timeMs), [dataKey]: val },
    index: 0,
    x: cursorX,
    yPositions: { [dataKey]: yScaleNext(val) ?? 0 }
  }
}

// -----------------------------------------------------------------------------
// Live inputs: what the animation loop reads each frame (the React effect's refs)
// -----------------------------------------------------------------------------

interface LiveInputs {
  data: LiveLinePoint[]
  value: number
  dataKey: string
  exaggerate: boolean
  lerpSpeed: number
  leadingMs: number
  windowMs: number
  xTickUnitMs: number
  innerWidth: number
  innerHeight: number
  paused: boolean
}

/** Written by the view each render, read by the frame loop. Keyed by chart id. */
const liveInputs = new Map<string, LiveInputs>()
/** Written by the pointer mount, read by the frame loop (`cursorXRef`, `lastTooltipKeyRef`). */
const cursors = new Map<string, { x: number | null; lastKey: string | null }>()
const cursorOf = (id: string) => {
  let cursor = cursors.get(id)
  if (!cursor) {
    cursor = { x: null, lastKey: null }
    cursors.set(id, cursor)
  }
  return cursor
}

// -----------------------------------------------------------------------------
// Messages and model
// -----------------------------------------------------------------------------

const LiveMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  /** One committed animation frame and/or tooltip (either may be absent). */
  Frame: { frame: Schema.Any, setTooltip: Schema.Boolean, tooltip: Schema.Any },
  /** The pointer left the plot. */
  Left: {},
  TooltipBoxFlipped: { flipped: Schema.Boolean },
  TooltipBoxExited: {}
})
type LiveMessage = typeof LiveMessage.Type

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  frame: Schema.Any,
  tooltip: Schema.Any,
  lastTooltip: Schema.Any,
  anchor: Schema.Any,
  boxAnchor: Schema.Any,
  boxMounted: Schema.Boolean,
  flipped: Schema.Any,
  flipKey: Schema.Number
})
type Model = typeof Model.Type

const initialModel = (spec: LiveLineChartSpec): Model => ({
  width: 0,
  height: 0,
  frame: { now: Date.now(), yMin: 0, yMax: 100, displayValue: spec.value } satisfies AnimFrame,
  tooltip: null,
  lastTooltip: null,
  anchor: null,
  boxAnchor: null,
  boxMounted: false,
  flipped: null,
  flipKey: 0
})

/** Tooltip bookkeeping: `anchor` at the start of a hover, the box stays mounted through its fade-out. */
function tooltipPatch(model: Model, tip: TooltipData | null) {
  if (tip === null) return { tooltip: null }
  return {
    tooltip: tip,
    lastTooltip: tip,
    ...(model.tooltip === null ? { anchor: tip } : {}),
    ...(model.boxMounted ? {} : { boxAnchor: tip, boxMounted: true })
  }
}

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

const sameFrame = (a: AnimFrame, b: AnimFrame) =>
  a.now === b.now && a.yMin === b.yMin && a.yMax === b.yMax && a.displayValue === b.displayValue

/**
 * The animation loop (the React `requestAnimationFrame` effect): each frame it
 * advances the lerped frame and resolves the tooltip under the cursor, and
 * commits a `Frame` message every ~32ms, or at once when the tooltip moved.
 * It starts when the chart has a plot, from `Date.now()`, y 0..100.
 */
const ControllerMount = Mount.makeStream(
  "LiveLineController",
  { args: { active: Schema.Boolean, id: Schema.String } },
  (_node: Element, args, changes) =>
    Stream.callback<LiveMessage>(
      Effect.fnUntraced(function*(queue) {
        const send = (m: LiveMessage) => Queue.offerUnsafe(queue, m)
        let current = args
        let raf: number | null = null
        let anim: AnimFrame | null = null
        let committed: AnimFrame | null = null
        let lastFrameCommit = 0
        let rangeKey: LiveLinePoint[] | null = null
        let rangeValue = Number.NaN
        let rangeExaggerate = false
        let range = { yMin: 0, yMax: 100 }

        const stop = () => {
          if (raf !== null) cancelAnimationFrame(raf)
          raf = null
        }
        const tick = () => {
          const inputs = liveInputs.get(current.id)
          if (!(inputs && anim)) {
            raf = requestAnimationFrame(tick)
            return
          }
          if (rangeKey !== inputs.data || rangeValue !== inputs.value || rangeExaggerate !== inputs.exaggerate) {
            rangeKey = inputs.data
            rangeValue = inputs.value
            rangeExaggerate = inputs.exaggerate
            range = computeTargetRange(inputs.data, inputs.value, inputs.exaggerate)
          }
          const next = nextAnimFrame(anim, range, inputs.value, inputs.lerpSpeed, inputs.paused)
          anim = next
          const cursor = cursorOf(current.id)
          const nextTooltip = resolveLiveTooltip(
            cursor.x,
            inputs.innerWidth,
            inputs.innerHeight,
            next,
            inputs.leadingMs,
            inputs.windowMs,
            inputs.xTickUnitMs,
            inputs.data,
            inputs.dataKey
          )
          const now = performance.now()
          const tooltipKey = liveTooltipKey(nextTooltip, inputs.dataKey)
          const commitFrame = now - lastFrameCommit >= LIVE_FRAME_COMMIT_MS && !(committed && sameFrame(committed, next))
          const commitTooltip = tooltipKey !== cursor.lastKey
          if (commitFrame || commitTooltip) {
            if (commitFrame) {
              lastFrameCommit = now
              committed = next
            }
            if (commitTooltip) cursor.lastKey = tooltipKey
            send(LiveMessage.Frame({ frame: commitFrame ? next : null, setTooltip: commitTooltip, tooltip: nextTooltip }))
          }
          raf = requestAnimationFrame(tick)
        }
        const start = () => {
          stop()
          const inputs = liveInputs.get(current.id)
          anim = { now: Date.now(), yMin: 0, yMax: 100, displayValue: inputs?.value ?? 0 }
          committed = null
          lastFrameCommit = 0
          raf = requestAnimationFrame(tick)
        }
        if (args.active) start()
        yield* Effect.addFinalizer(() => Effect.sync(stop))
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const was = current.active
            current = next
            if (next.active && !was) start()
            else if (!next.active && was) stop()
          })
        )
      })
    )
)

/** Mouse input on the plot `<g>`: the cursor's x goes to the frame loop; leaving clears the tooltip. */
const PointerMount = Mount.makeStream(
  "LiveLinePointer",
  { args: { id: Schema.String, marginLeft: Schema.Number, innerWidth: Schema.Number } },
  (node: SVGGElement, args, changes) =>
    Stream.callback<LiveMessage>(
      Effect.fnUntraced(function*(queue) {
        let cur = args
        const onMove = (e: MouseEvent) => {
          const p = localPointFromSvg(node.ownerSVGElement, e.clientX, e.clientY)
          if (!p) return
          const x = p.x - cur.marginLeft
          cursorOf(cur.id).x = x >= 0 && x <= cur.innerWidth ? x : null
        }
        const onLeave = () => {
          // The refs are written in the handler, as in the original; the state
          // (`setTooltip(null)`) is rendered a task later, as React does.
          const cursor = cursorOf(cur.id)
          cursor.x = null
          cursor.lastKey = null
          reactTask(() => Queue.offerUnsafe(queue, LiveMessage.Left()))
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("mousemove", onMove)
            node.addEventListener("mouseleave", onLeave)
          }),
          () =>
            Effect.sync(() => {
              node.removeEventListener("mousemove", onMove)
              node.removeEventListener("mouseleave", onLeave)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            cur = next
          })
        )
      })
    )
)

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

export const LiveLineChartShell = Html.component({
  name: "LiveLineChartShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Model,
  message: LiveMessage
}).make({
  init: ($) => initialModel($.props.spec as LiveLineChartSpec),
  update: {
    Resized: ($, { width, height }) =>
      $.model.width === width && $.model.height === height ? $.model : $.evolve({ width, height }),

    Frame: ($, { frame, setTooltip, tooltip }) => {
      const patch = {
        ...(frame ? { frame } : {}),
        ...(setTooltip ? tooltipPatch($.model, tooltip as TooltipData | null) : {})
      }
      return Object.keys(patch).length === 0 ? $.model : $.evolve(patch)
    },

    Left: ($) => $.evolve(tooltipPatch($.model, null)),

    TooltipBoxFlipped: ($, { flipped }) => $.evolve({ flipped, flipKey: $.model.flipKey + 1 }),

    TooltipBoxExited: ($) => {
      if ($.model.tooltip !== null) return $.model
      return $.evolve({ boxMounted: false, lastTooltip: null, boxAnchor: null, flipped: null, flipKey: 0 })
    }
  },

  view: (h, model) => {
    const spec = h.props.spec as LiveLineChartSpec
    const { margin } = spec
    const innerWidth = model.width - margin.left - margin.right
    const innerHeight = model.height - margin.top - margin.bottom
    const hasPlot = innerWidth > 0 && innerHeight > 0
    const windowMs = spec.windowSecs * 1000
    const xTickUnitMs = windowMs / (spec.numXTicks - 1)
    const leadingMs = spec.nowOffsetUnits * xTickUnitMs

    liveInputs.set(spec.id, {
      data: spec.data,
      value: spec.value,
      dataKey: spec.dataKey,
      exaggerate: spec.exaggerate,
      lerpSpeed: spec.lerpSpeed,
      leadingMs,
      windowMs,
      xTickUnitMs,
      innerWidth,
      innerHeight,
      paused: spec.paused
    })

    let chart: unknown = null
    let overlays: unknown[] = []
    if (hasPlot) {
      const ctx = makeCtx(h, spec, model, innerWidth, innerHeight, windowMs, xTickUnitMs, leadingMs)
      chart = chartSvg(h, spec, ctx)
      overlays = spec.children.flatMap((child) => (child && child.overlay ? flat(child.overlay(h, ctx)) : []))
    }
    const controller = ControllerMount({ active: hasPlot, id: spec.id })
    return h.div
      .attr("class", cn("relative w-full", spec.className))
      .style({ height: "300px", touchAction: "none", ...spec.style })
      .onMount(controller.pipe(Mount.map((m) => m as never)))
      .children(
        parentSize(h, {
          debounceTime: 10,
          onSize: (size) => LiveMessage.Resized({ width: size.width, height: size.height }),
          children: chart
        }),
        overlays as never
      )
  }
})

function makeCtx(
  h: AnyH,
  spec: LiveLineChartSpec,
  model: Model,
  innerWidth: number,
  innerHeight: number,
  windowMs: number,
  xTickUnitMs: number,
  leadingMs: number
): ChartCtx {
  const { margin, data, dataKey } = spec
  const frame = model.frame as AnimFrame
  const domainEndMs = frame.now + leadingMs

  const xScale = scaleTime({
    domain: [new Date(domainEndMs - windowMs), new Date(domainEndMs)],
    range: [0, innerWidth]
  })
  const yScale = scaleLinear({ domain: [frame.yMin, frame.yMax], range: [innerHeight, 0], nice: true })

  // Two virtual points: "now" (where the live dot sits) and "now + 1 unit" (the line fades into it).
  const windowStart = domainEndMs - windowMs
  let startIdx = bisectTime(data, windowStart / 1000, 0)
  if (startIdx > 0) startIdx--
  const records: Record<string, unknown>[] = data.slice(startIdx).map((p) => ({
    date: new Date(p.time * 1000),
    [dataKey]: p.value
  }))
  records.push({ date: new Date(frame.now), [dataKey]: frame.displayValue })
  records.push({ date: new Date(frame.now + xTickUnitMs), [dataKey]: frame.displayValue })

  const xAccessor = (d: Record<string, unknown>): Date => (d.date instanceof Date ? d.date : new Date(d.date as number))
  const dateLabels = lazyLabels(records.length, (index) => hmsTimeFmt.format(xAccessor(records[index] as Record<string, unknown>)))
  const columnWidth = records.length < 2 ? 0 : innerWidth / (records.length - 1)

  return {
    ...DEFAULT_CHART_LIFECYCLE,
    data: records,
    renderData: records,
    xScale: xScale as never,
    yScale: yScale as never,
    yScales: wrapSingleYScale(yScale) as never,
    width: model.width,
    height: model.height,
    innerWidth,
    innerHeight,
    margin,
    columnWidth,
    lines: extractLiveLineConfigs(spec.children),
    bands: [],
    referenceAreas: spec.children.flatMap((c) => (c && c.referenceArea ? [c.referenceArea] : [])),
    isLoaded: true,
    animationDuration: 0,
    animationEasing: DEFAULT_ANIMATION_EASING,
    enterTransition: undefined,
    revealEpoch: 1,
    sweepTick: 0,
    xAccessor,
    dateLabels,
    tooltipData: model.tooltip as TooltipData | null,
    anchor: model.anchor as TooltipData | null,
    boxAnchor: model.boxAnchor as TooltipData | null,
    lastTooltip: model.lastTooltip as TooltipData | null,
    boxMounted: model.boxMounted,
    boxFlip: { flipped: model.flipped as boolean | null, key: model.flipKey },
    selection: null,
    legendHoveredIndex: null,
    brush: {},
    msg: LiveMessage as never,
    id: h.id("chart", spec.id),
    canInteract: true
  }
}

function chartSvg(h: AnyH, spec: LiveLineChartSpec, ctx: ChartCtx) {
  const { margin } = spec
  const { width, height, innerWidth, innerHeight } = ctx
  const layers = {
    defs: [] as ChartChild[],
    clipExcluded: [] as ChartChild[],
    underlay: [] as ChartChild[],
    pre: [] as ChartChild[],
    post: [] as ChartChild[]
  }
  for (const child of spec.children) if (child) layers[child.layer].push(child)
  const renderLayer = (children: ChartChild[]) =>
    children.flatMap((c) => (c.render ? flat(c.render(h, ctx, spec.children.indexOf(c))) : []))
  const defs = renderLayer(layers.defs)
  return h.svg
    .attrs({ "aria-hidden": "true", class: "overflow-visible", height: String(height), width: String(width) })
    .children(
      defs.length > 0 ? h.defs.children(defs) : "",
      h.g
        .attrs({ style: "cursor:crosshair", transform: `translate(${margin.left},${margin.top})` })
        .onMount(
          PointerMount({ id: spec.id, marginLeft: margin.left, innerWidth }).pipe(Mount.map((m) => m as never))
        )
        .children(
          h.rect.attrs({ fill: "transparent", height: String(innerHeight), width: String(innerWidth), x: "0", y: "0" }),
          renderLayer(layers.clipExcluded),
          renderLayer(layers.underlay),
          renderLayer(layers.pre),
          renderLayer(layers.post)
        )
    )
}

// -----------------------------------------------------------------------------
// Public component
// -----------------------------------------------------------------------------

export interface LiveLineChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Streaming data: array of { time: unixSeconds, value } */
  data: LiveLinePoint[]
  /** Latest value (smoothly interpolated to) */
  value: number
  /** Key used for the value field in context data. Default: "value" */
  dataKey?: string
  /** Visible time window in seconds. Default: 30 */
  window?: number
  /** Number of X-axis ticks (used to compute leading offset). Default: 5 */
  numXTicks?: number
  /** Leading offset in X-tick units (0 = now at right edge). Default: 0 */
  nowOffsetUnits?: number
  /** Tight Y-axis. Default: false */
  exaggerate?: boolean
  /** Interpolation speed (0-1). Default: 0.08 */
  lerpSpeed?: number
  /** Chart margins */
  margin?: Partial<Margin>
  /** Freeze chart scrolling. Default: false */
  paused?: boolean
  /** Child components (LiveLine, Grid, ChartTooltip, LiveXAxis, LiveYAxis, etc.) */
  children: ReadonlyArray<ChartChild | null | undefined | false>
  className?: string
  style?: Record<string, string>
}

const DEFAULT_MARGIN: Margin = { top: 24, right: 16, bottom: 32, left: 16 }

/** `LiveLineChart(h, { key, data, value, children: [Grid(), LiveLine({ dataKey: "value" }), LiveXAxis(), ChartTooltip()] })`. */
export function LiveLineChart(h: AnyH, props: LiveLineChartProps) {
  const spec: LiveLineChartSpec = {
    data: props.data,
    value: props.value,
    dataKey: props.dataKey ?? "value",
    windowSecs: props.window ?? 30,
    numXTicks: props.numXTicks ?? 5,
    nowOffsetUnits: props.nowOffsetUnits ?? 0,
    exaggerate: props.exaggerate ?? false,
    lerpSpeed: props.lerpSpeed ?? LERP_SPEED,
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    paused: props.paused ?? false,
    className: props.className ?? "",
    style: props.style ?? {},
    children: props.children,
    id: props.key
  }
  return LiveLineChartShell(h, { key: props.key, props: { spec } } as never)
}

export { LiveLine, type LiveLineProps } from "./live-line"

export default LiveLineChart

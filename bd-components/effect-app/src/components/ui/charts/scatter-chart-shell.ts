import { bisector } from "d3-array"
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import type { Transition } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { DEFAULT_ANIMATION_EASING } from "./animation"
import {
  type AnyH,
  type ChartChild,
  type ChartCtx,
  type ChartSelection,
  type LineConfig,
  type Margin,
  type TooltipData
} from "./chart-context"
import { lazyLabels, shortDateFmt } from "./chart-formatters"
import { flat } from "./chart-keys"
import { ChartMessage } from "./chart-message"
import { parentSize } from "./chart-parent-size"
import { DEFAULT_CHART_LIFECYCLE } from "./chart-phase"
import {
  minDistinctStepRatio,
  type ResolvedScatterJitterConfig,
  type ScatterJitterOffsets,
  scatterJitterRangePadding
} from "./scatter-jitter"
import { localPointFromSvg } from "./scatter-svg"
import { tooltipDedupeKey } from "./use-scheduled-tooltip"
import { resolveScatterTooltip, resolveSelection, type ScatterInteractionInputs } from "./use-scatter-chart-interaction"
import { scaleLinear, scaleTime } from "./visx-scale"
import { buildYScalesForLines, getPrimaryYScale } from "./y-axis-scales"
import { flushReactTasks, reactTask } from "@/lib/react-task"

export interface ScatterChartSpec {
  data: Record<string, unknown>[]
  xDataKey: string
  margin: Margin
  animationDuration: number
  animationEasing?: string | undefined
  enterTransition?: Transition | undefined
  revealSignature: string
  aspectRatio: string
  className: string
  /** One config per `Scatter` child (colour, radius, axis). */
  lines: LineConfig[]
  jitter: ResolvedScatterJitterConfig | null
  /** X-axis tick / date-pill label formatter. Default: "Jan 1" */
  formatXLabel?: ((date: Date) => string) | undefined
  children: ReadonlyArray<ChartChild | null | undefined | false>
  legendHoveredIndex?: number | null | undefined
  /** Stable id for the chart's DOM ids. */
  id: string
}

/** What the chart reports to its owner (`onEmit`). */
export const ScatterEvents = UiSchema.TaggedEnum({
  /** `onPhaseChange`: "revealing" or "ready", on mount and after each change. */
  PhaseChanged: { phase: Schema.String }
})

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  isLoaded: Schema.Boolean,
  revealEpoch: Schema.Number,
  prevDuration: Schema.Number,
  prevSignature: Schema.String,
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
  lastKey: Schema.Any
})
type Model = typeof Model.Type

const initialModel = (spec: ScatterChartSpec): Model => ({
  width: 0,
  height: 0,
  // A zero-duration reveal is loaded from the first render.
  isLoaded: spec.animationDuration <= 0,
  revealEpoch: 1,
  prevDuration: spec.animationDuration,
  prevSignature: spec.revealSignature,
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
  lastKey: null
})

// -----------------------------------------------------------------------------
// Layout (scales, labels): a pure function of the spec and the size
// -----------------------------------------------------------------------------

interface Layout {
  width: number
  height: number
  innerWidth: number
  innerHeight: number
  xScale: ReturnType<typeof scaleTime>
  yScale: ReturnType<typeof scaleLinear>
  yScales: Record<string, ReturnType<typeof scaleLinear>>
  columnWidth: number
  xAccessor: (d: Record<string, unknown>) => Date
  dateLabels: ArrayLike<string> & { readonly length: number }
  jitterOffsets: ScatterJitterOffsets | null
}

const layoutCache = new WeakMap<object, { key: string; out: Layout }>()

function computeLayout(spec: ScatterChartSpec, model: Model): Layout {
  const key = `${model.width}|${model.height}`
  const cached = layoutCache.get(spec)
  if (cached && cached.key === key) return cached.out

  const { margin, data, xDataKey, lines, jitter } = spec
  const width = model.width
  const height = model.height
  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom

  const xAccessor = (d: Record<string, unknown>): Date => {
    const value = d[xDataKey]
    return value instanceof Date ? value : new Date(value as string | number)
  }

  const baseRangePadding = lines.length === 0 ? 12 : Math.max(...lines.map((line) => line.strokeWidth ?? 5)) + 10
  const stepRatio = jitter && jitter.x > 0 ? minDistinctStepRatio(data.map((d) => xAccessor(d).getTime())) : 0
  const xRangePadding = scatterJitterRangePadding(baseRangePadding, innerWidth, stepRatio, jitter?.x ?? 0)

  const dates = data.map((d) => xAccessor(d))
  const minTime = Math.min(...dates.map((d) => d.getTime()))
  const maxTime = Math.max(...dates.map((d) => d.getTime()))
  const xScale = scaleTime({
    range: [xRangePadding, Math.max(xRangePadding, innerWidth - xRangePadding)],
    domain: [minTime, maxTime]
  })

  const jitterOffsets: ScatterJitterOffsets | null = jitter
    ? {
        x: (jitter.x / 2) * Math.max(0, innerWidth - 2 * xRangePadding) * stepRatio,
        y: jitter.y,
        seed: jitter.seed
      }
    : null

  const columnWidth = data.length < 2 ? 0 : innerWidth / (data.length - 1)

  const yScales = buildYScalesForLines({
    lines,
    data,
    innerHeight,
    resolveDomain: (dataKeys) => {
      let maxValue = 0
      for (const d of data) {
        for (const k of dataKeys) {
          const value = d[k]
          if (typeof value === "number" && value > maxValue) maxValue = value
        }
      }
      const top = maxValue <= 0 ? 100 : maxValue * 1.1
      return [0, top]
    }
  })
  const yScale = getPrimaryYScale(yScales, scaleLinear({ range: [innerHeight, 0], domain: [0, 100] }))

  const dateLabels = lazyLabels(data.length, (index) => {
    const date = xAccessor(data[index] as Record<string, unknown>)
    return spec.formatXLabel ? spec.formatXLabel(date) : shortDateFmt.format(date)
  })

  const out: Layout = {
    width,
    height,
    innerWidth,
    innerHeight,
    xScale,
    yScale,
    yScales,
    columnWidth,
    xAccessor,
    dateLabels,
    jitterOffsets
  }
  layoutCache.set(spec, { key, out })
  return out
}

const interactionInputs = (spec: ScatterChartSpec, layout: Layout): ScatterInteractionInputs => ({
  xScale: layout.xScale as never,
  yScale: layout.yScale as never,
  yScales: layout.yScales as never,
  data: spec.data,
  lines: spec.lines,
  xAccessor: layout.xAccessor,
  jitter: layout.jitterOffsets
})

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

const bisectDate = (xAccessor: (d: Record<string, unknown>) => Date) =>
  bisector<Record<string, unknown>, Date>((d) => xAccessor(d)).left
void bisectDate

interface ControllerArgs {
  active: boolean
  duration: number
  signature: string
}

/**
 * The chart's clock: the reveal timer (the React `setTimeout` effect keyed on
 * `animationDuration` and `revealSignature`). It starts when the chart has a
 * size, as the React inner component mounts then.
 */
const ControllerMount = Mount.makeStream(
  "ScatterController",
  { args: { active: Schema.Boolean, duration: Schema.Number, signature: Schema.String } },
  (_node: Element, args: ControllerArgs, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        const send = (m: ChartMessage) => Queue.offerUnsafe(queue, m)
        let timer: ReturnType<typeof setTimeout> | undefined
        const stop = () => {
          if (timer !== undefined) clearTimeout(timer)
          timer = undefined
        }
        const arm = (a: ControllerArgs) => {
          stop()
          if (a.active) timer = setTimeout(() => send(ChartMessage.RevealFinished()), Math.max(0, a.duration))
        }
        let current = args
        if (args.active) send(ChartMessage.Mounted())
        arm(args)
        yield* Effect.addFinalizer(() => Effect.sync(stop))
        yield* Stream.runForEach(changes, (next: ControllerArgs) =>
          Effect.sync(() => {
            const changed = next.duration !== current.duration || next.signature !== current.signature
            if (next.active && !current.active) send(ChartMessage.Mounted())
            if (next.active && changed) {
              send(
                ChartMessage.InputsChanged({
                  status: "ready",
                  animationDuration: next.duration,
                  revealSignature: next.signature
                })
              )
            }
            if (changed || next.active !== current.active) arm(next)
            current = next
          })
        )
      })
    )
)

/**
 * Pointer input on the interaction `<g>`: mouse and touch become `Pointer`
 * messages in chart-local coordinates (the plot's top-left is 0, 0). Moves are
 * coalesced to one message per animation frame.
 */
const PointerMount = Mount.makeStream(
  "ScatterPointer",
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
        const point = (clientX: number, clientY: number) => {
          const p = localPointFromSvg(node.ownerSVGElement, clientX, clientY)
          return p ? { x: p.x - cur.marginLeft, y: p.y - cur.marginTop } : null
        }
        const onMove = (e: MouseEvent) => {
          if (!cur.enabled) return
          const p = point(e.clientX, e.clientY)
          if (p) schedule(ChartMessage.Pointer({ kind: "move", x: p.x, y: p.y }))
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
        const onDown = (e: MouseEvent) => {
          if (!cur.enabled) return
          const p = point(e.clientX, e.clientY)
          if (!p) return
          cancel()
          flushReactTasks()
          send(ChartMessage.Pointer({ kind: "down", x: p.x, y: p.y }))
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
          const p = point(first.clientX, first.clientY)
          if (!p) return
          const second = e.touches[1]
          const p2 = second ? point(second.clientX, second.clientY) : null
          if (second && !p2) return
          const message = ChartMessage.Pointer({ kind, x: p.x, y: p.y, ...(p2 ? { x2: p2.x } : {}) })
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

export const ScatterChartShell = Html.component({
  name: "ScatterChartShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Model,
  message: ChartMessage,
  events: ScatterEvents
}).make({
  init: ($) => initialModel($.props.spec as ScatterChartSpec),
  update: {
    Resized: ($, { width, height }) =>
      $.model.width === width && $.model.height === height ? $.model : $.evolve({ width, height }),

    InputsChanged: ($, { animationDuration, revealSignature }) => {
      const model = $.model
      if (model.prevDuration === animationDuration && model.prevSignature === revealSignature) return $.model
      const isLoaded = animationDuration <= 0
      const next = $.evolve({
        revealEpoch: model.revealEpoch + 1,
        isLoaded,
        prevDuration: animationDuration,
        prevSignature: revealSignature
      })
      return isLoaded !== model.isLoaded
        ? next.emit(ScatterEvents.PhaseChanged({ phase: isLoaded ? "ready" : "revealing" }))
        : next
    },

    RevealFinished: ($) => {
      if ($.model.isLoaded) return $.model
      return $.evolve({ isLoaded: true }).emit(ScatterEvents.PhaseChanged({ phase: "ready" }))
    },

    Mounted: ($) => $.emit(ScatterEvents.PhaseChanged({ phase: $.model.isLoaded ? "ready" : "revealing" })),

    // Messages of the time-series phase machine: a scatter chart has no phases.
    LoadingPulseComplete: ($) => $.model,
    PulseCycle: ($) => $.model,
    RevealConcealComplete: ($) => $.model,
    YFrame: ($) => $.model,
    YSettled: ($) => $.model,
    TargetDomainChanged: ($) => $.model,
    SweepPassComplete: ($) => $.model,
    BrushUpdated: ($) => $.model,

    ClearSelection: ($) => $.evolve({ selection: null, dragging: false }),

    TooltipBoxFlipped: ($, { flipped }) => $.evolve({ flipped, flipKey: $.model.flipKey + 1 }),

    TooltipBoxExited: ($) => {
      if ($.model.tooltip !== null) return $.model
      return $.evolve({ boxMounted: false, lastTooltip: null, boxAnchor: null, flipped: null, flipKey: 0 })
    },

    Pointer: ($, { kind, x, x2, y }) => {
      const spec = $.props.spec as ScatterChartSpec
      const model = $.model
      if (!model.isLoaded) return $.model
      const inputs = () => interactionInputs(spec, computeLayout(spec, model))
      const withTooltip = (tip: TooltipData | null) => setTooltip(model, tip)
      const hover = (px: number, py: number) => {
        const tip = resolveScatterTooltip(inputs(), px, py)
        if (!tip) return $.model
        const key = tooltipDedupeKey(tip)
        if (key === model.lastKey) return $.model
        return $.evolve({ ...withTooltip(tip), lastKey: key })
      }
      switch (kind) {
        case "move":
          if (model.dragging) return $.evolve({ selection: resolveSelection(inputs(), model.dragStartX, x) })
          return hover(x, y ?? 0)
        case "leave":
          return $.evolve({ ...withTooltip(null), lastKey: null, dragging: false, selection: null })
        case "down":
          return $.evolve({ ...withTooltip(null), lastKey: null, dragging: true, dragStartX: x, selection: null })
        case "up":
          return $.evolve({ dragging: false, selection: null })
        case "touchstart":
        case "touchmove":
          if (x2 === undefined) return hover(x, y ?? 0)
          return $.evolve({
            ...(kind === "touchstart" ? { ...withTooltip(null), lastKey: null } : {}),
            selection: resolveSelection(inputs(), x, x2)
          })
        case "touchend":
          return $.evolve({ ...withTooltip(null), lastKey: null, selection: null })
        default:
          return $.model
      }
    }
  },

  view: (h, model) => {
    const spec = h.props.spec as ScatterChartSpec
    const hasSize = model.width >= 10 && model.height >= 10
    let chart: unknown = null
    let overlays: unknown[] = []
    if (hasSize) {
      const layout = computeLayout(spec, model)
      const ctx = makeCtx(h, spec, model, layout)
      chart = chartSvg(h, spec, ctx, layout)
      overlays = spec.children.flatMap((child) => (child && child.overlay ? flat(child.overlay(h, ctx)) : []))
    }
    const controller = ControllerMount({
      active: model.width > 0 && model.height > 0,
      duration: spec.animationDuration,
      signature: spec.revealSignature
    })
    return h.div
      .attr("class", cn("relative w-full", spec.className))
      .style({ aspectRatio: spec.aspectRatio, touchAction: "none" })
      .onMount(controller.pipe(Mount.map((m) => m as never)))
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

function makeCtx(h: AnyH, spec: ScatterChartSpec, model: Model, layout: Layout): ChartCtx {
  return {
    ...DEFAULT_CHART_LIFECYCLE,
    yDomainSkeletonByAxis: { left: [0, 100] },
    yDomainTargetByAxis: { left: [0, 100] },
    data: spec.data,
    renderData: spec.data,
    xScale: layout.xScale as never,
    yScale: layout.yScale as never,
    yScales: layout.yScales as never,
    width: layout.width,
    height: layout.height,
    innerWidth: layout.innerWidth,
    innerHeight: layout.innerHeight,
    margin: spec.margin,
    columnWidth: layout.columnWidth,
    lines: spec.lines,
    bands: [],
    referenceAreas: spec.children.flatMap((c) => (c && c.referenceArea ? [c.referenceArea] : [])),
    isLoaded: model.isLoaded,
    animationDuration: spec.animationDuration,
    animationEasing: spec.animationEasing ?? DEFAULT_ANIMATION_EASING,
    enterTransition: spec.enterTransition,
    revealEpoch: model.revealEpoch,
    sweepTick: 0,
    xAccessor: layout.xAccessor,
    dateLabels: layout.dateLabels,
    tooltipData: model.tooltip as TooltipData | null,
    anchor: model.anchor as TooltipData | null,
    boxAnchor: model.boxAnchor as TooltipData | null,
    lastTooltip: model.lastTooltip as TooltipData | null,
    boxMounted: model.boxMounted,
    boxFlip: { flipped: model.flipped as boolean | null, key: model.flipKey },
    selection: model.selection as ChartSelection | null,
    legendHoveredIndex: spec.legendHoveredIndex ?? null,
    brush: {},
    msg: ChartMessage as never,
    id: h.id("chart", spec.id),
    canInteract: model.isLoaded,
    jitter: layout.jitterOffsets,
    nearestPointHover: layout.jitterOffsets !== null
  }
}

function chartSvg(h: AnyH, spec: ScatterChartSpec, ctx: ChartCtx, layout: Layout) {
  const { margin } = spec
  const { width, height, innerWidth, innerHeight } = layout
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
  const canInteract = ctx.canInteract
  const defs = renderLayer(layers.defs)
  return h.svg
    .attrs({ "aria-hidden": "true", class: "overflow-visible", height: String(height), width: String(width) })
    .children(
      defs.length > 0 ? h.defs.children(defs) : "",
      h.rect.attrs({ fill: "transparent", height: String(height), width: String(width), x: "0", y: "0" }),
      h.g
        .attrs({
          style: `cursor:${canInteract ? "crosshair" : "default"};touch-action:none`,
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
          renderLayer(layers.pre),
          renderLayer(layers.post)
        )
    )
}

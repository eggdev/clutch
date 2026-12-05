import { animate } from "motion"
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import type { AnyH, ChartChild, ChartCtx } from "./chart-context"

// ---------------------------------------------------------------------------
// Interval picker (inspired by liveline's pickInterval)
// Finds a "nice" step size that keeps labels ~minGap pixels apart.
// Uses hysteresis: keeps the previous interval if it still fits, preventing
// jittery step changes when the range oscillates near a boundary.
// ---------------------------------------------------------------------------

function pickNiceInterval(valRange: number, chartHeight: number, minGap: number, prevInterval: number): number {
  if (valRange <= 0 || chartHeight <= 0) return 1
  const pxPerUnit = chartHeight / valRange

  // Keep previous interval if it still produces reasonable spacing
  if (prevInterval > 0) {
    const px = prevInterval * pxPerUnit
    if (px >= minGap * 0.5 && px <= minGap * 3) return prevInterval
  }

  // Try multiple divisor sequences to find the best nice step
  const divisorSets = [
    [2, 2.5, 2],
    [2, 2, 2.5],
    [2.5, 2, 2]
  ]
  let best = Number.POSITIVE_INFINITY
  for (const divs of divisorSets) {
    let span = 10 ** Math.ceil(Math.log10(valRange))
    let i = 0
    let d = divs[i % 3] ?? 2
    while ((span / d) * pxPerUnit >= minGap) {
      span /= d
      i++
      d = divs[i % 3] ?? 2
    }
    if (span < best) best = span
  }
  return best === Number.POSITIVE_INFINITY ? valRange / 5 : best
}

// ---------------------------------------------------------------------------
// Edge fade: labels near the top/bottom of the chart area fade out
// ---------------------------------------------------------------------------

const EDGE_FADE_PX = 28

function edgeOpacity(y: number, chartHeight: number): number {
  const fromEdge = Math.min(y, chartHeight - y)
  if (fromEdge >= EDGE_FADE_PX) return 1
  if (fromEdge <= 0) return 0
  return fromEdge / EDGE_FADE_PX
}

export interface LiveYAxisProps {
  /** Minimum pixel gap between labels. Default: 36 */
  minGap?: number
  /** Position. Default: "left" */
  position?: "left" | "right"
  /** Value formatter */
  formatValue?: (v: number) => string
  /** Allow decimal tick values. Default: true */
  allowDecimals?: boolean
}

const tickSpring = { type: "spring" as const, stiffness: 180, damping: 24 }

interface Tick {
  value: number
  y: number
  label: string
  key: string
  edgeAlpha: number
}

/** Last picked interval per axis (the React axis keeps it in state for the hysteresis). */
const intervals = new Map<string, number>()

/** Y-axis value labels along the left or right edge: they glide with the live domain and fade at the edges. */
export function LiveYAxis(props: LiveYAxisProps = {}): ChartChild {
  return { kind: "LiveYAxis", layer: "clipExcluded", overlay: (h, ctx) => renderLiveYAxis(h, ctx, props) }
}

function renderLiveYAxis(h: AnyH, ctx: ChartCtx, props: LiveYAxisProps) {
  const { minGap = 36, position = "left", formatValue = (v: number) => v.toFixed(2), allowDecimals = true } = props
  const { yScale, margin, innerHeight } = ctx
  const axisKey = `${ctx.id}-live-y-${position}`

  const domain = yScale.domain() as [number, number]
  const minVal = domain[0]
  const maxVal = domain[1]
  const valRange = maxVal - minVal

  // Pick a nice interval with hysteresis
  const interval = pickNiceInterval(valRange, innerHeight, minGap, intervals.get(axisKey) ?? 0)
  intervals.set(axisKey, interval)

  const tickValues: number[] = []
  if (interval > 0 && valRange > 0) {
    const expandedMin = minVal - interval * 0.5
    const expandedMax = maxVal + interval * 0.5
    const first = Math.ceil(expandedMin / interval) * interval
    for (let v = first; v <= expandedMax; v += interval) {
      const rounded = Math.round(v * 1e10) / 1e10
      if (!Number.isInteger(rounded) && !allowDecimals) continue
      tickValues.push(rounded)
    }
  }

  // Pixel positions update every frame for smooth movement
  const ticks: Tick[] = tickValues
    .map((value) => {
      const y = yScale(value) ?? 0
      return { value, y, label: formatValue(value), key: value.toPrecision(10), edgeAlpha: edgeOpacity(y, innerHeight) }
    })
    .filter((t) => t.y >= -10 && t.y <= innerHeight + 10)

  return LiveYAxisLabels(h, {
    key: axisKey,
    props: { ticks, isLeft: position === "left", side: position === "left" ? margin.left : margin.right, top: margin.top, height: innerHeight }
  } as never)
}

// -----------------------------------------------------------------------------
// Labels with enter / exit (the React axis's `AnimatePresence initial={false}`)
// -----------------------------------------------------------------------------

const LabelsMessage = UiSchema.TaggedEnum({
  /** The labels mounted: those of the first render show without the enter animation. */
  Mounted: { keys: Schema.Array(Schema.String) },
  /** The label set changed: `removed` labels (with their last render) fade out. */
  Observed: { keys: Schema.Array(Schema.String), removed: Schema.Any },
  ExitDone: { key: Schema.String }
})

/** Watches the label set from the container: the renderer drops an element the view stops emitting. */
const LabelsObserver = Mount.makeStream(
  "LiveYAxisLabels",
  { args: { snapshot: Schema.String } },
  (_node: Element, args, changes) =>
    Stream.callback<typeof LabelsMessage.Type>(
      Effect.fnUntraced(function*(queue) {
        const send = (m: typeof LabelsMessage.Type) => Queue.offerUnsafe(queue, m)
        let known = JSON.parse(args.snapshot) as Tick[]
        send(LabelsMessage.Mounted({ keys: known.map((t) => t.key) }))
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const nextTicks = JSON.parse(next.snapshot) as Tick[]
            const nextKeys = new Set(nextTicks.map((t) => t.key))
            const knownKeys = new Set(known.map((t) => t.key))
            const removed = known.filter((t) => !nextKeys.has(t.key))
            const added = nextTicks.some((t) => !knownKeys.has(t.key))
            if (removed.length > 0 || added) send(LabelsMessage.Observed({ keys: [...nextKeys], removed }))
            known = nextTicks
          })
        )
      })
    )
)

/**
 * One label's motion (`animate={{ opacity, y }}`, `initial={{ opacity: 0, y }}`,
 * `exit={{ opacity: 0 }}`, all on the spring): the element carries no opacity or
 * transform of its own, so the mount owns both.
 */
const LabelMount = Mount.makeStream(
  "LiveYAxisLabel",
  {
    args: {
      key: Schema.String,
      present: Schema.Boolean,
      opacity: Schema.Number,
      y: Schema.Number,
      /** Present on the first render: no enter animation (`AnimatePresence initial={false}`). */
      skipEnter: Schema.Boolean
    }
  },
  (node: HTMLElement, args, changes) =>
    Stream.callback<typeof LabelsMessage.Type>(
      Effect.fnUntraced(function*(queue) {
        let controls: { stop(): void } | undefined
        let cancelled = false
        let current = args
        const retarget = (a: typeof args) => {
          controls?.stop()
          controls = animate(node, { opacity: a.opacity, y: a.y } as never, tickSpring as never)
        }
        const exit = (a: typeof args) => {
          controls?.stop()
          const c = animate(node, { opacity: 0 } as never, tickSpring as never)
          controls = c
          c.finished.then(
            () => {
              if (!cancelled && controls === c) Queue.offerUnsafe(queue, LabelsMessage.ExitDone({ key: a.key }))
            },
            () => undefined
          )
        }
        if (args.present) {
          if (args.skipEnter) {
            animate(node, { opacity: args.opacity, y: args.y } as never, { duration: 0 } as never)
          } else {
            animate(node, { opacity: 0, y: args.y } as never, { duration: 0 } as never)
            retarget(args)
          }
        } else exit(args)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            cancelled = true
            controls?.stop()
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const previous = current
            current = next
            if (previous.present && !next.present) exit(next)
            else if (!previous.present && next.present) {
              animate(node, { opacity: 0, y: next.y } as never, { duration: 0 } as never)
              retarget(next)
            } else if (next.present && (next.y !== previous.y || next.opacity !== previous.opacity)) retarget(next)
          })
        )
      })
    )
)

const LiveYAxisLabels = Html.component({
  name: "LiveYAxisLabels",
  props: Schema.Struct({
    ticks: Schema.Any,
    isLeft: Schema.Boolean,
    side: Schema.Number,
    top: Schema.Number,
    height: Schema.Number
  }),
  model: Schema.Struct({
    mounted: Schema.Boolean,
    /** Keys shown from the first render: they skip the enter animation while they stay. */
    initial: Schema.Array(Schema.String),
    exiting: Schema.Any
  }),
  message: LabelsMessage
}).make({
  init: () => ({ mounted: false, initial: [], exiting: [] }),
  update: {
    Mounted: ($, { keys }) => $.evolve({ mounted: true, initial: keys }),
    Observed: ($, { keys, removed }) => {
      const now = new Set(keys)
      const gone = new Set((removed as Tick[]).map((t) => t.key))
      return $.evolve({
        initial: $.model.initial.filter((k) => now.has(k)),
        exiting: [...($.model.exiting as Tick[]).filter((t) => !now.has(t.key) && !gone.has(t.key)), ...(removed as Tick[])]
      })
    },
    ExitDone: ($, { key }) => $.evolve({ exiting: ($.model.exiting as Tick[]).filter((t) => t.key !== key) })
  },
  view: (h, model) => {
    const { ticks, isLeft, side, top, height } = h.props as {
      ticks: Tick[]
      isLeft: boolean
      side: number
      top: number
      height: number
    }
    const presentKeys = new Set(ticks.map((t) => t.key))
    const exiting = (model.exiting as Tick[]).filter((t) => !presentKeys.has(t.key))
    const initial = new Set(model.initial)
    const label = (tick: Tick, present: boolean, skipEnter: boolean) =>
      h.div
        .class("absolute w-full")
        .key(`y-label-${tick.key}`)
        .style(
          isLeft
            ? { right: "0px", paddingRight: "8px", textAlign: "right" }
            : { left: "0px", paddingLeft: "8px", textAlign: "left" }
        )
        .onMount(
          LabelMount({ key: tick.key, present, opacity: tick.edgeAlpha, y: tick.y, skipEnter }).pipe(
            Mount.map((m) => m as never)
          )
        )
        .children(h.span.class("whitespace-nowrap font-mono text-muted-foreground text-xs").children(tick.label))
    return h.div
      .class("pointer-events-none absolute inset-0")
      .onMount(LabelsObserver({ snapshot: JSON.stringify(ticks) }).pipe(Mount.map((m) => m as never)))
      .children(
        h.div
          .class("absolute overflow-hidden")
          .style({
            top: `${top}px`,
            height: `${height}px`,
            ...(isLeft ? { left: "0px", width: `${side}px` } : { right: "0px", width: `${side}px` })
          })
          .children(
            ticks.map((tick) => label(tick, true, !model.mounted || initial.has(tick.key))),
            exiting.map((tick) => label(tick, false, false))
          )
      )
  }
})

export default LiveYAxis

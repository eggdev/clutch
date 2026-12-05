import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { type AnyH, type ChartChild, type ChartCtx, type ReferenceAreaConfig, settledYScaleFor, yScaleFor } from "./chart-context"
import { animate, reducedMotion } from "./chart-motion"
import type { YAxisOrientation } from "./y-axis-scales"
import { normalizeYAxisId } from "./y-axis-scales"
import { resolveYAxisTickCount, Y_AXIS_DEFAULT_TICK_COUNT } from "./y-axis-ticks"

/** Vertical drift (px) of labels fading in / out on a y-domain change. */
const Y_AXIS_LABEL_SHIFT_PX = 8
const Y_AXIS_LABEL_EASE_OUT = [0.23, 1, 0.32, 1] as const
const Y_AXIS_LABEL_ENTER_S = 0.4
const Y_AXIS_LABEL_EXIT_S = 0.25
const Y_AXIS_LABEL_CLIP_BLEED_PX = 12
/** Delay between consecutive entering labels (cascade). */
const Y_AXIS_LABEL_STAGGER_S = 0.05

/**
 * Direction labels travel while the y-domain tweens: `-1` (up) when the
 * domain shrinks (values grow apart and rise), `1` (down) when it grows.
 */
type LabelDrift = -1 | 1

export interface YAxisProps {
  /** Scale group id (Recharts `yAxisId`). Default: `"left"`. */
  yAxisId?: string | number
  /** Which side of the chart to render labels. Default: `"left"`. */
  orientation?: YAxisOrientation
  /** Approximate tick count hint for `scale.ticks()` (d3). Default: 5. */
  numTicks?: number
  /** Format large numbers (e.g. 1000 as "1k"). Default: true */
  formatLargeNumbers?: boolean
  /** Custom formatter for tick labels (e.g. USD). Overrides formatLargeNumbers when set. */
  formatValue?: (value: number) => string
}

function formatLabel(value: number, formatLargeNumbers: boolean, formatValue?: (value: number) => string): string {
  if (formatValue) return formatValue(value)
  if (formatLargeNumbers && value >= 1000) {
    // One decimal so 1500 reads "1.5k", not a second "2k".
    return `${Number((value / 1000).toFixed(1))}k`
  }
  return String(value)
}

/** Min / max of a reference band within the axis domain (`resolveReferenceDataRange`). */
function resolveReferenceDataRange(y1: number | undefined, y2: number | undefined, domain: [number, number]): [number, number] {
  const dMin = Math.min(domain[0], domain[1])
  const dMax = Math.max(domain[0], domain[1])
  const low = y1 ?? dMin
  const high = y2 ?? dMax
  return [Math.min(low, high), Math.max(low, high)]
}

function resolveTickLabelColor(
  tickY: number,
  axisId: string,
  yScale: ReturnType<typeof yScaleFor>,
  referenceAreas: ReferenceAreaConfig[]
): string | undefined {
  for (const area of referenceAreas) {
    if (!area.axisLabelColor) continue
    if (normalizeYAxisId(area.yAxisId) !== axisId) continue
    const [low, high] = resolveReferenceDataRange(area.y1, area.y2, yScale.domain() as [number, number])
    const topPixel = yScale(high) ?? 0
    const bottomPixel = yScale(low) ?? 0
    const bandTop = Math.min(topPixel, bottomPixel)
    const bandBottom = Math.max(topPixel, bottomPixel)
    if (tickY >= bandTop && tickY <= bandBottom) return area.axisLabelColor
  }
  return undefined
}

/**
 * Y-axis labels as an HTML overlay in the chart container. Labels fade in
 * and out with a vertical drift while the y-domain changes (the React axis's
 * `AnimatePresence`); a stateful component keeps the leaving labels until
 * their exit ends.
 */
export function YAxis(props: YAxisProps = {}): ChartChild {
  return { kind: "YAxis", layer: "clipExcluded", overlay: (h, ctx) => renderYAxis(h, ctx, props) }
}

interface Tick {
  value: number
  y: number
  label: string
  labelColor: string | undefined
}

/** Drift per axis: set when the settled span changes (`setDrift` in the React axis's render). */
const driftByAxis = new Map<string, { span: number; drift: LabelDrift }>()
function resolveDrift(id: string, span: number): LabelDrift {
  const entry = driftByAxis.get(id)
  if (!entry) {
    driftByAxis.set(id, { span, drift: -1 })
    return -1
  }
  if (span !== entry.span) {
    entry.drift = span < entry.span ? -1 : 1
    entry.span = span
  }
  return entry.drift
}

function renderYAxis(h: AnyH, ctx: ChartCtx, props: YAxisProps) {
  const {
    yAxisId,
    orientation = "left",
    numTicks = Y_AXIS_DEFAULT_TICK_COUNT,
    formatLargeNumbers = true,
    formatValue
  } = props
  const { margin, referenceAreas } = ctx
  const yScale = yScaleFor(ctx, yAxisId)
  // Tick values come from the settled (target) domain so a y-domain tween
  // swaps one label set for the next once; positions follow the live scale.
  const settledYScale = settledYScaleFor(ctx, yAxisId)
  const isLeft = orientation === "left"
  const axisId = normalizeYAxisId(yAxisId)
  const [settledMin, settledMax] = settledYScale.domain() as [number, number]
  const axisKey = `${ctx.id}-yaxis-${axisId}-${orientation}`
  const drift = resolveDrift(axisKey, settledMax - settledMin)
  const tickValues = settledYScale.ticks(resolveYAxisTickCount(numTicks))
  const ticks: Tick[] = tickValues.map((value) => {
    const y = (yScale(value) ?? 0) + margin.top
    return {
      value,
      y,
      label: formatLabel(value, formatLargeNumbers, formatValue),
      labelColor: resolveTickLabelColor(y - margin.top, axisId, yScale, referenceAreas)
    }
  })
  return YAxisLabels(h, {
    key: axisKey,
    props: { ticks, drift, isLeft, side: isLeft ? margin.left : margin.right }
  } as never)
}

// -----------------------------------------------------------------------------
// Labels with enter / exit
// -----------------------------------------------------------------------------

const LabelsMessage = UiSchema.TaggedEnum({
  /** The labels mounted: those of the first render show without the enter animation. */
  Mounted: { values: Schema.Array(Schema.Number) },
  /** The label set changed: `removed` labels (with their last position) fade out. */
  Observed: { values: Schema.Array(Schema.Number), removed: Schema.Any },
  ExitDone: { value: Schema.Number }
})

/**
 * Watches the label set from the container: on a change it reports the
 * labels that left (with the position of their last render), since the
 * renderer drops an element the view stops emitting.
 */
const LabelsObserver = Mount.makeStream(
  "ChartYAxisLabels",
  { args: { snapshot: Schema.String, drift: Schema.Number } },
  (_node: Element, args, changes) =>
    Stream.callback<typeof LabelsMessage.Type>(
      Effect.fnUntraced(function*(queue) {
        const send = (m: typeof LabelsMessage.Type) => Queue.offerUnsafe(queue, m)
        let known = JSON.parse(args.snapshot) as Tick[]
        send(LabelsMessage.Mounted({ values: known.map((t) => t.value) }))
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const nextTicks = JSON.parse(next.snapshot) as Tick[]
            const nextValues = new Set(nextTicks.map((t) => t.value))
            const knownValues = new Set(known.map((t) => t.value))
            const removed = known.filter((t) => !nextValues.has(t.value))
            const added = nextTicks.some((t) => !knownValues.has(t.value))
            if (removed.length > 0 || added) {
              send(
                LabelsMessage.Observed({
                  values: [...nextValues],
                  removed: removed.map((t) => ({ ...t, drift: next.drift }))
                })
              )
            }
            known = nextTicks
          })
        )
      })
    )
)

/**
 * One label's motion: `hidden` -> `visible` on enter (cascaded by `delay`),
 * `visible` -> `exit` when it leaves, then `ExitDone`.
 */
const LabelMount = Mount.makeStream(
  "ChartYAxisLabel",
  {
    args: {
      value: Schema.Number,
      present: Schema.Boolean,
      drift: Schema.Number,
      delay: Schema.Number,
      /** Present on the first render: no enter animation (`AnimatePresence initial={false}`). */
      skipEnter: Schema.Boolean
    }
  },
  (node: Element, args, changes) =>
    Stream.callback<typeof LabelsMessage.Type>(
      Effect.fnUntraced(function*(queue) {
        let controls: { stop(): void } | undefined
        let cancelled = false
        let current = args
        const reduced = reducedMotion()
        const enter = (a: typeof args, fromHidden: boolean) => {
          controls?.stop()
          if (fromHidden) animate(node, { opacity: 0, y: -a.drift * Y_AXIS_LABEL_SHIFT_PX } as never, { duration: 0 } as never)
          controls = animate(
            node,
            { opacity: 1, y: 0 } as never,
            (reduced
              ? { duration: 0 }
              : { delay: a.delay, duration: Y_AXIS_LABEL_ENTER_S, ease: [...Y_AXIS_LABEL_EASE_OUT] }) as never
          )
        }
        const exit = (a: typeof args) => {
          controls?.stop()
          const c = animate(
            node,
            { opacity: 0, y: a.drift * Y_AXIS_LABEL_SHIFT_PX } as never,
            { duration: reduced ? 0 : Y_AXIS_LABEL_EXIT_S, ease: [...Y_AXIS_LABEL_EASE_OUT] } as never
          )
          controls = c
          c.finished.then(
            () => {
              if (!cancelled && controls === c) Queue.offerUnsafe(queue, LabelsMessage.ExitDone({ value: a.value }))
            },
            () => undefined
          )
        }
        if (args.present) {
          if (!args.skipEnter) enter(args, true)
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
            else if (!previous.present && next.present) enter(next, false)
          })
        )
      })
    )
)

const YAxisLabels = Html.component({
  name: "ChartYAxisLabels",
  props: Schema.Struct({ ticks: Schema.Any, drift: Schema.Number, isLeft: Schema.Boolean, side: Schema.Number }),
  model: Schema.Struct({
    mounted: Schema.Boolean,
    /** Values shown from the first render: they skip the enter animation while they stay. */
    initial: Schema.Array(Schema.Number),
    exiting: Schema.Any
  }),
  message: LabelsMessage
}).make({
  init: () => ({ mounted: false, initial: [], exiting: [] }),
  update: {
    Mounted: ($, { values }) => $.evolve({ mounted: true, initial: values }),
    Observed: ($, { values, removed }) => {
      const now = new Set(values)
      const gone = new Set((removed as Array<Tick & { drift: number }>).map((t) => t.value))
      return $.evolve({
        initial: $.model.initial.filter((v) => now.has(v)),
        exiting: [
          ...($.model.exiting as Array<Tick & { drift: number }>).filter((t) => !now.has(t.value) && !gone.has(t.value)),
          ...(removed as Array<Tick & { drift: number }>)
        ]
      })
    },
    ExitDone: ($, { value }) =>
      $.evolve({ exiting: ($.model.exiting as Tick[]).filter((t) => t.value !== value) })
  },
  view: (h, model) => {
    const { ticks, drift, isLeft, side } = h.props as { ticks: Tick[]; drift: number; isLeft: boolean; side: number }
    const reduced = reducedMotion()
    const presentValues = new Set(ticks.map((t) => t.value))
    const exiting = (model.exiting as Array<Tick & { drift: number }>).filter((t) => !presentValues.has(t.value))
    const initial = new Set(model.initial)
    const label = (tick: Tick, present: boolean, labelDrift: number, delay: number, skipEnter: boolean) =>
      h.div
        .class("absolute flex h-0 items-center")
        .key(`y-label-${tick.value}`)
        .style({
          top: `${tick.y + Y_AXIS_LABEL_CLIP_BLEED_PX}px`,
          ...(isLeft
            ? { right: "0px", justifyContent: "flex-end", paddingRight: "8px" }
            : { left: "0px", justifyContent: "flex-start", paddingLeft: "8px" })
        })
        .onMount(
          LabelMount({ value: tick.value, present, drift: labelDrift, delay, skipEnter }).pipe(Mount.map((m) => m as never))
        )
        .children(
          h.span
            .class("whitespace-nowrap text-muted-foreground text-xs")
            .style(tick.labelColor ? { color: tick.labelColor } : {})
            .children(tick.label)
        )
    return h.div
      .class("pointer-events-none absolute inset-0")
      .onMount(
        LabelsObserver({ snapshot: JSON.stringify(ticks), drift }).pipe(Mount.map((m) => m as never))
      )
      .children(
        h.div
          .class("absolute overflow-hidden")
          .style({
            // Clip labels tweening in from far off-scale, with room for a
            // half-height edge label when the chart margin is tight.
            top: `${-Y_AXIS_LABEL_CLIP_BLEED_PX}px`,
            bottom: `${-Y_AXIS_LABEL_CLIP_BLEED_PX}px`,
            ...(isLeft ? { left: "0px", width: `${side}px` } : { right: "0px", width: `${side}px` })
          })
          .children(
            ticks.map((tick, index) => {
              // Cascade in the direction of travel: bottom-up while labels
              // rise, top-down while they fall.
              const cascadeIndex = drift < 0 ? index : ticks.length - 1 - index
              return label(tick, true, drift, reduced ? 0 : cascadeIndex * Y_AXIS_LABEL_STAGGER_S, !model.mounted || initial.has(tick.value))
            }),
            exiting.map((tick) => label(tick, false, tick.drift, 0, false))
          )
      )
  }
})

export default YAxis

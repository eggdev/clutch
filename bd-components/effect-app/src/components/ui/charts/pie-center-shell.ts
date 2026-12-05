import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import type { AnyH } from "./chart-context"
import { computePieArcs } from "./pie-chart"
import { PieCenter, type PieCenterProps } from "./pie-center"
import { defaultPieColors, type PieCtx, type PieData } from "./pie-context"

const SHELL_HOVER_OFFSET = 10

export type PieCenterShellProps = Omit<PieCenterProps, "children"> & {
  /** Tells two shells in one view apart (unique across the page). */
  key: string
  /** Value shown with NumberFlow (same role as pie total when not hovering) */
  centerValue: number
  /** Square reference size for pie context (matches `PieChart` `size`) */
  contextSize: number
  /** Inner radius in px: must be > 0 so `PieCenter` renders */
  innerRadiusPx: number
  /**
   * When true (default), the first paint uses `0` then updates to `centerValue`
   * on the next frame so NumberFlow can run an entrance transition. Subsequent
   * `centerValue` updates animate as usual.
   */
  animateEntrance?: boolean | undefined
}

const Message = UiSchema.TaggedEnum({ IntroReady: { value: Schema.Number } })

/** Two animation frames after the value changes: the intro frame has painted at 0. */
const IntroMount = Mount.makeStream(
  "PieCenterIntro",
  { args: { value: Schema.Number, enabled: Schema.Boolean } },
  (_node: Element, args, changes) =>
    Stream.callback<typeof Message.Type>(
      Effect.fnUntraced(function*(queue) {
        let outer = 0
        let inner = 0
        const stop = () => {
          cancelAnimationFrame(outer)
          cancelAnimationFrame(inner)
        }
        const start = (a: { value: number; enabled: boolean }) => {
          stop()
          if (!a.enabled) return
          outer = requestAnimationFrame(() => {
            inner = requestAnimationFrame(() => Queue.offerUnsafe(queue, Message.IntroReady({ value: a.value })))
          })
        }
        start(args)
        let last = args
        yield* Effect.addFinalizer(() => Effect.sync(stop))
        yield* Stream.runForEach(changes, (next: { value: number; enabled: boolean }) =>
          Effect.sync(() => {
            if (next.value === last.value && next.enabled === last.enabled) return
            last = next
            start(next)
          })
        )
      })
    )
)

const Shell = Html.component({
  name: "PieCenterShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Schema.Struct({ introValue: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ introValue: null }),
  update: { IntroReady: ($, { value }) => $.evolve({ introValue: value }) },
  view: (h, model): any => {
    const { centerValue, contextSize, innerRadiusPx, animateEntrance, center, key } = h.props.spec as {
      centerValue: number
      contextSize: number
      innerRadiusPx: number
      animateEntrance: boolean
      center: PieCenterProps
      key: string
    }
    // Value the entrance has counted up to: the intro frame paints at 0, then
    // NumberFlow animates 0 -> value; a new `centerValue` replays the count-up.
    const flowTotal = animateEntrance && model.introValue !== centerValue ? 0 : centerValue

    const data: PieData[] = [{ label: "_pieCenterShell", value: Math.max(flowTotal, 0) }]
    const arcs =
      (data[0]?.value ?? 0) > 0
        ? computePieArcs(data, -Math.PI / 2, (3 * Math.PI) / 2, 0)
        : [{ data: data[0] as PieData, index: 0, startAngle: -Math.PI / 2, endAngle: (3 * Math.PI) / 2, padAngle: 0, value: 0 }]
    const getColor = (index: number) => defaultPieColors[index % defaultPieColors.length] as string
    const getFill = (index: number) => data[index]?.fill ?? getColor(index)
    const centerPx = contextSize / 2
    const ctx: PieCtx = {
      id: h.id("pie-center-shell", key),
      data,
      arcs,
      size: contextSize,
      center: centerPx,
      outerRadius: centerPx - SHELL_HOVER_OFFSET,
      innerRadius: innerRadiusPx,
      padAngle: 0,
      cornerRadius: 0,
      hoverOffset: SHELL_HOVER_OFFSET,
      hoveredIndex: null,
      enterTransition: undefined,
      enterStaggerScale: 1,
      replayKey: "",
      totalValue: flowTotal,
      getColor,
      getFill,
      geometryScrubbing: false,
      scrubSlicePaths: null,
      msg: { Hovered: () => undefined }
    }
    const rendered = PieCenter(center).render?.(h, ctx, 0)
    // No wrapper element, as in the original: the intro mount rides on the
    // center's own box. With no inner radius nothing renders (an empty text
    // node is the component's root) and no count-up is visible anyway.
    if (!rendered) return ""
    return (rendered as any).onMount(
      IntroMount({ value: centerValue, enabled: animateEntrance }).pipe(Mount.map((m) => m as never))
    ) as never
  }
})

/**
 * Renders {@link PieCenter} with a minimal pie context so you can reuse the
 * same center layout as a donut pie without mounting slices or a full `PieChart`.
 */
export function PieCenterShell(h: AnyH, props: PieCenterShellProps) {
  const { key, centerValue, contextSize, innerRadiusPx, animateEntrance = true, ...center } = props
  return (Shell as any)(h, {
    key,
    props: { spec: { key, centerValue, contextSize, innerRadiusPx, animateEntrance, center } }
  })
}

export default PieCenterShell

/**
 * Drag-selection segment: `SegmentBackground` (the shaded region) and
 * `SegmentLineFrom` / `SegmentLineTo` (the edges). They read `ctx.selection`,
 * which the chart sets while the pointer drags (or two fingers pinch).
 *
 * `SegmentBackground` fades in (0.15s) and, like `AnimatePresence` around a
 * `motion.rect`, keeps the region it last drew through a 0.15s exit fade.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars } from "./chart-context"
import { animate } from "./chart-motion"

const segmentVisible = (ctx: ChartCtx): boolean => {
  const { selection } = ctx
  return selection?.active === true && Math.abs(selection.endX - selection.startX) > 5
}

// --- SegmentBackground ---

export interface SegmentBackgroundProps {
  /** Fill color for the selected region. Default: var(--chart-segment-background, color-mix(in oklch, var(--foreground) 5%, transparent)) */
  fill?: string | undefined
}

const FADE_SECONDS = 0.15

const FadeMessage = UiSchema.TaggedEnum({ Exited: {} })

/**
 * `initial` opacity 0 to `animate` 1 on mount, to `exit` 0 when `present` turns
 * false, then `Exited`. Vanilla `animate` on an SVG element writes the
 * `opacity` attribute, so the rect renders `opacity="0"` as a constant first
 * paint (an inline style would hide every later write).
 */
const FadeMount = Mount.makeStream(
  "ChartSegmentFade",
  { args: { present: Schema.Boolean } },
  (node: Element, args, changes) =>
    Stream.callback<typeof FadeMessage.Type>(
      Effect.fnUntraced(function*(queue) {
        let controls: { stop(): void } | undefined
        let cancelled = false
        let current = args
        const enter = () => {
          controls?.stop()
          controls = animate(node, { opacity: 1 } as never, { duration: FADE_SECONDS } as never)
        }
        const exit = () => {
          controls?.stop()
          const c = animate(node, { opacity: 0 } as never, { duration: FADE_SECONDS } as never)
          controls = c
          c.finished.then(
            () => {
              if (!cancelled && controls === c) Queue.offerUnsafe(queue, FadeMessage.Exited())
            },
            () => undefined
          )
        }
        if (args.present) enter()
        else exit()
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
            if (previous.present && !next.present) exit()
            else if (!previous.present && next.present) enter()
          })
        )
      })
    )
)

const SegmentRect = Html.component({
  name: "ChartSegmentBackground",
  props: Schema.Struct({
    present: Schema.Boolean,
    x: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
    fill: Schema.String
  }),
  model: Schema.Struct({ mounted: Schema.Boolean }),
  message: FadeMessage
}).make({
  init: ($: any) => ({ mounted: $.props.present }),
  update: {
    Exited: ($: any) => ($.props.present ? $.model : $.evolve({ mounted: false }))
  },
  view: (h: any, model: any) => {
    const { present, x, width, height, fill } = h.props as {
      present: boolean
      x: number
      width: number
      height: number
      fill: string
    }
    if (!(present || model.mounted)) return View.text("")
    return h.rect
      .attrs({ fill, height: String(height), opacity: "0", width: String(width), x: String(x), y: "0" })
      .onMount(FadeMount({ present }).pipe(Mount.map((m) => m as never)))
  }
})

/** Per chart: the last region drawn, and an epoch so each new selection mounts a fresh fade. */
const segmentState = new Map<string, { epoch: number; wasPresent: boolean; last: { x: number; width: number } | null }>()

export function SegmentBackground(props: SegmentBackgroundProps = {}): ChartChild {
  const { fill = chartCssVars.segmentBackground } = props
  return {
    kind: "SegmentBackground",
    layer: "pre",
    props,
    render: (h, ctx, index) => {
      const { selection, innerHeight } = ctx
      const stateKey = `${ctx.id}:${index}`
      const state = segmentState.get(stateKey) ?? { epoch: 0, wasPresent: false, last: null }
      segmentState.set(stateKey, state)
      const present = segmentVisible(ctx) && selection != null
      if (present && selection) {
        // A `present` flip on an instance whose exit finished has no element
        // left to patch: a new selection mounts a fresh instance.
        if (!state.wasPresent) state.epoch += 1
        state.last = { x: selection.startX, width: selection.endX - selection.startX }
      }
      state.wasPresent = present
      if (!state.last) return null
      return (SegmentRect as any)(h as AnyH, {
        key: `${ctx.id}-segment-background-${index}-${state.epoch}`,
        props: { present, x: state.last.x, width: state.last.width, height: innerHeight, fill }
      })
    }
  }
}

// --- Shared SegmentLine ---

export type SegmentLineVariant = "dashed" | "solid" | "gradient"

export interface SegmentLineProps {
  /** Stroke color. Default: var(--chart-segment-line, color-mix(in oklch, var(--foreground) 25%, transparent)) */
  stroke?: string | undefined
  /** Stroke width. Default: 1 */
  strokeWidth?: number | undefined
  /** Line style. Default: "dashed" */
  variant?: SegmentLineVariant | undefined
}

function segmentLine(
  h: AnyH,
  ctx: ChartCtx,
  props: SegmentLineProps,
  x: number,
  visible: boolean,
  slot: string
) {
  const { stroke = chartCssVars.segmentLine, strokeWidth = 1, variant = "dashed" } = props
  if (!visible) return null
  const innerHeight = ctx.innerHeight
  if (variant === "gradient") {
    const gradientId = `segment-line-grad-${ctx.id}-${slot}`
    const stop = (offset: string, opacity: string) =>
      h.stop.style({ stopColor: stroke, stopOpacity: opacity }).attr("offset", offset).key(offset)
    return h.g.key(slot).children(
      h.defs.children(
        h
          .linearGradient
          .attrs({ id: gradientId, x1: "0%", x2: "0%", y1: "0%", y2: "100%" })
          .children(stop("0%", "0"), stop("10%", "1"), stop("90%", "1"), stop("100%", "0"))
      ),
      h.line.attrs({
        stroke: `url(#${gradientId})`,
        "stroke-width": String(strokeWidth),
        x1: String(x),
        x2: String(x),
        y1: "0",
        y2: String(innerHeight)
      })
    )
  }
  return h.line
    .attrs({
      stroke,
      ...(variant === "dashed" ? { "stroke-dasharray": "4,4" } : {}),
      "stroke-width": String(strokeWidth),
      x1: String(x),
      x2: String(x),
      y1: "0",
      y2: String(innerHeight)
    })
    .key(slot)
}

/** The selection's start edge. */
export function SegmentLineFrom(props: SegmentLineProps = {}): ChartChild {
  return {
    kind: "SegmentLineFrom",
    layer: "pre",
    props,
    render: (h, ctx) => segmentLine(h, ctx, props, ctx.selection?.startX ?? 0, segmentVisible(ctx), "from")
  }
}

/** The selection's end edge. */
export function SegmentLineTo(props: SegmentLineProps = {}): ChartChild {
  return {
    kind: "SegmentLineTo",
    layer: "pre",
    props,
    render: (h, ctx) => segmentLine(h, ctx, props, ctx.selection?.endX ?? 0, segmentVisible(ctx), "to")
  }
}

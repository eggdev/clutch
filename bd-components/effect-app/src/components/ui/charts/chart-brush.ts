import { Mount } from "effect/ui"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars } from "./chart-context"
import type { ChartBrushSelectionPattern } from "./chart-brush-selection-overlay"
import type { ChartBrushTrackOverlayStyle } from "./chart-brush-track-overlay"
import { ChartBrushHandleOverlay } from "./chart-brush-handle"
import { ChartBrushSelectionOverlay } from "./chart-brush-selection-overlay"
import { ChartBrushTrackOverlay } from "./chart-brush-track-overlay"
import {
  BRUSH_ID,
  type BrushBoxStyle,
  type BrushDirection,
  BrushMount,
  type BrushMountArgs,
  type BrushModel,
  brushGroup,
  initialBrushModel
} from "./visx-brush"

export interface ChartBrushSelection {
  start: Date
  end: Date
}

export interface ChartBrushProps {
  /**
   * Called when the brush selection changes (while dragging and when it ends).
   * Returns the owner's message, like the other event options.
   */
  onSelectionChange?: (domain: ChartBrushSelection | null) => unknown
  /** Brush direction. Default: "horizontal" for time range selection. */
  brushDirection?: BrushDirection
  /** Fill style for the selected region. Default: chart segment style. */
  selectedBoxStyle?: BrushBoxStyle
  /** Initial selection so the brush overlay is visible on load (e.g. first 50% of range). */
  initialSelection?: ChartBrushSelection | null
  /** Current selection (e.g. from parent state). Not read, like the original. */
  selection?: ChartBrushSelection | null
  /** Use window move events for brush (can fix coordinate offset when SVG is in transformed container). Default: true. */
  useWindowMoveEvents?: boolean
  /** Backdrop blur on dimmed track (0-5 px). Default: 1.5 */
  blurPx?: number
  /** Fade dimmed regions at the outer track edges. Default: true */
  fadeOuterEdges?: boolean
  /** Optional pattern overlay inside the brush selection window. */
  selectionPattern?: ChartBrushSelectionPattern
}

const HANDLE_SIZE = 8

const defaultBoxStyle: BrushBoxStyle = {
  fill: "transparent",
  fillOpacity: 0,
  stroke: chartCssVars.brushBorder,
  strokeWidth: 1
}

/** What the view needs of the brush: the mount's args and the state it draws. */
export interface BrushView {
  args: BrushMountArgs
  model: BrushModel
}

/**
 * `ChartBrushInner`'s inputs from the chart: the initial position from
 * `initialSelection` through the x scale, the x domain for the conversions, and
 * the state the chart holds (or the initial one, until the brush reports).
 */
export function resolveBrushView(ctx: ChartCtx, props: ChartBrushProps): BrushView {
  const { innerWidth, innerHeight, xScale, margin } = ctx
  const initial = props.initialSelection
  let x0 = 0
  let x1 = 0
  let hasInitial = false
  if (initial && innerWidth > 0 && innerHeight > 0) {
    x0 = Math.max(0, xScale(initial.start) ?? 0)
    x1 = Math.min(innerWidth, xScale(initial.end) ?? innerWidth)
    hasInitial = x1 > x0
  }
  const [domainMin, domainMax] = xScale.domain().map((d) => d.valueOf()) as [number, number]
  const args: BrushMountArgs = {
    key: `brush-${innerWidth}-${innerHeight}-${hasInitial ? `${x0},${x1}` : "none"}`,
    width: innerWidth,
    height: innerHeight,
    direction: props.brushDirection ?? "horizontal",
    handleSize: HANDLE_SIZE,
    marginLeft: margin.left,
    marginTop: margin.top,
    useWindowMoveEvents: props.useWindowMoveEvents ?? true,
    domainMin,
    domainMax,
    hasInitial,
    initialX0: x0,
    initialX1: x1
  }
  const held = ctx.brush[BRUSH_ID] as BrushModel | undefined
  return { args, model: held && held.key === args.key ? held : initialBrushModel(args) }
}

/**
 * The brush: a drag on the plot selects a range, the selection can be moved and
 * its edges resized. A `post`-layer child so it stays above the series; the
 * track blur, the selection pattern and the edge pills are HTML overlays.
 * `onSelectionChange` reports as the selection changes.
 */
export function ChartBrush(props: ChartBrushProps = {}): ChartChild {
  const { onSelectionChange, selectedBoxStyle } = props
  const ready = (ctx: ChartCtx) => ctx.isLoaded && ctx.innerWidth > 0 && ctx.innerHeight > 0
  return {
    kind: "ChartBrush",
    layer: "post",
    ...(onSelectionChange ? { onEvent: onSelectionChange } : {}),
    render: (h: AnyH, ctx: ChartCtx) => {
      if (!ready(ctx)) return null
      const { args, model } = resolveBrushView(ctx, props)
      return h.g
        .attr("class", "chart-brush")
        .onMount(BrushMount(args).pipe(Mount.map((m) => m as never)))
        .children(
          brushGroup(h, {
            state: model.brush,
            width: args.width,
            height: args.height,
            handleSize: HANDLE_SIZE,
            boxStyle: selectedBoxStyle ?? defaultBoxStyle,
            useWindowMoveEvents: args.useWindowMoveEvents
          })
        )
    },
    overlay: (h: AnyH, ctx: ChartCtx) => {
      if (!ready(ctx)) return null
      const { model } = resolveBrushView(ctx, props)
      const style: ChartBrushTrackOverlayStyle = {
        ...(props.blurPx === undefined ? {} : { blurPx: props.blurPx }),
        ...(props.fadeOuterEdges === undefined ? {} : { fadeOuterEdges: props.fadeOuterEdges })
      }
      const common = {
        innerWidth: ctx.innerWidth,
        innerHeight: ctx.innerHeight,
        selectionX0: model.pixelExtent.x0,
        selectionX1: model.pixelExtent.x1
      }
      return [
        ChartBrushTrackOverlay(h, ctx, { ...common, ...style }),
        ChartBrushSelectionOverlay(h, ctx, { ...common, ...(props.selectionPattern ? { pattern: props.selectionPattern } : {}) }),
        ChartBrushHandleOverlay(h, ctx, common)
      ]
    }
  }
}

export default ChartBrush

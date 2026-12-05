import type { AnyH, ChartChild, ChartCtx } from "./chart-context"
import { scatterJitterOffset } from "./scatter-jitter"
import { SeriesMarkers, type SeriesMarkersOptions } from "./series-markers"

/**
 * How non-active points are de-emphasised while hovering.
 * - `"opacity"`: fade to `inactiveOpacity` (default)
 * - `"blur"`: fade to `inactiveOpacity` and blur by `inactiveBlur` px
 */
export type ScatterInactiveMode = "opacity" | "blur"

export interface ScatterProps extends Omit<SeriesMarkersOptions, "animate" | "getPointOffset"> {
  /** Y-scale group id (Recharts `yAxisId`). Default: `"left"`. */
  yAxisId?: string | number | undefined
  /** Whether to animate points with clip reveal. Default: true */
  animate?: boolean | undefined
  /**
   * Outer ring stroke width in px. Rings are opt-in: set e.g. `2` to draw an
   * offset ring around each point (see `ringGap`). Default: 0 (no ring)
   */
  strokeWidth?: number | undefined
  /** Opacity for non-active points while hovering. Default: 0.3 */
  inactiveOpacity?: number | undefined
  /** De-emphasis style for non-active points while hovering. Default: "opacity" */
  inactiveMode?: ScatterInactiveMode | undefined
  /** Blur in px for non-active points when `inactiveMode="blur"`. Default: 2 */
  inactiveBlur?: number | undefined
  /**
   * Color each dot by its vertical position using a chart-space linear gradient.
   * Lower values use `from`; higher values use `to`. Default stops: red (bottom) to green (top).
   */
  yGradient?: boolean | { from?: string; to?: string } | undefined
}

const DEFAULT_Y_GRADIENT_FROM = "var(--chart-negative, var(--chart-negative, var(--destructive)))"
const DEFAULT_Y_GRADIENT_TO = "var(--chart-positive, var(--chart-positive, var(--chart-2)))"

/** `Scatter`: circle markers for one series. A child of `ScatterChart`. */
export function Scatter(props: ScatterProps): ChartChild {
  return {
    kind: "Scatter",
    layer: "pre",
    props,
    render: (h, ctx, index) => renderScatter(h, ctx, props, index)
  }
}

function renderScatter(h: AnyH, ctx: ChartCtx, props: ScatterProps, index: number) {
  const {
    dataKey,
    fill,
    stroke,
    strokeWidth = 0,
    ringGap = 2,
    outlineWidth = 0,
    outlineColor,
    radius = 5,
    animate = true,
    fadeOnHover = true,
    inactiveOpacity = 0.3,
    inactiveMode = "opacity",
    inactiveBlur = 2,
    enterBlur = 2,
    showActiveHighlight = true,
    yGradient
  } = props
  const { innerHeight, jitter } = ctx

  const yGradientConfig = !yGradient
    ? null
    : yGradient === true
    ? { from: DEFAULT_Y_GRADIENT_FROM, to: DEFAULT_Y_GRADIENT_TO }
    : { from: yGradient.from ?? DEFAULT_Y_GRADIENT_FROM, to: yGradient.to ?? DEFAULT_Y_GRADIENT_TO }

  const yGradientId = `scatter-y-gradient-${ctx.id}-${index}`
  const gradientFill = yGradientConfig ? `url(#${yGradientId})` : undefined

  const resolvedFill = gradientFill ?? fill
  const resolvedStroke = stroke ?? (gradientFill ? gradientFill : undefined)

  const markers = SeriesMarkers(h, ctx, {
    animate,
    dataKey,
    enterBlur,
    fadeOnHover,
    fill: resolvedFill,
    ...(jitter
      ? { getPointOffset: (i: number, seriesIndex: number) => scatterJitterOffset(jitter, i, seriesIndex) }
      : {}),
    inactiveBlur: inactiveMode === "blur" ? inactiveBlur : 0,
    inactiveOpacity,
    outlineColor,
    outlineWidth,
    radius,
    ringGap,
    showActiveHighlight,
    stroke: resolvedStroke,
    strokeWidth
  })

  if (!yGradientConfig) return markers
  return [
    h.defs
      .key(`${yGradientId}-defs`)
      .children(
        h
          .el("linearGradient")
          .attrs({ gradientUnits: "userSpaceOnUse", id: yGradientId, x1: "0", x2: "0", y1: String(innerHeight), y2: "0" })
          .children(
            h.el("stop").attrs({ offset: "0%", "stop-color": yGradientConfig.from }),
            h.el("stop").attrs({ offset: "100%", "stop-color": yGradientConfig.to })
          )
      ),
    markers
  ]
}

export default Scatter

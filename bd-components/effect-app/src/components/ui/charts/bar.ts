import { barDepthAndRise, barDepthMaxDepth } from "./bar-depth-geometry"
import { barMotion, barMotionAttrs, barMotionStyle, type BarMotionValues } from "./bar-motion"
import {
  type BarValueLabelOrientation,
  type BarValueLabelPosition,
  getBarValueLabelLayout
} from "./bar-value-label-layout"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars, yScaleFor } from "./chart-context"
import { valueLabelFmt } from "./chart-formatters"
import type { ScaleBand } from "./visx-scale"

export type BarLineCap = "round" | "butt" | number
export type BarAnimationType = "grow" | "fade"

/**
 * perspectiveRise for a positive bar whose visual top sits at `topY`.
 * Returns 0 for a dead-center bar or a dense chart (degenerate depth). Uses the
 * shared geometry (`bar-depth-geometry.ts`) so a `Bar({ perspective })` front
 * face lines up exactly with `BarDepthBack`'s lid.
 */
function barDepthPerspectiveRise(
  barScale: ScaleBand<string>,
  bandWidth: number,
  barXAccessor: (d: Record<string, unknown>) => string,
  innerWidth: number,
  datum: Record<string, unknown>,
  topY: number,
  baselineY: number
): number {
  const centerX = innerWidth / 2
  if (centerX <= 0) return 0
  const step = (barScale as unknown as { step?: () => number }).step?.() ?? bandWidth
  const maxDepth = barDepthMaxDepth(step, bandWidth)
  const bandX = barScale(barXAccessor(datum)) ?? 0
  const cx = bandX + bandWidth / 2
  const absOffset = Math.min(1, Math.abs((cx - centerX) / centerX))
  const naturalHeight = Math.abs(baselineY - topY)
  return barDepthAndRise(absOffset, naturalHeight, maxDepth).perspectiveRise
}

export interface BarProps {
  /** Key in data to use for y values */
  dataKey: string
  /** Y-scale group id for vertical bars (Recharts `yAxisId`). Default: `"left"`. */
  yAxisId?: string | number | undefined
  /** Fill color for the bar. Can be a color, gradient url, or pattern url. Default: var(--chart-line-primary, var(--chart-1)) */
  fill?: string | undefined
  /** Color for tooltip dot. Use when fill is a gradient/pattern. Default: uses fill value */
  stroke?: string | undefined
  /** Line cap style for bar ends: "round", "butt", or a number for custom radius. Default: "round" */
  lineCap?: BarLineCap | undefined
  /** Whether to animate the bars. Default: true */
  animate?: boolean | undefined
  /** Animation type: "grow" (height) or "fade" (opacity + blur). Default: "grow" */
  animationType?: BarAnimationType | undefined
  /** Opacity when not hovered (when another bar is hovered). Default: 0.3 */
  fadedOpacity?: number | undefined
  /** Stagger delay between bars in seconds. Auto-calculated if not provided. */
  staggerDelay?: number | undefined
  /** Gap between stacked bars in pixels. Default: 0 */
  stackGap?: number | undefined
  /** Gap between grouped bars in pixels. Default: 4 */
  groupGap?: number | undefined
  /**
   * Shrink each positive bar's top by its perspective rise so the front face
   * lines up with `BarDepthBack`'s lid. Default: false
   */
  perspective?: boolean | undefined
  /** Minimum rendered bar height in px (non-stacked, vertical). Default: 0 */
  minBarHeight?: number | undefined
  /** Show the formatted value inside each bar when it fits. Default: false. */
  showValue?: boolean | undefined
  /** Format values displayed inside bars. Defaults to English integers. */
  valueLabelFormatter?: ((value: number) => string) | undefined
  /** Text color for values displayed inside bars. Default: white. */
  valueLabelColor?: string | undefined
  /** Label text direction. `auto` uses horizontal text, then rotates if needed. */
  valueLabelOrientation?: BarValueLabelOrientation | undefined
  /** Position of the label inside the bar. Default: center. */
  valueLabelPosition?: BarValueLabelPosition | undefined
  /** Optional class for value labels. */
  valueLabelClassName?: string | undefined
}

/** Geometry for one bar: independent of hover. */
export interface BarGeometry {
  key: string
  index: number
  x: number
  y: number
  width: number
  height: number
  rx: number
  growOrigin: number
  valueLabel?: string | undefined
  labelX: number
  labelY: number
  labelTransform?: string | undefined
}

export interface BarSeriesLayout {
  seriesIndex: number
  seriesCount: number
  isLastSeries: boolean
  barWidth: number
  cornerRadius: number
  geometries: BarGeometry[]
}

/** Series index of `dataKey` among the chart's bar series (0 when missing). */
export const barSeriesIndex = (ctx: ChartCtx, dataKey: string): number => {
  const idx = ctx.lines.findIndex((l) => l.dataKey === dataKey)
  return idx >= 0 ? idx : 0
}

/** The layout of one bar series: geometry of every bar, the bar width, the corner radius. */
export function computeBarSeriesLayout(ctx: ChartCtx, props: BarProps): BarSeriesLayout {
  const {
    dataKey,
    yAxisId,
    lineCap = "round",
    groupGap = 4,
    stackGap = 0,
    perspective = false,
    minBarHeight = 0,
    showValue = false,
    valueLabelFormatter = valueLabelFmt,
    valueLabelOrientation = "auto",
    valueLabelPosition = "center"
  } = props
  const bar = ctx.bar!
  const { barScale, bandWidth, barXAccessor, stacked, stackOffsets } = bar
  const { data, yScale: chartYScale, innerHeight, innerWidth, lines } = ctx
  const isHorizontal = bar.orientation === "horizontal"
  const seriesIndex = barSeriesIndex(ctx, dataKey)
  const seriesConfig = lines[seriesIndex]
  const valueScale = yScaleFor(ctx, yAxisId ?? seriesConfig?.yAxisId)
  const seriesCount = lines.length
  const isLastSeries = seriesIndex === seriesCount - 1

  // The width of each bar within a group (stacked bars use the full band).
  const barWidth = (() => {
    if (!bandWidth || seriesCount === 0) return 0
    if (stacked) return bandWidth
    const effectiveGroupGap = seriesCount > 1 ? groupGap : 0
    return (bandWidth - effectiveGroupGap * (seriesCount - 1)) / seriesCount
  })()

  // Perspective bars force a flat top (radius 0) so the 3D lid meets the bar.
  const cornerRadius = (() => {
    if (perspective) return 0
    if (typeof lineCap === "number") return lineCap
    if (lineCap === "round" && barWidth) return Math.min(barWidth / 2, 8)
    return 0
  })()

  const geometries: BarGeometry[] = []
  const scale = isHorizontal ? chartYScale : valueScale
  const zeroX = isHorizontal ? (scale(0) ?? 0) : 0
  const zeroY = isHorizontal ? 0 : (scale(0) ?? innerHeight)
  const effectiveGroupGap = seriesCount > 1 ? groupGap : 0
  // Rounded corners: non-stacked always; stacked with a gap on all bars;
  // stacked without a gap only on the last series.
  const applyRounding = !stacked || stackGap > 0 || isLastSeries
  const effectiveRx = applyRounding ? cornerRadius : 0

  for (let i = 0; i < data.length; i++) {
    const d = data[i] as Record<string, unknown>
    const value = d[dataKey]
    if (typeof value !== "number") continue

    const categoryValue = barXAccessor(d)
    const bandPos = barScale(categoryValue) ?? 0

    let x = 0
    let y = 0
    let barHeight: number
    let barW: number

    if (isHorizontal) {
      // Horizontal bars: category on y-axis, value on x-axis
      const valuePos = scale(value) ?? 0
      barW = valuePos
      barHeight = barWidth

      if (stacked && stackOffsets) {
        const offset = stackOffsets.get(i)?.get(dataKey) ?? 0
        x = scale(offset) ?? 0
        // The segment spans [offset, offset + value].
        barW = (scale(offset + value) ?? 0) - x
        const gapOffset = seriesIndex * stackGap
        x += gapOffset
        if (!isLastSeries && stackGap > 0) barW = Math.max(0, barW - stackGap)
      } else {
        // Grow from the zero line in either direction.
        x = Math.min(valuePos, zeroX)
        barW = Math.abs(valuePos - zeroX)
      }
      y = stacked ? bandPos : bandPos + seriesIndex * (barWidth + effectiveGroupGap)
    } else {
      // Vertical bars: category on x-axis, value on y-axis. Measured from the
      // zero line so negative values grow downward.
      const valuePos = scale(value) ?? 0
      barHeight = Math.abs(zeroY - valuePos)
      barW = barWidth

      if (stacked && stackOffsets) {
        const offset = stackOffsets.get(i)?.get(dataKey) ?? 0
        const offsetY = scale(offset) ?? innerHeight
        const gapOffset = seriesIndex * stackGap
        y = offsetY - barHeight - gapOffset
        if (!isLastSeries && stackGap > 0) barHeight = Math.max(0, barHeight - stackGap)
      } else {
        y = Math.min(valuePos, zeroY)
      }
      x = stacked ? bandPos : bandPos + seriesIndex * (barWidth + effectiveGroupGap)

      // Minimum visible height: floor short or zero non-stacked bars.
      let isFloored = false
      if (!stacked && minBarHeight > 0 && value >= 0 && barHeight < minBarHeight) {
        barHeight = minBarHeight
        y = zeroY - minBarHeight
        isFloored = true
      }

      // Perspective trim: shrink the topmost positive bar's front-face top by
      // its perspective rise so it meets `BarDepthBack`'s lid back edge.
      if (perspective && value > 0 && !isFloored && (!stacked || isLastSeries)) {
        const rise = barDepthPerspectiveRise(barScale, bandWidth, barXAccessor, innerWidth, d, y, zeroY)
        const trim = Math.min(rise, Math.max(0, barHeight - 1))
        y += trim
        barHeight -= trim
      }
    }

    let labelX = 0
    let labelY = 0
    let labelTransform: string | undefined
    let valueLabel: string | undefined
    if (showValue) {
      const text = valueLabelFormatter(value)
      const labelLayout = getBarValueLabelLayout({
        x,
        y,
        width: barW,
        height: barHeight,
        labelWidth: text.length * 7.2,
        isHorizontal,
        orientation: valueLabelOrientation,
        position: valueLabelPosition
      })
      labelX = labelLayout.x
      labelY = labelLayout.y
      labelTransform = labelLayout.rotated ? `rotate(-90 ${labelLayout.x} ${labelLayout.y})` : undefined
      valueLabel = labelLayout.fits ? text : undefined
    }

    let growOrigin = zeroY
    if (isHorizontal) growOrigin = stacked ? x : zeroX

    geometries.push({
      key: `bar-${dataKey}-${categoryValue}`,
      index: i,
      x,
      y,
      width: barW,
      height: barHeight,
      rx: effectiveRx,
      growOrigin,
      valueLabel,
      labelX,
      labelY,
      labelTransform
    })
  }
  return { seriesIndex, seriesCount, isLastSeries, barWidth, cornerRadius, geometries }
}

/** Stagger between bars in seconds: 40% of the animation time spread over the bars. */
export const barStaggerDelay = (ctx: ChartCtx, staggerDelay: number | undefined): number => {
  const totalAnimDuration = ctx.animationDuration || 1100
  const staggerSpread = totalAnimDuration * 0.4
  return staggerDelay ?? (ctx.data.length > 1 ? staggerSpread / 1000 / ctx.data.length : 0)
}

const STATIC_BAR_STYLE = { cursor: "default", transition: "opacity 0.15s ease-in-out" } as const
const STATIC_LABEL_STYLE = { transition: "opacity 0.15s ease-in-out" } as const

/** Text of a bar's value label (`<motion.text>` while animating, `<text>` after). */
function valueLabelText(
  h: AnyH,
  bar: BarGeometry,
  options: { color: string; className: string | undefined; opacity?: number | undefined; motion?: ReturnType<typeof barMotion> | undefined }
) {
  let label = (h.el("text") as any)
    .attrs({
      "dominant-baseline": "middle",
      fill: options.color,
      "font-size": "12",
      "font-weight": "600",
      "text-anchor": "middle",
      ...(bar.labelTransform === undefined ? {} : { transform: bar.labelTransform }),
      x: String(bar.labelX),
      y: String(bar.labelY),
      ...(options.motion === undefined ? { opacity: String(options.opacity ?? 1) } : { opacity: "0" })
    })
    .key("label")
  if (options.className) label = label.attr("class", options.className)
  if (options.motion === undefined) label = label.style(STATIC_LABEL_STYLE)
  else label = label.onMount(options.motion)
  return label.children(bar.valueLabel as string)
}

/** One bar that is still playing its enter animation (`AnimatedBar`). */
function animatedBar(
  h: AnyH,
  ctx: ChartCtx,
  bar: BarGeometry,
  options: {
    fill: string
    isFaded: boolean
    animationType: BarAnimationType
    fadedOpacity: number
    staggerDelay: number
    valueLabelColor: string
    valueLabelClassName: string | undefined
  }
) {
  const isHorizontal = ctx.bar!.orientation === "horizontal"
  const { fill, isFaded, animationType, fadedOpacity } = options
  const delaySeconds = bar.index * options.staggerDelay
  const enterTransition = ctx.enterTransition
  const labelTarget = isFaded ? fadedOpacity : 1
  const label = bar.valueLabel
    ? valueLabelText(h, bar, {
        color: options.valueLabelColor,
        className: options.valueLabelClassName,
        motion: barMotion({ from: { opacity: 0 }, to: { opacity: labelTarget }, enterTransition, delaySeconds })
      })
    : null

  if (animationType === "fade") {
    const from: BarMotionValues = { opacity: 0, blur: 0.125 }
    const to: BarMotionValues = { opacity: isFaded ? fadedOpacity : 1, blur: 0 }
    return h.g.key(bar.key).children(
      h.rect
        .attrs({
          fill,
          height: String(bar.height),
          rx: String(bar.rx),
          ry: String(bar.rx),
          width: String(bar.width),
          x: String(bar.x),
          y: String(bar.y),
          ...barMotionAttrs(from)
        })
        .style(barMotionStyle(from))
        .key(`fade-${bar.index}-${ctx.revealEpoch}`)
        .onMount(barMotion({ from, to, enterTransition, delaySeconds })),
      label
    )
  }

  const from: BarMotionValues = isHorizontal
    ? { width: 0, height: bar.height, x: bar.growOrigin, y: bar.y }
    : { width: bar.width, height: 0, x: bar.x, y: bar.growOrigin }
  const to: BarMotionValues = { width: bar.width, height: bar.height, x: bar.x, y: bar.y }
  return h.g
    .attrs({ opacity: String(isFaded ? fadedOpacity : 1) })
    .style({ transition: "opacity 0.15s ease-in-out" })
    .key(bar.key)
    .children(
      h.rect
        .attrs({ fill, rx: String(bar.rx), ry: String(bar.rx), ...barMotionAttrs(from) })
        .key(`grow-${bar.index}-${ctx.revealEpoch}`)
        .onMount(barMotion({ from, to, enterTransition, delaySeconds })),
      label
    )
}

/** Bar after the enter animation (or with animation off): `StaticBar`. */
function staticBar(
  h: AnyH,
  bar: BarGeometry,
  options: { fill: string; opacity: number; valueLabelColor: string; valueLabelClassName: string | undefined }
) {
  return h.g.key(bar.key).children(
    h.rect
      .attrs({
        fill: options.fill,
        height: String(bar.height),
        opacity: String(options.opacity),
        rx: String(bar.rx),
        ry: String(bar.rx),
        width: String(bar.width),
        x: String(bar.x),
        y: String(bar.y)
      })
      .style(STATIC_BAR_STYLE)
      .key("rect"),
    bar.valueLabel
      ? valueLabelText(h, bar, { color: options.valueLabelColor, className: options.valueLabelClassName, opacity: options.opacity })
      : null
  )
}

/** Render a bar series (`BarInner`). */
export function renderBar(h: AnyH, ctx: ChartCtx, props: BarProps, index: number) {
  if (!ctx.bar) return null
  const {
    fill = chartCssVars.linePrimary,
    animate = true,
    animationType = "grow",
    fadedOpacity = 0.3,
    staggerDelay,
    valueLabelColor = "white",
    valueLabelClassName
  } = props
  const layout = computeBarSeriesLayout(ctx, props)
  const calculatedStaggerDelay = barStaggerDelay(ctx, staggerDelay)
  const hoveredBarIndex = ctx.tooltipData?.index ?? null
  const legendHoveredIndex = ctx.legendHoveredIndex
  const isLegendDimmed = legendHoveredIndex !== null && legendHoveredIndex !== layout.seriesIndex
  const animating = animate && !ctx.isLoaded

  return h.g.class(`bar-series-${ctx.id}-${index}`).children(
    layout.geometries.map((bar) => {
      const isFaded = (hoveredBarIndex !== null && hoveredBarIndex !== bar.index) || isLegendDimmed
      if (animating) {
        return animatedBar(h, ctx, bar, {
          fill,
          isFaded,
          animationType,
          fadedOpacity,
          staggerDelay: calculatedStaggerDelay,
          valueLabelColor,
          valueLabelClassName
        })
      }
      return staticBar(h, bar, {
        fill,
        opacity: isFaded ? fadedOpacity : 1,
        valueLabelColor,
        valueLabelClassName
      })
    })
  )
}

/** `Bar({ dataKey, fill, ... })`: a bar series inside a `BarChart`. */
export function Bar(props: BarProps): ChartChild {
  const dotColor = props.stroke || props.fill || chartCssVars.linePrimary
  return {
    kind: "Bar",
    layer: "pre",
    series: { dataKey: props.dataKey, stroke: dotColor, strokeWidth: 0, yAxisId: props.yAxisId },
    props,
    render: (h, ctx, index) => renderBar(h, ctx, props, index)
  }
}

export default Bar

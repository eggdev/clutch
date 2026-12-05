/**
 * `SeriesBar`: bars on the time scale inside `ComposedChart` (or a time-series
 * chart that sets `ctx.composed`). The bar columns are laid out around each
 * row's x; stacked mode uses the cumulative offsets `ComposedChart` computes.
 */
import { barMotion, barMotionAttrs, stableFrom } from "./bar-motion"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars } from "./chart-context"
import { computeSeriesBarWidth } from "./series-bar-layout"

export interface SeriesBarProps {
  /** Key in data for bar height (y value) */
  dataKey: string
  /** Fill color. Default: var(--chart-line-primary, var(--chart-1)) */
  fill?: string | undefined
  /** Tooltip dot color when fill is gradient/pattern. Default: fill */
  stroke?: string | undefined
  /** Corner radius for bar top corners. Default: 0 */
  radius?: number | undefined
  /** Animate grow from baseline. Default: true */
  animate?: boolean | undefined
  /** Opacity for non-hovered bars when another point is hovered. Default: 0.3 */
  fadedOpacity?: number | undefined
}

function computeSeriesBarLayout(input: {
  stacked: boolean
  composedStackOffsets: Map<number, Map<string, number>> | undefined
  rowIndex: number
  dataKey: string
  value: number
  yScale: (n: number) => number | undefined
  innerHeight: number
  xCenter: number
  barWidth: number
  seriesCount: number
  gap: number
  seriesIndex: number
  stackGap: number
  isLastSeries: boolean
  radius: number
}): { barLeft: number; barHeight: number; effectiveRadius: number; valueY: number } {
  const {
    stacked,
    composedStackOffsets,
    rowIndex,
    dataKey,
    value,
    yScale,
    innerHeight,
    xCenter,
    barWidth,
    seriesCount,
    gap,
    seriesIndex,
    stackGap,
    isLastSeries,
    radius
  } = input

  if (stacked && composedStackOffsets) {
    const offset = composedStackOffsets.get(rowIndex)?.get(dataKey) ?? 0
    const valuePos = yScale(value) ?? 0
    let barHeight = innerHeight - valuePos
    const offsetY = yScale(offset) ?? innerHeight
    const gapOffset = seriesIndex * stackGap
    const valueY = offsetY - barHeight - gapOffset
    if (!isLastSeries && stackGap > 0) barHeight = Math.max(0, barHeight - stackGap)
    const barLeft = xCenter - barWidth / 2
    const applyRounding = stackGap > 0 || isLastSeries
    return { barLeft, barHeight, effectiveRadius: applyRounding ? radius : 0, valueY }
  }

  const groupWidth = seriesCount * barWidth + (seriesCount > 1 ? (seriesCount - 1) * gap : 0)
  const valueY = yScale(value) ?? innerHeight
  return {
    barLeft: xCenter - groupWidth / 2 + seriesIndex * (barWidth + gap),
    barHeight: innerHeight - valueY,
    effectiveRadius: radius,
    valueY
  }
}

const STATIC_STYLE = { transition: "opacity 0.12s ease-out" } as const

export function renderSeriesBar(h: AnyH, ctx: ChartCtx, props: SeriesBarProps, index: number) {
  if (ctx.bar) return null
  const { dataKey, fill = chartCssVars.linePrimary, radius = 0, animate = true, fadedOpacity = 0.3 } = props
  const composed = ctx.composed
  const { data, xScale, yScale, xAccessor, innerHeight, innerWidth, columnWidth, isLoaded } = ctx

  const barKeys = composed && composed.barDataKeys.length > 0 ? composed.barDataKeys : [dataKey]
  const found = barKeys.indexOf(dataKey)
  const seriesIndex = found >= 0 ? found : 0
  const n = barKeys.length
  const gap = composed?.barGap ?? 4
  const stackGap = composed?.stackGap ?? 0
  const stacked =
    Boolean(composed?.stacked) && composed?.stackOffsets != null && composed.barDataKeys.length > 0
  const isLastSeries = seriesIndex === n - 1

  const barWidth = computeSeriesBarWidth({
    innerWidth,
    dataLength: data.length,
    columnWidth,
    seriesCount: n,
    ...(composed?.barSize === undefined ? {} : { composedBarSize: composed.barSize }),
    ...(composed?.maxBarSize === undefined ? {} : { composedMaxBarSize: composed.maxBarSize }),
    composedBarGap: gap,
    stacked
  })

  const totalAnimDuration = ctx.animationDuration || 1100
  const staggerSpread = totalAnimDuration * 0.4
  const calculatedStaggerDelay = data.length > 1 ? staggerSpread / 1000 / data.length : 0
  const legendHovered = ctx.legendHoveredIndex
  const isLegendDimmed = legendHovered !== null && legendHovered !== seriesIndex
  const hovered = ctx.tooltipData?.index ?? null

  return h.g.class(`series-bar series-bar-${ctx.id}-${index}`).children(
    data.map((d, i) => {
      const value = d[dataKey]
      if (typeof value !== "number") return null
      const xCenter = xScale(xAccessor(d)) ?? 0
      const { barLeft, valueY, barHeight, effectiveRadius } = computeSeriesBarLayout({
        stacked,
        composedStackOffsets: composed?.stackOffsets,
        rowIndex: i,
        dataKey,
        value,
        yScale: yScale as never,
        innerHeight,
        xCenter,
        barWidth,
        seriesCount: n,
        gap,
        seriesIndex,
        stackGap,
        isLastSeries,
        radius
      })
      const categoryLabel = String(xAccessor(d).getTime())
      const isFaded = (hovered !== null && hovered !== i) || isLegendDimmed
      const opacity = isFaded ? fadedOpacity : 1

      if (animate && !isLoaded) {
        const key = `series-bar-${i}-${ctx.revealEpoch}`
        const from = stableFrom(`${ctx.id}|${index}|${key}`, { height: 0, y: innerHeight, opacity: 1 })
        return h.rect
          .attrs({
            fill,
            rx: String(effectiveRadius),
            ry: String(effectiveRadius),
            width: String(barWidth),
            x: String(barLeft),
            ...barMotionAttrs(from)
          })
          .key(key)
          .onMount(
            barMotion({
              from,
              to: { height: barHeight, y: valueY, opacity },
              enterTransition: ctx.enterTransition,
              delaySeconds: i * calculatedStaggerDelay
            })
          )
      }
      return h.rect
        .attrs({
          fill,
          height: String(barHeight),
          opacity: String(opacity),
          rx: String(effectiveRadius),
          ry: String(effectiveRadius),
          width: String(barWidth),
          x: String(barLeft),
          y: String(valueY)
        })
        .style(STATIC_STYLE)
        .key(`${dataKey}-${categoryLabel}`)
    })
  )
}

/** `SeriesBar({ dataKey, fill })`: one bar series on the time scale of a `ComposedChart`. */
export function SeriesBar(props: SeriesBarProps): ChartChild {
  return {
    kind: "SeriesBar",
    layer: "pre",
    series: {
      dataKey: props.dataKey,
      stroke: props.stroke || props.fill || chartCssVars.linePrimary,
      strokeWidth: 0
    },
    props,
    render: (h, ctx, index) => renderSeriesBar(h, ctx, props, index)
  }
}

export default SeriesBar

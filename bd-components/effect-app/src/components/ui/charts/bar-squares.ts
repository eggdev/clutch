import { computeSquareColumn } from "./bar-squares-layout"
import { barMotion, barMotionAttrs, stableFrom } from "./bar-motion"
import { barSeriesIndex } from "./bar"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars, yScaleFor } from "./chart-context"
import { transitionWithDelay } from "./motion-utils"
import { type PatternPresetId, renderPatternPreset } from "./pattern-preset"
import type { Transition } from "@/lib/motion"

export interface GradientStop {
  offset: number
  color: string
}

export interface BarSquaresProps {
  dataKey: string
  yAxisId?: string | number | undefined
  /** Fill color, gradient url, or pattern url. Default: var(--chart-line-primary, var(--chart-1)) */
  fill?: string | undefined
  /** Datum key holding a per-column color (solid-fills that column, no gradient). */
  colorKey?: string | undefined
  /** Tooltip dot / ring stroke color when fill is gradient/pattern */
  stroke?: string | undefined
  /** Gap between stacked squares in pixels. Default: 3 */
  squareGap?: number | undefined
  /** Corner radius as a fraction of square size (0 = flat, 0.5 = circle). Default: 0.25 */
  squareRadius?: number | undefined
  /** Redistribute gap so columns fit bar height exactly */
  squareFit?: boolean | undefined
  /** Apply bar-spanning gradient from gradientStops */
  useGradient?: boolean | undefined
  gradientStops?: GradientStop[] | undefined
  /** Pattern preset when fill is a pattern (for gradient tinting) */
  patternPreset?: PatternPresetId | undefined
  animate?: boolean | undefined
  fadedOpacity?: number | undefined
  staggerDelay?: number | undefined
  groupGap?: number | undefined
}

export interface BarColumnTrackProps {
  /** Fill color or pattern url. Default: var(--chart-grid, var(--border)) */
  fill?: string | undefined
  opacity?: number | undefined
  squareGap?: number | undefined
  /** Corner radius fraction (matches squares). Default: 0.25 */
  squareRadius?: number | undefined
  groupGap?: number | undefined
  squareFit?: boolean | undefined
  staggerDelay?: number | undefined
}

const isPatternFill = (fill: string): boolean => fill.startsWith("url(")

/** Delay between stacked squares within one column (bottom to top). */
function squareCascadeStepSeconds(
  enterTransition: Transition | undefined,
  animationDurationMs: number,
  squareCount: number
): number {
  if (squareCount <= 1) return 0
  const durationMs =
    enterTransition?.type === "tween" && typeof enterTransition.duration === "number"
      ? enterTransition.duration * 1000
      : animationDurationMs
  const cascadeSpreadMs = durationMs * 0.4
  return cascadeSpreadMs / 1000 / (squareCount - 1)
}

function cascadeColumnTransition(
  enterTransition: Transition | undefined,
  animationDurationMs: number,
  columnIndex: number,
  columnStaggerDelay: number,
  squareCount: number
): Transition {
  const cascadeStep = squareCascadeStepSeconds(enterTransition, animationDurationMs, squareCount)
  const base = transitionWithDelay(enterTransition, columnIndex * columnStaggerDelay)
  if (squareCount <= 1 || base.type !== "tween") return base
  const baseDuration = typeof base.duration === "number" ? base.duration : animationDurationMs / 1000
  return { ...base, duration: baseDuration + cascadeStep * (squareCount - 1) }
}

/** Square edge in px: the band split among the series (minus group gaps). */
function squareSizeOf(bandWidth: number, seriesCount: number, groupGap: number): number {
  if (!bandWidth || seriesCount === 0) return 0
  const effectiveGroupGap = seriesCount > 1 ? groupGap : 0
  return (bandWidth - effectiveGroupGap * (seriesCount - 1)) / seriesCount
}

const staggerOf = (ctx: ChartCtx, staggerDelay: number | undefined): number => {
  const totalAnimDuration = ctx.animationDuration || 1100
  const staggerSpread = totalAnimDuration * 0.4
  return staggerDelay ?? (ctx.data.length > 1 ? staggerSpread / 1000 / ctx.data.length : 0)
}

interface ColumnOptions {
  x: number
  baselineY: number
  barLengthPx: number
  squareSize: number
  squareGap: number
  squareRadius: number
  squareFit: boolean
  fill: string
  useGradient: boolean
  gradientStops: GradientStop[]
  patternPreset: PatternPresetId | undefined
  index: number
  isFaded: boolean
  fadedOpacity: number
  animate: boolean
  staggerDelay: number
  idPrefix: string
}

function squareColumn(h: AnyH, ctx: ChartCtx, o: ColumnOptions) {
  const layout = computeSquareColumn({
    barLengthPx: o.barLengthPx,
    squareSize: o.squareSize,
    gap: o.squareGap,
    fit: o.squareFit
  })
  const rx = o.squareSize * o.squareRadius
  const columnTop = o.baselineY - layout.columnHeight
  const epoch = ctx.revealEpoch
  const gradientId = `${o.idPrefix}-grad-${o.index}-${epoch}`
  const patternId = `${o.idPrefix}-pattern-${o.index}-${epoch}`
  const patternFill = isPatternFill(o.fill)
  const tinted = o.useGradient && patternFill && o.patternPreset !== undefined && o.patternPreset !== "none"
  let effectiveFill = o.fill
  if (o.useGradient) effectiveFill = tinted ? `url(#${patternId})` : `url(#${gradientId})`

  const animationDuration = ctx.animationDuration || 1100
  const cascadeStep = squareCascadeStepSeconds(ctx.enterTransition, animationDuration, layout.count)
  const squareOpacity = o.isFaded ? o.fadedOpacity : 1

  const defs = o.useGradient
    ? h.defs.key(`defs-${o.index}`).children(
        h
          .el("linearGradient")
          .attrs({
            gradientUnits: "userSpaceOnUse",
            id: gradientId,
            x1: "0",
            x2: "0",
            y1: String(o.baselineY),
            y2: String(columnTop)
          })
          .children(
            o.gradientStops.map((stop) =>
              h
                .el("stop")
                .attrs({ offset: `${stop.offset}%`, "stop-color": stop.color })
                .key(`${stop.offset}-${stop.color}`)
            )
          ),
        tinted ? renderPatternPreset(h, o.patternPreset as PatternPresetId, patternId, { color: `url(#${gradientId})` }) : null
      )
    : null

  const squares = layout.positions.map((relY, squareIndex) => {
    const y = columnTop + relY
    const bottomY = y + o.squareSize
    const key = `sq-${o.index}-${squareIndex}-${epoch}`
    if (!o.animate) {
      return h.rect
        .attrs({
          fill: effectiveFill,
          height: String(o.squareSize),
          opacity: String(squareOpacity),
          rx: String(rx),
          ry: String(rx),
          width: String(o.squareSize),
          x: String(o.x),
          y: String(y)
        })
        .key(key)
    }
    const from = stableFrom(`${ctx.id}|${o.idPrefix}|${key}`, { y: bottomY, height: 0, opacity: 1 })
    return h.rect
      .attrs({
        fill: effectiveFill,
        rx: String(rx),
        ry: String(rx),
        width: String(o.squareSize),
        x: String(o.x),
        ...barMotionAttrs(from)
      })
      .key(key)
      .onMount(
        barMotion({
          from,
          to: { y, height: o.squareSize, opacity: squareOpacity },
          enterTransition: ctx.enterTransition,
          delaySeconds: o.index * o.staggerDelay + squareIndex * cascadeStep,
          keyTransitions: { opacity: { duration: 0.15 } }
        })
      )
  })
  return [defs, ...squares]
}

/** `BarSquares({ dataKey, ... })`: a column of stacked squares per bar. */
export function renderBarSquares(h: AnyH, ctx: ChartCtx, props: BarSquaresProps, index: number) {
  const bar = ctx.bar
  if (!bar || !bar.bandWidth) return null
  const {
    dataKey,
    yAxisId,
    fill = chartCssVars.linePrimary,
    colorKey,
    squareGap = 3,
    squareRadius = 0.25,
    squareFit = false,
    useGradient = false,
    gradientStops = [],
    patternPreset,
    animate = true,
    fadedOpacity = 0.3,
    staggerDelay,
    groupGap = 4
  } = props
  if (bar.orientation === "horizontal" || bar.stacked) return null

  const seriesIndex = barSeriesIndex(ctx, dataKey)
  const seriesConfig = ctx.lines[seriesIndex]
  const valueScale = yScaleFor(ctx, yAxisId ?? seriesConfig?.yAxisId)
  const legendHovered = ctx.legendHoveredIndex
  const isLegendDimmed = legendHovered !== null && legendHovered !== seriesIndex
  const seriesCount = ctx.lines.length
  const squareSize = squareSizeOf(bar.bandWidth, seriesCount, groupGap)
  const calculatedStaggerDelay = staggerOf(ctx, staggerDelay)
  const baselineY = valueScale(0) ?? ctx.innerHeight
  const stops: GradientStop[] =
    gradientStops.length >= 2
      ? gradientStops
      : [
          { offset: 0, color: fill },
          { offset: 100, color: fill }
        ]
  const hovered = ctx.tooltipData?.index ?? null
  const effectiveGroupGap = seriesCount > 1 ? groupGap : 0

  return h.g.class(`bar-squares-${ctx.id}-${index}`).children(
    ctx.data.map((d, i) => {
      const value = d[dataKey]
      if (typeof value !== "number" || value <= 0) return null
      const categoryValue = bar.barXAccessor(d)
      const bandPos = bar.barScale(categoryValue) ?? 0
      const x = bandPos + seriesIndex * (squareSize + effectiveGroupGap)
      const valuePos = valueScale(value) ?? 0
      const barLengthPx = baselineY - valuePos
      const isFaded = (hovered !== null && hovered !== i) || isLegendDimmed
      const columnColor = colorKey ? d[colorKey] : undefined
      const hasColumnColor = typeof columnColor === "string"
      return h.g.key(`bar-squares-${dataKey}-${categoryValue}`).children(
        squareColumn(h, ctx, {
          x,
          baselineY,
          barLengthPx,
          squareSize,
          squareGap,
          squareRadius,
          squareFit,
          fill: hasColumnColor ? columnColor : fill,
          useGradient: useGradient && !hasColumnColor,
          gradientStops: stops,
          patternPreset,
          index: i,
          isFaded,
          fadedOpacity,
          animate,
          staggerDelay: calculatedStaggerDelay,
          idPrefix: `bsq-${ctx.id}-${index}`
        })
      )
    })
  )
}

export function BarSquares(props: BarSquaresProps): ChartChild {
  const dotColor = props.stroke || props.fill || chartCssVars.linePrimary
  return {
    kind: "BarSquares",
    layer: "pre",
    series: { dataKey: props.dataKey, stroke: dotColor, strokeWidth: 0, yAxisId: props.yAxisId },
    props,
    render: (h, ctx, index) => renderBarSquares(h, ctx, props, index)
  }
}

/** One series' track rect above its squares (`TrackColumn`). */
function trackColumn(
  h: AnyH,
  ctx: ChartCtx,
  o: {
    d: Record<string, unknown>
    dataKey: string
    yAxisId: string | number | undefined
    bandPos: number
    seriesIndex: number
    effectiveGroupGap: number
    squareSize: number
    squareGap: number
    squareFit: boolean
    fill: string
    rx: number
    effectiveOpacity: number
    index: number
    staggerDelay: number
    idPrefix: string
  }
) {
  const valueScale = yScaleFor(ctx, o.yAxisId)
  const value = o.d[o.dataKey]
  if (typeof value !== "number" || value <= 0) return null
  const baselineY = valueScale(0) ?? ctx.innerHeight
  const valuePos = valueScale(value) ?? 0
  const barLengthPx = baselineY - valuePos
  const layout = computeSquareColumn({
    barLengthPx,
    squareSize: o.squareSize,
    gap: o.squareGap,
    fit: o.squareFit
  })
  const columnTop = baselineY - layout.columnHeight
  const trackHeight = Math.max(0, columnTop)
  const x = o.bandPos + o.seriesIndex * (o.squareSize + o.effectiveGroupGap)
  const enterAnim = cascadeColumnTransition(
    ctx.enterTransition,
    ctx.animationDuration || 1100,
    o.index,
    o.staggerDelay,
    layout.count
  )
  const key = `track-${o.index}-${o.seriesIndex}-${ctx.revealEpoch}`
  const from = stableFrom(`${ctx.id}|${o.idPrefix}|${key}`, { height: baselineY, y: 0 })
  return h.rect
    .attrs({
      fill: o.fill,
      opacity: String(o.effectiveOpacity),
      rx: String(o.rx),
      ry: String(o.rx),
      width: String(o.squareSize),
      x: String(x),
      ...barMotionAttrs(from)
    })
    .key(key)
    .onMount(
      barMotion({
        from,
        to: { height: trackHeight, y: 0 },
        enterTransition: enterAnim,
        delaySeconds: o.index * o.staggerDelay
      })
    )
}

/** `BarColumnTrack`: the empty part of each column, above the squares. */
export function renderBarColumnTrack(h: AnyH, ctx: ChartCtx, props: BarColumnTrackProps, index: number) {
  const bar = ctx.bar
  if (!bar || !bar.bandWidth) return null
  const {
    fill = chartCssVars.grid,
    opacity = 0.3,
    squareGap = 3,
    squareRadius = 0.25,
    squareFit = false,
    groupGap = 4,
    staggerDelay
  } = props
  if (bar.orientation === "horizontal" || bar.stacked) return null
  const seriesCount = ctx.lines.length
  const squareSize = squareSizeOf(bar.bandWidth, seriesCount, groupGap)
  const calculatedStaggerDelay = staggerOf(ctx, staggerDelay)
  const rx = squareSize * squareRadius
  const hovered = ctx.tooltipData?.index ?? null
  const effectiveOpacity = hovered === null ? opacity : 0
  const effectiveGroupGap = seriesCount > 1 ? groupGap : 0

  return h.g
    .class(`bar-column-track-${ctx.id}-${index}`)
    .style({ transition: "opacity 0.15s ease-in-out" })
    .children(
      ctx.data.flatMap((d, i) => {
        const categoryValue = bar.barXAccessor(d)
        const bandPos = bar.barScale(categoryValue) ?? 0
        return ctx.lines.map((line, seriesIndex) =>
          trackColumn(h, ctx, {
            d,
            dataKey: line.dataKey,
            yAxisId: line.yAxisId,
            bandPos,
            seriesIndex,
            effectiveGroupGap,
            squareSize,
            squareGap,
            squareFit,
            fill,
            rx,
            effectiveOpacity,
            index: i,
            staggerDelay: calculatedStaggerDelay,
            idPrefix: `bct-${ctx.id}-${index}`
          })
        )
      })
    )
}

export function BarColumnTrack(props: BarColumnTrackProps): ChartChild {
  return {
    kind: "BarColumnTrack",
    layer: "underlay",
    props,
    render: (h, ctx, index) => renderBarColumnTrack(h, ctx, props, index)
  }
}

export default BarSquares

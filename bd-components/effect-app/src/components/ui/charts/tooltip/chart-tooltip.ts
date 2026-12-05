import { resolveTooltipBoxMotion, type SpringConfig } from "../chart-config-context"
import { chartCssVars, type AnyH, type ChartChild, type ChartCtx, type LineConfig, type Margin, type TooltipData } from "../chart-context"
import { formatBandRange, weekdayDateFmt } from "../chart-formatters"
import { DEFAULT_CHART_CONFIG } from "../chart-config-context"
import { springTo } from "../chart-motion"
import type { IndicatorFadeEdges } from "../indicator-fade"
import { DateTicker } from "./date-ticker"
import { TooltipBox } from "./tooltip-box"
import { TooltipContent, type TooltipRow } from "./tooltip-content"
import { TooltipDot } from "./tooltip-dot"
import { TooltipIndicator } from "./tooltip-indicator"

export interface ChartTooltipProps {
  /** Whether to show the date pill at bottom. Default: true */
  showDatePill?: boolean
  /** Whether to show the crosshair indicator line. Default: true for line / area charts. */
  showCrosshair?: boolean
  /** Whether to show dots on the lines. Default: true */
  showDots?: boolean
  /** Dot style: filled circle with a soft same-color halo, or transparent ring. Default: "dot" */
  dotVariant?: "dot" | "ring"
  /** Dot core / ring radius in pixels. Default: 5 */
  dotSize?: number
  /** `dot` variant: halo radius as a multiple of the core radius. `0` hides the halo. Default: `2.6` */
  dotHaloScale?: number
  /** `dot` variant: halo opacity (0-1). Default: `0.3` */
  dotHaloOpacity?: number
  /** `dot` variant: blur (px) on the halo for a soft glow. Default: `0` */
  dotHaloBlur?: number
  /** Ring corner radius as a fraction of side length (0 = square, 0.5 = circle). */
  dotRadiusFraction?: number
  /** Multiplier applied to the computed dot / ring pixel radius. Default: 1 */
  dotScale?: number
  /** Ring stroke width in pixels (default `1.5`); for `dot`, a background outline (default `0`). */
  dotStrokeWidth?: number
  /** Color for the crosshair line; a function receives the hovered point. */
  indicatorColor?: string | ((point: Record<string, unknown>) => string)
  /** Bottom colour of a vertical crosshair ramp. */
  indicatorEndColor?: string
  /** Where the crosshair ends: `"plot"` or `"point"` (the topmost dot). Default: `"plot"`. */
  indicatorEnd?: "plot" | "point"
  /** Custom content renderer for the tooltip box. */
  content?: (h: AnyH, props: { point: Record<string, unknown>; index: number }) => unknown
  /** Custom row renderer. */
  rows?: (point: Record<string, unknown>) => TooltipRow[]
  /** Override tooltip dot fill. */
  dotColor?: string | ((point: Record<string, unknown>, line: LineConfig) => string)
  /** Additional content to show below rows (e.g., markers). */
  children?: (h: AnyH) => unknown
  className?: string
  /** Optional labels aligned with chart data for the x-axis ticker. */
  dateLabels?: string[]
  springConfig?: SpringConfig
  matchCrosshair?: boolean
  damping?: number
  indicatorDasharray?: string
  indicatorFadeEdges?: IndicatorFadeEdges
  indicatorFadeLength?: number
  boxSpringConfig?: SpringConfig
  /** Inline styles for the tooltip panel (background, blur, etc.). */
  panelStyle?: Record<string, string>
  backgroundColor?: string
  /** Fade the panel out when hover ends. Default: true */
  exit?: boolean
  topOffset?: number
}

function resolveTopmostPointY(tooltipData: TooltipData | null, lines: LineConfig[]): number | undefined {
  if (!tooltipData) return undefined
  let topmost: number | undefined
  for (const line of lines) {
    const y = tooltipData.yPositions[line.dataKey]
    if (y !== undefined && (topmost === undefined || y < topmost)) topmost = y
  }
  return topmost
}

/** Nearest-point hover (jittered scatter): the series and pixel position of the hovered point. */
function resolveActivePoint(
  tooltipData: TooltipData | null,
  lines: LineConfig[]
): { line: LineConfig; index: number; x: number; y: number } | null {
  if (!tooltipData) return null
  const { activeDataKey, xPositions, yPositions } = tooltipData
  const hasY = (line: LineConfig) => yPositions[line.dataKey] !== undefined
  const line = lines.find((l) => l.dataKey === activeDataKey && hasY(l)) ?? lines.find(hasY)
  const y = line ? yPositions[line.dataKey] : undefined
  if (!line || y === undefined) return null
  return { line, index: lines.indexOf(line), x: xPositions?.[line.dataKey] ?? tooltipData.x, y }
}

/** TooltipBox position props for the hovered row (time-series and bar charts). */
function resolveBoxPlacement(options: {
  margin: Margin
  xWithMargin: number
  topOffset: number
  /** Horizontal bar chart: the panel centres on the first bar's y. */
  horizontalY?: number | undefined
}): { top?: number; x: number; y: number } {
  if (options.horizontalY !== undefined) return { x: options.xWithMargin, y: options.horizontalY + options.margin.top }
  const top = options.margin.top + options.topOffset
  return { top, x: options.xWithMargin, y: top }
}

export function ChartTooltip(props: ChartTooltipProps = {}): ChartChild {
  return { kind: "ChartTooltip", layer: "pre", overlay: (h, ctx) => renderChartTooltip(h, ctx, props) }
}

function renderChartTooltip(h: AnyH, ctx: ChartCtx, props: ChartTooltipProps) {
  const {
    showDatePill = true,
    showCrosshair: showCrosshairProp,
    showDots = true,
    dotVariant = "dot",
    dotSize = 5,
    dotHaloScale,
    dotHaloOpacity,
    dotHaloBlur,
    dotRadiusFraction,
    dotScale = 1,
    dotStrokeWidth,
    indicatorColor: indicatorColorProp,
    indicatorEndColor,
    indicatorEnd = "plot",
    content,
    rows: rowsRenderer,
    dotColor: dotColorProp,
    children,
    className = "",
    springConfig,
    matchCrosshair = false,
    damping,
    indicatorDasharray,
    indicatorFadeEdges,
    indicatorFadeLength,
    boxSpringConfig,
    panelStyle,
    backgroundColor,
    dateLabels: dateLabelsProp,
    exit = true,
    topOffset = 0
  } = props
  const { tooltipData, width, height, innerHeight, margin, columnWidth, lines, bands, xAccessor, anchor, boxAnchor } = ctx
  const tooltipBands = bands.filter((band) => band.showInTooltip)
  const dateLabels = dateLabelsProp ?? ctx.dateLabels
  // Bar charts (any orientation) hide the crosshair line by default.
  const bar = ctx.bar
  const isHorizontal = bar?.orientation === "horizontal"
  const nearest = ctx.nearestPointHover === true
  const showCrosshair = showCrosshairProp ?? !(bar || nearest)
  const discreteInteraction = dateLabels.length > 60

  const resolvedDotSize = (() => {
    if (dotVariant !== "ring" || !bar?.bandWidth || lines.length === 0) return dotSize * dotScale
    const seriesCount = lines.length
    const gap = bar.squareSnap?.groupGap ?? (seriesCount > 1 ? 4 : 0)
    const squareSize = (bar.bandWidth - gap * (seriesCount - 1)) / seriesCount
    return (squareSize / 2) * dotScale
  })()
  const boxMotion = boxSpringConfig
    ? { animate: !discreteInteraction, springConfig: boxSpringConfig }
    : matchCrosshair
    ? { animate: !discreteInteraction, springConfig: springConfig ?? DEFAULT_CHART_CONFIG.tooltipSpring }
    : resolveTooltipBoxMotion(damping)

  const visible = tooltipData !== null
  const shown = tooltipData ?? ctx.lastTooltip
  const x = tooltipData?.x ?? 0
  const xWithMargin = x + margin.left
  const anchorOf = anchor ?? tooltipData
  const anchorX = anchorOf?.x ?? 0
  const activePoint = nearest ? resolveActivePoint(tooltipData, lines) : null
  const boxPlacement: { top?: number; x: number; y: number; flipX?: number; replayOnFlip?: boolean } = activePoint
    ? // Beside the hovered point, vertically centred + clamped. The side is picked
      // from the column so a column's points share it, and a flip springs across
      // rather than replaying the entrance.
      { flipX: xWithMargin, replayOnFlip: false, x: activePoint.x + margin.left, y: activePoint.y + margin.top }
    : resolveBoxPlacement({
        margin,
        xWithMargin,
        topOffset,
        // Horizontal charts: centre on the first line's y (the middle of the bar).
        horizontalY: isHorizontal ? (lines[0] ? (tooltipData?.yPositions[lines[0].dataKey] ?? 0) : 0) : undefined
      })
  const boxAnchorData = boxAnchor ?? shown
  const boxAnchorActive = nearest ? resolveActivePoint(boxAnchorData, lines) : null
  const boxAnchorX = (boxAnchorData?.x ?? 0) + margin.left

  const tooltipRows = (() => {
    if (!shown) return []
    if (rowsRenderer) return rowsRenderer(shown.point)
    // Default: generate rows from registered lines, then `<Band>` ranges.
    // With nearest-point hover (jittered scatter) a row may hold only some series: skip the rest.
    const rowLines = nearest ? lines.filter((line) => typeof shown.point[line.dataKey] === "number") : lines
    const rows: TooltipRow[] = rowLines.map((line) => ({
      color: line.stroke,
      label: line.dataKey,
      value: (shown.point[line.dataKey] as number) ?? 0
    }))
    for (const band of tooltipBands) {
      const value = formatBandRange(shown.point, band.upperKey, band.lowerKey)
      if (value != null) rows.push({ color: band.color, label: band.label, value })
    }
    return rows
  })()

  // One dot per band edge (deduped; edges shared with a `<Line>` use its dot).
  const bandDots = (() => {
    const lineKeys = new Set(lines.map((line) => line.dataKey))
    const seen = new Set<string>()
    const dots: { key: string; color: string }[] = []
    for (const band of tooltipBands) {
      for (const key of [band.upperKey, band.lowerKey]) {
        if (lineKeys.has(key) || seen.has(key)) continue
        seen.add(key)
        dots.push({ key, color: band.color })
      }
    }
    return dots
  })()

  const resolveDotColor = (line: LineConfig, index: number): string => {
    if (rowsRenderer && tooltipRows[index]?.color) return tooltipRows[index].color
    if (dotColorProp != null) {
      if (typeof dotColorProp === "function" && tooltipData) return dotColorProp(tooltipData.point, line)
      if (typeof dotColorProp === "string") return dotColorProp
    }
    return line.stroke
  }

  const indicatorColor = (() => {
    if (indicatorColorProp == null) return chartCssVars.crosshair
    if (typeof indicatorColorProp === "function") {
      return tooltipData ? indicatorColorProp(tooltipData.point) : chartCssVars.crosshair
    }
    return indicatorColorProp
  })()

  const indicatorBottom = indicatorEnd === "point" ? resolveTopmostPointY(tooltipData, lines) : undefined
  const anchorBottom = indicatorEnd === "point" ? resolveTopmostPointY(anchorOf, lines) : undefined

  // Bar charts title the panel with the category, the others with the date.
  const title = shown ? (bar ? bar.barXAccessor(shown.point) : weekdayDateFmt.format(xAccessor(shown.point))) : undefined

  const overlaySvg = (inner: unknown) =>
    h.svg
      .attrs({ "aria-hidden": "true", height: "100%", width: "100%" })
      .class("pointer-events-none absolute inset-0 overflow-visible")
      .children(h.g.attr("transform", `translate(${margin.left},${margin.top})`).children(inner as any))

  const dotCommon = {
    size: resolvedDotSize,
    springConfig,
    strokeColor: chartCssVars.background,
    strokeWidth: dotStrokeWidth,
    variant: dotVariant,
    haloBlur: dotHaloBlur,
    haloOpacity: dotHaloOpacity,
    haloScale: dotHaloScale,
    cornerRadiusFraction: dotVariant === "ring" ? dotRadiusFraction : undefined
  }

  const crosshair =
    showCrosshair && visible
      ? overlaySvg(
          TooltipIndicator(h, {
            animate: !discreteInteraction,
            bottom: indicatorBottom,
            anchorBottom,
            colorEdge: indicatorColor,
            colorEnd: indicatorEndColor,
            colorMid: indicatorColor,
            columnWidth,
            fadeEdges: indicatorDasharray ? "none" : (indicatorFadeEdges ?? "both"),
            fadeLength: indicatorFadeLength,
            gradientId: `tooltip-indicator-gradient-${ctx.id}`,
            height: innerHeight,
            springConfig,
            strokeDasharray: indicatorDasharray,
            width: "line",
            x,
            anchorX
          })
        )
      : null

  const dots =
    showDots && visible && !isHorizontal
      ? overlaySvg([
          ...(nearest
            ? // One dot that springs between points (any series) instead of one per
              // series mounting / unmounting as rows change.
              activePoint
              ? (() => {
                  const anchorActive = resolveActivePoint(anchorOf, lines) ?? activePoint
                  return [
                    TooltipDot(h, {
                      ...dotCommon,
                      color: resolveDotColor(activePoint.line, activePoint.index),
                      x: activePoint.x,
                      y: activePoint.y,
                      anchorX: anchorActive.x,
                      anchorY: anchorActive.y,
                      filterId: `tooltip-dot-halo-${ctx.id}-nearest`
                    }).key("nearest-dot")
                  ]
                })()
              : []
            : lines.map((line, index) => {
                const key = line.dataKey
                const dotX = tooltipData?.xPositions?.[key] ?? x
                const dotY = tooltipData?.yPositions[key] ?? 0
                return TooltipDot(h, {
                  ...dotCommon,
                  color: resolveDotColor(line, index),
                  x: dotX,
                  y: dotY,
                  anchorX: anchorOf?.xPositions?.[key] ?? anchorX,
                  anchorY: anchorOf?.yPositions[key] ?? 0,
                  filterId: `tooltip-dot-halo-${ctx.id}-${key}`
                }).key(key)
              })),
          ...bandDots.map((dot) => {
            const y = tooltipData?.yPositions[dot.key]
            if (y == null) return null
            return TooltipDot(h, {
              ...dotCommon,
              color: typeof dotColorProp === "string" ? dotColorProp : dot.color,
              x,
              y,
              anchorX,
              anchorY: anchorOf?.yPositions[dot.key] ?? y,
              filterId: `tooltip-dot-halo-${ctx.id}-band-${dot.key}`
            }).key(`band-${dot.key}`)
          })
        ])
      : null

  const box = ctx.boxMounted
    ? TooltipBox(h, {
        animate: boxMotion.animate,
        backgroundColor,
        className,
        containerHeight: height,
        containerWidth: width,
        exit,
        panelStyle,
        springConfig: boxMotion.springConfig,
        ...boxPlacement,
        anchorX: boxAnchorActive ? boxAnchorActive.x + margin.left : boxAnchorX,
        anchorY: boxAnchorActive
          ? boxAnchorActive.y + margin.top
          : isHorizontal && lines[0]
          ? (boxAnchorData?.yPositions[lines[0].dataKey] ?? 0) + margin.top
          : margin.top + topOffset,
        ...(boxAnchorActive ? { anchorFlipX: boxAnchorX } : {}),
        visible,
        flip: ctx.boxFlip,
        children:
          content && shown
            ? content(h, { point: shown.point, index: shown.index })
            : !content
            ? TooltipContent(h, { rows: tooltipRows, title, children: children ? children(h) : undefined })
            : null
      })?.key("tooltip-box") ?? null
    : null

  const datePill =
    showDatePill && !isHorizontal && visible && dateLabels.length > 0
      ? h.div
          .class("pointer-events-none absolute z-50 w-max")
          .style({
            left: `${discreteInteraction ? xWithMargin : anchorX + margin.left}px`,
            transform: "translateX(-50%)",
            bottom: "4px"
          })
          .onMount(
            springTo({
              tracks: discreteInteraction
                ? []
                : [
                    {
                      kind: "style",
                      name: "left",
                      target: xWithMargin,
                      ...(springConfig ?? DEFAULT_CHART_CONFIG.tooltipSpring)
                    }
                  ]
            })
          )
          .children(DateTicker(h, { currentIndex: tooltipData?.index ?? 0, labels: dateLabels }))
      : null

  return [crosshair, dots, box, datePill]
}

export default ChartTooltip

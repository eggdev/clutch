import { type AnyH, type ChartChild, type ChartCtx, chartCssVars } from "../chart-context"
import { type ChartMarker, MarkerGroup, MarkerGroupPortal, MARKERS_STATE_ID, markerContent } from "./marker-group"

export interface ChartMarkersProps {
  /** Array of markers to display */
  items: ChartMarker[]
  /** Size of each marker circle. Default: 28 */
  size?: number
  /** Whether to show vertical guide lines. Default: true */
  showLines?: boolean
  /** Whether to animate markers on entrance. Default: true */
  animate?: boolean
}

// Tooltip content for markers
export interface MarkerTooltipContentProps {
  markers: ChartMarker[]
}

const MAX_TOOLTIP_MARKERS = 2

/** The marker rows a tooltip shows for the hovered date (`MarkerTooltipContent`). */
export function MarkerTooltipContent(h: AnyH, { markers }: MarkerTooltipContentProps) {
  if (markers.length === 0) return null

  const visibleMarkers = markers.slice(0, MAX_TOOLTIP_MARKERS)
  const hiddenCount = markers.length - MAX_TOOLTIP_MARKERS

  return h.div.class("mt-2 space-y-2 border-t pt-2").children(
    visibleMarkers.map((marker) => {
      const isClickable = !!(marker.onClick || marker.href)
      return h.div
        .class("flex items-start gap-2")
        .key(marker.title)
        .children(
          h.div
            .class("flex h-5 w-5 shrink-0 items-center justify-center rounded-full")
            .attr(
              "style",
              `background-color: ${marker.color || chartCssVars.markerBackground}; border: 0.0625rem solid ${chartCssVars.markerBorder};`
            )
            .children(
              h.span
                .class("text-xs")
                .attr("style", `color: ${chartCssVars.markerForeground};`)
                .children(markerContent(h, marker.icon) as never)
            ),
          h.div
            .class("min-w-0 flex-1")
            .children(
              marker.content
                ? (markerContent(h, marker.content) as never)
                : [
                    h.div
                      .class("flex items-center gap-1.5 truncate font-medium text-popover-foreground text-sm")
                      .children(
                        marker.title,
                        isClickable ? h.span.class("text-[0.625rem] text-muted-foreground").children("↗") : null
                      ),
                    marker.description
                      ? h.div.class("truncate text-muted-foreground text-xs").children(marker.description)
                      : null
                  ]
            )
        )
    }),
    hiddenCount > 0 ? h.div.class("pl-7 text-muted-foreground text-xs").children(`+${hiddenCount} more...`) : null
  )
}

const dateOf = (point: Record<string, unknown>): Date =>
  point.date instanceof Date ? point.date : new Date(point.date as string | number)

/** `useActiveMarkers`: the markers on the hovered date. */
export function activeMarkers(ctx: Pick<ChartCtx, "tooltipData">, items: ChartMarker[]): ChartMarker[] {
  if (!ctx.tooltipData) return []
  const dateKey = dateOf(ctx.tooltipData.point).toDateString()
  return items.filter((m) => m.date.toDateString() === dateKey)
}

function groupsOf(h: AnyH, ctx: ChartCtx, props: ChartMarkersProps) {
  const { items, size = 28, showLines = true, animate = true } = props
  const { xScale, innerHeight, margin, tooltipData, animationDuration } = ctx

  // Group markers by date
  const markersByDate = new Map<string, ChartMarker[]>()
  for (const marker of items) {
    const dateKey = marker.date.toDateString()
    markersByDate.set(dateKey, [...(markersByDate.get(dateKey) ?? []), marker])
  }
  const hovered = (ctx.brush[MARKERS_STATE_ID] as { hovered?: string | null } | undefined)?.hovered ?? null
  // Y position for markers (above chart area)
  const markerY = -8

  return Array.from(markersByDate.entries()).flatMap(([dateKey, dateMarkers], groupIndex) => {
    const markerDate = dateMarkers[0]?.date
    if (!markerDate) return []
    const markerX = xScale(markerDate) ?? 0
    const isActive = tooltipData ? dateOf(tooltipData.point).toDateString() === dateKey : undefined
    const markerDelay = animate ? animationDuration / 1000 + groupIndex * 0.1 : 0
    return [
      {
        id: dateKey,
        x: markerX,
        y: markerY,
        markers: dateMarkers,
        isActive,
        isHovered: hovered === dateKey,
        size,
        showLine: showLines,
        lineHeight: innerHeight,
        marginLeft: margin.left,
        marginTop: margin.top,
        animate,
        animationDelay: markerDelay
      }
    ]
  })
}

/**
 * Date markers drawn above the plot. Markers sit 8px above the plot top and
 * the count badge reaches ~33px above it (at the default `size`), so keep
 * `margin.top` >= 36 if the chart's container clips its overflow. Chart SVGs
 * are `overflow: visible` and markers render outside the series reveal clip.
 */
export function ChartMarkers(props: ChartMarkersProps): ChartChild {
  return {
    kind: "ChartMarkers",
    // `__isChartMarkers`: rendered after the interaction overlay so markers stay interactive.
    layer: "post",
    render: (h, ctx) => groupsOf(h, ctx, props).map((group) => MarkerGroup(h, ctx, group)),
    // The fan opens in the chart container, over the plot (the original portals it there).
    overlay: (h, ctx) => groupsOf(h, ctx, props).map((group) => MarkerGroupPortal(h, ctx, group))
  }
}

export default ChartMarkers

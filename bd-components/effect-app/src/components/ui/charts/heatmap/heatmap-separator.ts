import { cn } from "@/lib/utils"
import { attrsOf } from "../chart-motion"
import type { HeatmapChild } from "./heatmap-context"
import {
  buildHeatmapSeparatorGradientStops,
  getHeatmapSeparatorLineY,
  getHeatmapSeparatorX,
  type HeatmapSeparatorGradient,
  type HeatmapSeparatorStrokeStyle,
  resolveHeatmapSeparatorStrokeDasharray
} from "./heatmap-utils"

export interface HeatmapSeparatorProps {
  /**
   * Insert a separator before every Nth column (e.g. 4 = divide every four weeks).
   * Used when `groupBy="every"`. When omitted, uses `columnSeparators` from
   * `HeatmapChart` or a sibling `HeatmapSeparator` parsed for layout.
   */
  every?: number | undefined
  /**
   * Group columns by fixed interval (`every`) or calendar quarter (`quarter`).
   * Default: `"every"`.
   */
  groupBy?: "every" | "quarter" | undefined
  /** Additional class name for each separator group. */
  className?: string | undefined
  /**
   * Extra horizontal gap between column groups in pixels (shifts cells apart).
   * Parsed from this component by `HeatmapChart` for layout. Default: 0
   */
  spacing?: number | undefined
  /** Half-width of the line band in pixels (line is centered). Default: 0 */
  paddingX?: number | undefined
  /** Inset from the bottom of the plot in pixels. Default: 0 */
  paddingY?: number | undefined
  /**
   * Distance from the chart container top to the line start, in pixels.
   * Use to align with `HeatmapXAxis` labels (e.g. `14`). The line always
   * extends to the plot bottom. Default: plot top (`margin.top`).
   */
  startOffset?: number | undefined
  /**
   * Distance below the separator line top to place quarter labels.
   * `0` aligns labels with the line top. Default: 0.
   */
  labelOffset?: number | undefined
  /** Draw Q1-Q4 labels at the start of each quarter group. Default: false */
  showLabels?: boolean | undefined
  /** Format quarter group labels. Default: `Q{n}` */
  labelFormat?: ((quarter: number, startDate: Date) => string) | undefined
  /** Additional class name for quarter labels */
  labelClassName?: string | undefined
  /** Solid or dashed separator line. Default: `"solid"` */
  strokeStyle?: HeatmapSeparatorStrokeStyle | undefined
  /** Dash pattern when `strokeStyle="dashed"`. Default: `"4,4"` */
  strokeDasharray?: string | undefined
  /** Line stroke color when `gradient` is omitted. Default: `var(--border)` */
  stroke?: string | undefined
  /**
   * Vertical stroke gradient aligned to each line's span.
   * Use matching `from`/`via`/`to` colors with fading opacities to soften the
   * top and bottom (e.g. `{ fromOpacity: 0, viaOpacity: 1, toOpacity: 0 }`).
   */
  gradient?: HeatmapSeparatorGradient | undefined
  /** Line stroke width in pixels. Default: 1 */
  strokeWidth?: number | undefined
  /** Multiplier applied to solid strokes or gradient stop opacities. Default: 1 */
  strokeOpacity?: number | undefined
}

/**
 * Vertical lines between column groups, and optional quarter labels. The
 * chart reads `every` / `groupBy` / `spacing` from this descriptor for layout.
 */
export function HeatmapSeparator(props: HeatmapSeparatorProps = {}): HeatmapChild {
  const {
    className,
    paddingX = 0,
    paddingY = 0,
    startOffset,
    labelOffset = 0,
    showLabels = false,
    labelFormat = (quarter: number) => `Q${quarter}`,
    labelClassName,
    strokeStyle = "solid",
    strokeDasharray,
    stroke = "var(--border)",
    gradient,
    strokeWidth = 1,
    strokeOpacity = 1
  } = props

  return {
    kind: "HeatmapSeparator",
    separator: { every: props.every, groupBy: props.groupBy, spacing: props.spacing },

    render: (h, ctx) => {
      const { gap, innerHeight, margin, separatorLayout, xScale } = ctx
      if (!separatorLayout || separatorLayout.atColumns.length === 0) {
        return null
      }

      const separators = separatorLayout.atColumns.map((columnIndex) => ({
        columnIndex,
        x: getHeatmapSeparatorX(columnIndex, gap, separatorLayout, xScale)
      }))

      const { y1: lineY1, y2: lineY2 } = getHeatmapSeparatorLineY({
        innerHeight,
        marginTop: margin.top,
        paddingY,
        ...(startOffset === undefined ? {} : { startOffset })
      })

      const gradientId = `heatmap-separator-gradient-${ctx.id}`
      const resolvedStroke = gradient ? `url(#${gradientId})` : stroke
      const resolvedStrokeDasharray = resolveHeatmapSeparatorStrokeDasharray(strokeStyle, strokeDasharray)
      const gradientStops = gradient ? buildHeatmapSeparatorGradientStops(gradient, strokeOpacity) : null

      return [
        gradientStops
          ? h.defs.key("separator-defs").children(
              h.linearGradient
                .attrs({
                  gradientUnits: "userSpaceOnUse",
                  id: gradientId,
                  x1: "0",
                  x2: "0",
                  y1: String(lineY1),
                  y2: String(lineY2)
                })
                .children(
                  gradientStops.map((s) =>
                    h.stop
                      .attrs({ offset: s.offset, "stop-color": s.color, "stop-opacity": String(s.opacity) })
                      .key(`stop-${s.offset}`)
                  )
                )
            )
          : null,
        h.g.key("separator-lines").children(
          separators.map((separator) =>
            h.g
              .attrs(attrsOf({ class: cn(className) || undefined, transform: `translate(${separator.x}, 0)` }))
              .key(`separator-${separator.columnIndex}`)
              .children(
                paddingX > 0
                  ? h.rect
                      .attrs({
                        fill: "transparent",
                        height: String(lineY2 - lineY1),
                        width: String(paddingX * 2),
                        x: String(-paddingX),
                        y: String(lineY1)
                      })
                      .key("padding")
                  : null,
                h.line
                  .attrs(
                    attrsOf({
                      stroke: resolvedStroke,
                      "stroke-dasharray": resolvedStrokeDasharray,
                      "stroke-opacity": gradient ? undefined : strokeOpacity,
                      "stroke-width": strokeWidth,
                      x1: 0,
                      x2: 0,
                      y1: lineY1,
                      y2: lineY2
                    })
                  )
                  .key("line")
              )
          )
        )
      ]
    },

    overlay: (h, ctx) => {
      const { margin, separatorLayout, xScale } = ctx
      if (!(showLabels && separatorLayout?.groups.length)) {
        return null
      }
      const separatorTop = startOffset ?? margin.top
      const labelTop = separatorTop + labelOffset

      return separatorLayout.groups.map((group) => {
        const key = `${group.year}-Q${group.quarter}-${group.startColumnIndex}`
        return h.div
          .attr("class", "pointer-events-none absolute")
          .style({
            top: `${labelTop}px`,
            left: `${margin.left + xScale(group.startColumnIndex)}px`,
            width: "0px",
            display: "flex",
            justifyContent: "flex-start"
          })
          .key(`${ctx.id}:separator-label:${key}`)
          .children(
            h.span
              .attr("class", cn("whitespace-nowrap text-muted-foreground text-xs", labelClassName))
              .children(labelFormat(group.quarter, group.startDate))
          )
      })
    }
  }
}

export default HeatmapSeparator

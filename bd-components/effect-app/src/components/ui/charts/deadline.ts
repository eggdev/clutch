import { motionEl, type Transition } from "@/lib/motion"
import type { AnyH, ChartChild } from "./chart-context"
import { flat } from "./chart-keys"
import { firstIndexOnOrAfter, toValidDate } from "./date-ranges"
import { type PatternPresetId, renderPatternPreset } from "./pattern-preset"
import { type CategorySlots, categorySlots } from "./use-category-slots"
import { isReferenceAreaVisiblePhase } from "./y-domain-utils"

export type DeadlineFillType = "pattern" | "solid" | "gradient" | "none"

export type DeadlineDate = Date | number | string

export interface DeadlineProps {
  /** Date of the marker line (left edge of the region). */
  date: DeadlineDate
  /** Where the region ends. Default: the right edge of the plot. */
  endDate?: DeadlineDate
  /** Line and fill colour. Default: `var(--chart-negative, var(--destructive))` (red) */
  color?: string
  /** Default: `"pattern"` (diagonal stripes). `"none"` draws only the line. */
  fillType?: DeadlineFillType
  /** Default: 0.6 for `pattern`, 0.12 for `solid`, 0.25 for `gradient`. */
  fillOpacity?: number
  /** `gradient` only: opacity at the region's right edge. Default: 0 */
  gradientToOpacity?: number
  /** Pattern preset when `fillType` is `"pattern"`. Default: `"diagonal"` */
  pattern?: PatternPresetId
  /** Default: 1.5 */
  patternScale?: number
  /** Default: 1 */
  patternStrokeWidth?: number
  /** Fade the region out towards its right edge. Default: true */
  fade?: boolean
  /** Fraction (0-1) of the region, measured from the right, that fades. Default: 0.5 */
  fadeLength?: number
  /** Draw the vertical marker line. Default: true */
  showLine?: boolean
  /** Line colour. Default: `color` */
  stroke?: string
  /** Default: 1 */
  strokeWidth?: number
  /** Default: undefined (solid). */
  strokeDasharray?: string
  /** Default: 1 */
  strokeOpacity?: number
  /** Text drawn beside the marker line. */
  label?: string
  /** Default: `"top"` */
  labelPosition?: "top" | "bottom"
  /** Default: `color` */
  labelColor?: string
  /**
   * Band (bar chart) scales only: data key holding each row's date. Default:
   * first field holding a `Date` or `"YYYY-MM-DD"` string.
   */
  dateKey?: string
  className?: string
}

const DEFAULT_COLOR = "var(--chart-negative, var(--chart-negative, var(--destructive)))"
const ENTER_FADE_MS = 420
const LABEL_INSET = 6
const LABEL_FLIP_WIDTH = 96

function defaultFillOpacity(fillType: DeadlineFillType): number {
  if (fillType === "pattern") return 0.6
  if (fillType === "gradient") return 0.25
  return 0.12
}

interface DeadlineRegion {
  /** Unclipped pixel bounds: fade gradients stay pinned to data while panning. */
  x0: number
  x1: number
}

function resolveDeadlineRegion(
  startTime: number | undefined,
  endTime: number | undefined,
  o: {
    innerWidth: number
    slots: CategorySlots | null
    isBandScale: boolean
    xScale: (value: Date) => number
  }
): DeadlineRegion | null {
  const { innerWidth, slots, isBandScale, xScale } = o
  if (startTime == null) return null
  if (slots) {
    if (slots.axis !== "x") return null
    const startIndex = firstIndexOnOrAfter(slots.dates, new Date(startTime))
    if (startIndex < 0) return null
    const endIndex = endTime == null ? -1 : firstIndexOnOrAfter(slots.dates, new Date(endTime))
    return { x0: slots.slotStart(startIndex), x1: endIndex < 0 ? innerWidth : slots.slotStart(endIndex) }
  }
  if (isBandScale) return null
  return { x0: xScale(new Date(startTime)), x1: endTime == null ? innerWidth : xScale(new Date(endTime)) }
}

/**
 * Due-date / point-of-no-return marker: a vertical line at `date` with a
 * region extending right (to `endDate` or the plot edge) that fades out.
 * Works on time scales (line / area / composed) and vertical bar charts
 * (band scale: the region starts at the first row on or after `date`).
 */
export function Deadline(props: DeadlineProps): ChartChild {
  const {
    date,
    endDate,
    color = DEFAULT_COLOR,
    fillType = "pattern",
    fillOpacity,
    gradientToOpacity = 0,
    pattern = "diagonal",
    patternScale = 1.5,
    patternStrokeWidth = 1,
    fade = true,
    fadeLength = 0.5,
    showLine = true,
    stroke,
    strokeWidth = 1,
    strokeDasharray,
    strokeOpacity = 1,
    label,
    labelPosition = "top",
    labelColor,
    dateKey,
    className
  } = props
  return {
    kind: "Deadline",
    layer: "underlay",
    render: (h, ctx) => {
      const { innerWidth, innerHeight, xScale, chartPhase, enterTransition } = ctx
      const startTime = toValidDate(date)?.getTime()
      const endTime = endDate == null ? undefined : toValidDate(endDate)?.getTime()
      if (!(innerWidth > 0 && innerHeight > 0) || startTime == null) return null
      const region = resolveDeadlineRegion(startTime, endTime, {
        innerWidth,
        slots: categorySlots(ctx, dateKey),
        isBandScale: ctx.bar != null,
        xScale: xScale as never
      })
      if (!region || region.x1 <= region.x0) return null

      const uid = `${ctx.id}-${startTime}`
      const patternId = `chart-deadline-pattern-${uid}`
      const usesPattern = fillType === "pattern" && pattern !== "none"
      const patternNode = usesPattern
        ? renderPatternPreset(h, pattern, patternId, { color, scale: patternScale, strokeWidth: patternStrokeWidth })
        : null

      const { x0 } = region
      const clipX0 = Math.max(0, x0)
      const clipX1 = Math.min(innerWidth, region.x1)
      const lineVisible = showLine && x0 >= 0 && x0 <= innerWidth
      const hasFill = fillType !== "none" && clipX1 > clipX0
      if (!(lineVisible || hasFill)) return null

      const visible = isReferenceAreaVisiblePhase(chartPhase)
      const fadeTransition: Transition =
        enterTransition && typeof enterTransition === "object"
          ? enterTransition
          : { duration: ENTER_FADE_MS / 1000, ease: "easeOut" }

      return motionEl(
        h.g.attrs({ "aria-hidden": "true", class: className ?? "chart-deadline", opacity: "0" }),
        { initial: { opacity: 0 }, animate: { opacity: visible ? 1 : 0 }, transition: fadeTransition }
      )
        .key(`deadline-${uid}`)
        .children(
          hasFill
            ? regionFill(h, {
                region,
                clipX0,
                clipX1,
                innerHeight,
                uid,
                color,
                fillType,
                opacity: fillOpacity ?? defaultFillOpacity(fillType),
                gradientToOpacity,
                patternNode,
                patternId,
                fade,
                fadeLength
              })
            : null,
          lineVisible
            ? markerLine(h, {
                x: x0,
                innerHeight,
                color,
                stroke,
                strokeWidth,
                strokeDasharray,
                strokeOpacity,
                label,
                labelColor,
                labelPosition,
                labelFlipped: x0 > innerWidth - LABEL_FLIP_WIDTH
              })
            : null
        )
    }
  }
}

function regionFill(
  h: AnyH,
  o: {
    region: DeadlineRegion
    clipX0: number
    clipX1: number
    innerHeight: number
    uid: string
    color: string
    fillType: DeadlineFillType
    opacity: number
    gradientToOpacity: number
    patternNode: unknown
    patternId: string
    fade: boolean
    fadeLength: number
  }
) {
  const { region, clipX0, clipX1, innerHeight, uid, color, fillType, opacity, gradientToOpacity, patternNode, patternId, fade, fadeLength } = o
  const fadeMaskId = `chart-deadline-fade-${uid}`
  const fillGradientId = `chart-deadline-fill-${uid}`
  const fadeStart = 1 - Math.min(1, Math.max(0, fadeLength))
  const useFade = fade && fadeLength > 0
  let fillRef = color
  if (fillType === "gradient") fillRef = `url(#${fillGradientId})`
  else if (patternNode) fillRef = `url(#${patternId})`
  const gradientAttrs = {
    gradientUnits: "userSpaceOnUse",
    x1: String(region.x0),
    x2: String(region.x1),
    y1: "0",
    y2: "0"
  }
  const stop = (offset: number, stopColor: string, stopOpacity: number) =>
    h.stop.attrs({ offset: String(offset), "stop-color": stopColor, "stop-opacity": String(stopOpacity) })
  return flat([
    h.defs.children(
      flat([
        useFade
          ? [
              h.linearGradient
                .attrs({ id: `${fadeMaskId}-gradient`, ...gradientAttrs })
                .children(stop(0, "white", 1), stop(fadeStart, "white", 1), stop(1, "white", 0)),
              h.mask
                .attr("id", fadeMaskId)
                .children(
                  h.rect.attrs({
                    fill: `url(#${fadeMaskId}-gradient)`,
                    height: String(innerHeight),
                    width: String(clipX1 - clipX0),
                    x: String(clipX0),
                    y: "0"
                  })
                )
            ]
          : null,
        fillType === "gradient"
          ? h.linearGradient
              .attrs({ id: fillGradientId, ...gradientAttrs })
              .children(stop(0, color, 1), stop(1, color, opacity > 0 ? gradientToOpacity / opacity : 0))
          : null
      ])
    ),
    patternNode,
    h.rect.attrs({
      fill: fillRef,
      height: String(innerHeight),
      ...(useFade ? { mask: `url(#${fadeMaskId})` } : {}),
      opacity: String(opacity),
      width: String(clipX1 - clipX0),
      x: String(clipX0),
      y: "0"
    })
  ])
}

function markerLine(
  h: AnyH,
  o: {
    x: number
    innerHeight: number
    color: string
    stroke: string | undefined
    strokeWidth: number
    strokeDasharray: string | undefined
    strokeOpacity: number
    label: string | undefined
    labelColor: string | undefined
    labelPosition: "top" | "bottom"
    labelFlipped: boolean
  }
) {
  const { x, innerHeight, color, stroke, strokeWidth, strokeDasharray, strokeOpacity, label, labelColor, labelPosition, labelFlipped } = o
  const bottom = labelPosition === "bottom"
  return flat([
    h.line.attrs({
      stroke: stroke ?? color,
      ...(strokeDasharray ? { "stroke-dasharray": strokeDasharray } : {}),
      "stroke-opacity": String(strokeOpacity),
      "stroke-width": String(strokeWidth),
      x1: String(x),
      x2: String(x),
      y1: "0",
      y2: String(innerHeight)
    }),
    label
      ? h.el("text")
          .attrs({
            "dominant-baseline": bottom ? "auto" : "hanging",
            fill: labelColor ?? color,
            "font-size": "11",
            "font-weight": "500",
            "text-anchor": labelFlipped ? "end" : "start",
            x: String(labelFlipped ? x - LABEL_INSET : x + LABEL_INSET),
            y: String(bottom ? innerHeight - LABEL_INSET : LABEL_INSET)
          })
          .children(label)
      : null
  ])
}

export default Deadline

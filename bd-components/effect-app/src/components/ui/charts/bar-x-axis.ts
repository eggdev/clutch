import { motionEl } from "@/lib/motion"
import type { AnyH, ChartChild, ChartCtx } from "./chart-context"
import { type ChartLabelCount, resolveResponsiveChartLabelCount } from "./responsive-chart-label-count"

export interface BarXAxisProps {
  /** Width of the date ticker box for fade calculation. Default: 50 */
  tickerHalfWidth?: number
  /** Whether to show all labels or skip some for dense data. Default: false */
  showAllLabels?: boolean
  /** Maximum number of labels to show. Supports responsive breakpoints. */
  maxLabels?: ChartLabelCount
}

function barXAxisLabel(
  h: AnyH,
  options: { label: string; x: number; crosshairX: number | null; isHovering: boolean; tickerHalfWidth: number }
) {
  const { label, x, crosshairX, isHovering, tickerHalfWidth } = options
  const fadeBuffer = 20
  const fadeRadius = tickerHalfWidth + fadeBuffer

  let opacity = 1
  if (isHovering && crosshairX !== null) {
    const distance = Math.abs(x - crosshairX)
    if (distance < tickerHalfWidth) opacity = 0
    else if (distance < fadeRadius) opacity = (distance - tickerHalfWidth) / fadeBuffer
  }

  // Zero-width container for perfect centering.
  return h.div
    .class("absolute")
    .style({ left: `${x}px`, bottom: "12px", width: "0px", display: "flex", justifyContent: "center" })
    .key(`${label}-${x}`)
    .children(
      motionEl(h.span.class("whitespace-nowrap text-muted-foreground text-xs"), {
        initial: { opacity: 1 },
        animate: { opacity },
        transition: { duration: 0.4, ease: "easeInOut" }
      }).children(label)
    )
}

function renderBarXAxis(h: AnyH, ctx: ChartCtx, props: BarXAxisProps) {
  const bar = ctx.bar
  if (!bar) return null
  const { tickerHalfWidth = 50, showAllLabels = false, maxLabels = 12 } = props
  const { margin, data, width, tooltipData } = ctx
  const { barScale, bandWidth, barXAccessor } = bar
  if (!bandWidth) return null
  const resolvedMaxLabels = resolveResponsiveChartLabelCount(maxLabels, width, 12)

  const allLabels = data.map((d) => {
    const label = barXAccessor(d)
    const bandX = barScale(label) ?? 0
    // Center the label under the bar group
    return { label, x: bandX + bandWidth / 2 + margin.left }
  })
  let labelsToShow = allLabels
  if (!(showAllLabels || allLabels.length <= resolvedMaxLabels)) {
    // Skip some labels to avoid crowding.
    const step = Math.ceil(allLabels.length / Math.max(1, resolvedMaxLabels))
    labelsToShow = allLabels.filter((_, i) => i % step === 0)
  }

  const isHovering = tooltipData !== null
  const crosshairX = tooltipData ? tooltipData.x + margin.left : null
  return h.div
    .class("pointer-events-none absolute inset-0")
    .children(
      labelsToShow.map((item) =>
        barXAxisLabel(h, { crosshairX, isHovering, label: item.label, tickerHalfWidth, x: item.x })
      )
    )
}

/** Category labels under a vertical `BarChart`. */
export function BarXAxis(props: BarXAxisProps = {}): ChartChild {
  return { kind: "BarXAxis", layer: "clipExcluded", overlay: (h, ctx) => renderBarXAxis(h, ctx, props) }
}

export default BarXAxis

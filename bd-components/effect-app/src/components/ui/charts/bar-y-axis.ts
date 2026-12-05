import { motionEl } from "@/lib/motion"
import type { AnyH, ChartChild, ChartCtx } from "./chart-context"

export interface BarYAxisProps {
  /** Whether to show all labels or skip some for dense data. Default: true */
  showAllLabels?: boolean
  /** Maximum number of labels to show. Default: 20 */
  maxLabels?: number
}

function barYAxisLabel(h: AnyH, options: { label: string; y: number; bandHeight: number; isHovered: boolean }) {
  const { label, y, bandHeight, isHovered } = options
  return h.div
    .class("absolute right-0 flex items-center justify-end pr-2")
    .style({ top: `${y}px`, height: `${bandHeight}px` })
    .key(`${label}-${y}`)
    .children(
      motionEl(h.span.class("truncate whitespace-nowrap text-right text-xs").style({ maxWidth: "70px" }), {
        initial: { opacity: 0.7, color: "var(--chart-label, var(--muted-foreground))" },
        animate: {
          opacity: isHovered ? 1 : 0.7,
          color: isHovered ? "var(--foreground)" : "var(--chart-label, var(--muted-foreground))"
        },
        transition: { duration: 0.15 }
      }).children(label)
    )
}

function renderBarYAxis(h: AnyH, ctx: ChartCtx, props: BarYAxisProps) {
  const bar = ctx.bar
  if (!bar) return null
  const { showAllLabels = true, maxLabels = 20 } = props
  const { margin, data } = ctx
  const { barScale, bandWidth, barXAccessor, hoveredBarIndex } = bar
  if (!bandWidth) return null

  const allLabels = data.map((d, i) => {
    const label = barXAccessor(d)
    // Center the label vertically within the band
    return { label, y: (barScale(label) ?? 0) + margin.top, bandHeight: bandWidth, index: i }
  })
  let labelsToShow = allLabels
  if (!(showAllLabels || allLabels.length <= maxLabels)) {
    const step = Math.ceil(allLabels.length / maxLabels)
    labelsToShow = allLabels.filter((_, i) => i % step === 0)
  }

  return h.div
    .class("pointer-events-none absolute top-0 bottom-0")
    .style({ left: "0px", width: `${margin.left}px` })
    .children(
      labelsToShow.map((item) =>
        barYAxisLabel(h, {
          bandHeight: item.bandHeight,
          isHovered: hoveredBarIndex === item.index,
          label: item.label,
          y: item.y
        })
      )
    )
}

/** Category labels beside a horizontal `BarChart`. */
export function BarYAxis(props: BarYAxisProps = {}): ChartChild {
  return { kind: "BarYAxis", layer: "clipExcluded", overlay: (h, ctx) => renderBarYAxis(h, ctx, props) }
}

export default BarYAxis

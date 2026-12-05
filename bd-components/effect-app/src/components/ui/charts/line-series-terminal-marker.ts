import { motionEl } from "@/lib/motion"
import { type ChartChild, yScaleFor } from "./chart-context"
import { StaticSeriesPointMarker } from "./series-point-marker"

export interface LineSeriesTerminalMarkerProps {
  dataKey: string
  yAxisId?: string | number
  fill?: string
  stroke?: string
  radius?: number
  ringGap?: number
  strokeWidth?: number
}

function isTerminalMarkerPhaseVisible(phase: string): boolean {
  return phase === "ready" || phase === "exitingReady"
}

/** Hollow ring at the last data point: shared anchor for projection lines. */
export function LineSeriesTerminalMarker(props: LineSeriesTerminalMarkerProps): ChartChild {
  const { dataKey, yAxisId, fill = "transparent", stroke = "var(--chart-1)", radius = 5, ringGap = 0, strokeWidth = 1.5 } = props
  return {
    kind: "LineSeriesTerminalMarker",
    // `__isPostOverlay` in the original.
    layer: "post",
    render: (h, ctx) => {
      const { data, xScale, xAccessor, chartPhase, revealEpoch, enterTransition } = ctx
      const yScale = yScaleFor(ctx, yAxisId)
      const lastRow = data.at(-1)
      if (!lastRow) return null
      const value = lastRow[dataKey]
      if (typeof value !== "number") return null
      const cx = xScale(xAccessor(lastRow)) ?? 0
      const cy = yScale(value) ?? 0

      const visible = isTerminalMarkerPhaseVisible(chartPhase)
      const fadeTransition =
        enterTransition && typeof enterTransition === "object" ? enterTransition : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
      return motionEl(
        h.g
          // motion reads an SVG element's current opacity from its attribute.
          .attrs({ opacity: "0" })
          .key(`terminal-${dataKey}-${revealEpoch ?? 0}`),
        {
          initial: { opacity: 0, scale: 0.55 },
          animate: { opacity: visible ? 1 : 0, scale: visible ? 1 : 0.55 },
          transition: fadeTransition as never
        }
      )
        .style({ transformBox: "fill-box", transformOrigin: `${cx}px ${cy}px` } as never)
        .children(StaticSeriesPointMarker(h, { cx, cy, fill, radius, ringGap, stroke, strokeWidth }))
    }
  }
}

export default LineSeriesTerminalMarker

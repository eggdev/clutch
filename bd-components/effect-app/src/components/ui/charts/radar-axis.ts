import type { AnyH } from "./chart-context"
import { anchor } from "./radial-motion"
import { radarEnter } from "./radar-motion"
import { type RadarChild, type RadarCtx, radarCssVars } from "./radar-context"

export interface RadarAxisProps {
  /** Axis line stroke color. Default: var(--border) */
  stroke?: string | undefined
  /** Axis line stroke opacity. Default: 0.6 */
  strokeOpacity?: number | undefined
  /** Additional class name */
  className?: string | undefined
}

export function RadarAxis(options: RadarAxisProps = {}): RadarChild {
  return { kind: "RadarAxis", layer: "svg", render: (h, ctx: RadarCtx) => radarAxis(h, ctx, options) }
}

function radarAxis(h: AnyH, ctx: RadarCtx, options: RadarAxisProps) {
  const { stroke = radarCssVars.border, strokeOpacity = 0.6, className = "" } = options
  const { metrics, radius, getAngle, animate } = ctx

  // Animation delay base
  const axisBaseDelay = 0

  return h.g.attr("class", className).children(
    metrics.map((metric, i) => {
      const angle = getAngle(i)
      const targetX = radius * Math.cos(angle)
      const targetY = radius * Math.sin(angle)
      const first = anchor(`${ctx.id}:axis:${metric.key}`, () => (animate ? { x2: 0, y2: 0 } : { x2: targetX, y2: targetY }))
      return h.el("line")
        .key(`axis-${metric.key}`)
        .attrs({
          stroke,
          "stroke-opacity": String(strokeOpacity),
          "stroke-width": "1",
          x1: "0",
          y1: "0",
          x2: String(first.x2),
          y2: String(first.y2)
        })
        .onMount(
          radarEnter({
            initial: first,
            animate: { x2: targetX, y2: targetY },
            transition: {
              type: "spring",
              stiffness: 80,
              damping: 15,
              mass: 1,
              delay: animate ? axisBaseDelay + i * 0.05 : 0
            }
          })
        )
    })
  )
}

export default RadarAxis

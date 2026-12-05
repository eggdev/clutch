import type { AnyH } from "./chart-context"
import { anchor } from "./radial-motion"
import { radarEnter } from "./radar-motion"
import { type RadarChild, type RadarCtx, radarCssVars } from "./radar-context"

export interface RadarLabelsProps {
  /** Distance from the chart edge. Default: 24 */
  offset?: number | undefined
  /** Font size for labels. Default: 11 */
  fontSize?: number | undefined
  /** Enable interactive hover on labels. Default: false */
  interactive?: boolean | undefined
  /** Additional class name */
  className?: string | undefined
}

export function RadarLabels(options: RadarLabelsProps = {}): RadarChild {
  return { kind: "RadarLabels", layer: "svg", render: (h, ctx: RadarCtx) => radarLabels(h, ctx, options) }
}

function radarLabels(h: AnyH, ctx: RadarCtx, options: RadarLabelsProps) {
  const { offset = 24, fontSize = 11, interactive = false, className = "" } = options
  const { metrics, radius, levels, getAngle, animate } = ctx

  // Label animation delay (starts after grid begins)
  const gridStagger = 0.08
  const labelDelay = levels * gridStagger * 0.5

  const labelRadius = radius + offset

  return h.g.attr("class", className).children(
    metrics.map((metric, i) => {
      const angle = getAngle(i)
      const x = labelRadius * Math.cos(angle)
      const y = labelRadius * Math.sin(angle)
      const initial = anchor(`${ctx.id}:label:${metric.key}`, () =>
        animate ? { opacity: 0, x: 0, y: 0 } : { opacity: 1, x, y }
      )
      return h.g
        .key(`label-${metric.key}`)
        .style({
          opacity: String(initial.opacity),
          transform: `translateX(${initial.x}px) translateY(${initial.y}px)`,
          transformOrigin: "50% 50%",
          transformBox: "fill-box"
        } as never)
        .onMount(
          radarEnter({
            initial,
            animate: { opacity: 1, x, y },
            transition: {
              opacity: { duration: 0.5, delay: animate ? labelDelay + i * 0.08 : 0 },
              x: { type: "spring", stiffness: 80, damping: 15 },
              y: { type: "spring", stiffness: 80, damping: 15 }
            }
          })
        )
        .children(
          h.el("text")
            .attrs({
              class: interactive ? "cursor-pointer transition-opacity duration-fast hover:opacity-100" : "",
              "dominant-baseline": "middle",
              "font-size": String(fontSize),
              "font-weight": "500",
              opacity: String(interactive ? 0.8 : 1),
              style: `fill:${radarCssVars.label}`,
              "text-anchor": "middle",
              x: "0",
              y: "0"
            })
            .children(metric.label)
        )
    })
  )
}

export default RadarLabels

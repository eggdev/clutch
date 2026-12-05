import { lineRadial } from "d3-shape"
import type { AnyH } from "./chart-context"
import { transitionWithDelay } from "./motion-utils"
import { anchor } from "./radial-motion"
import { radarEnter } from "./radar-motion"
import { type RadarChild, type RadarCtx, radarCssVars } from "./radar-context"

export interface RadarGridProps {
  /** Show level value labels. Default: true */
  showLabels?: boolean | undefined
  /** Grid line stroke color. Default: var(--border) */
  stroke?: string | undefined
  /** Grid line stroke opacity. Default: 0.6 */
  strokeOpacity?: number | undefined
  /** Additional class name */
  className?: string | undefined
}

export function RadarGrid(options: RadarGridProps = {}): RadarChild {
  return { kind: "RadarGrid", layer: "svg", render: (h, ctx: RadarCtx) => radarGrid(h, ctx, options) }
}

function radarGrid(h: AnyH, ctx: RadarCtx, options: RadarGridProps) {
  const { showLabels = true, stroke = radarCssVars.border, strokeOpacity = 0.6, className = "" } = options
  const { metrics, radius, levels, animate, enterTransition, staggerScale, enterDurationMs, motionReplayKey } = ctx

  const durationFactor = enterDurationMs / 1100
  const gridStagger = 0.08 * staggerScale * durationFactor

  // Angles for the radial lines (one per metric)
  const degrees = 360
  const angles = [...new Array(metrics.length + 1)].map((_, i) => ({
    angle: i * (degrees / metrics.length) + degrees / metrics.length / 2
  }))

  // Radial scale for converting degrees to radians (range [0, 2PI], domain [360, 0])
  const radialScale = (deg: number) => ((deg - degrees) / (0 - degrees)) * Math.PI * 2

  const labelDelay = levels * gridStagger * 0.5
  const spring = { type: "spring", stiffness: 100, damping: 15, mass: 1 } as const

  return h.g.attr("class", className).children(
    // Concentric grid circles
    [...new Array(levels)].map((_, i) => {
      const targetRadius = ((i + 1) * radius) / levels
      const d =
        lineRadial<{ angle: number }>()
          .angle((p) => radialScale(p.angle))
          .radius(targetRadius)(angles) ?? ""
      const initial = anchor(`${ctx.id}:grid:${i}:${motionReplayKey}`, () =>
        animate ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }
      )
      return h.g
        .key(`grid-${i}-${motionReplayKey}`)
        .style({
          opacity: String(initial.opacity),
          transform: initial.scale === 1 ? "none" : `scale(${initial.scale})`,
          transformOrigin: "50% 50%",
          transformBox: "fill-box"
        } as never)
        .onMount(
          radarEnter({
            initial,
            animate: { scale: 1, opacity: 1 },
            transition: animate ? transitionWithDelay(enterTransition, i * gridStagger, spring) : {}
          })
        )
        .children(
          h.path.attrs({
            class: "visx-line-radial",
            d,
            fill: "none",
            stroke,
            "stroke-linecap": "round",
            "stroke-opacity": String(strokeOpacity),
            "stroke-width": "1"
          })
        )
    }),
    // Grid level labels
    showLabels
      ? [...new Array(levels)].map((_, i) => {
          const initial = anchor(`${ctx.id}:grid-label:${i}:${motionReplayKey}`, () =>
            animate ? { opacity: 0 } : { opacity: 1 }
          )
          return h.g
            .key(`level-label-${i}-${motionReplayKey}`)
            .style({ opacity: String(initial.opacity) })
            .onMount(
              radarEnter({
                initial,
                animate: { opacity: 1 },
                transition: animate ? transitionWithDelay(enterTransition, labelDelay + i * 0.06 * durationFactor) : {}
              })
            )
            .children(
              h.el("text")
                .attrs({
                  "dominant-baseline": "middle",
                  fill: radarCssVars.foregroundMuted,
                  "font-size": "9",
                  "text-anchor": "start",
                  x: "4",
                  y: String(-((i + 1) * radius) / levels)
                })
                .children(String(((i + 1) * 100) / levels))
            )
        })
      : null
  )
}

export default RadarGrid

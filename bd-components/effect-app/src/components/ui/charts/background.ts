import { motionEl, type Transition } from "@/lib/motion"
import type { ChartChild } from "./chart-context"
import { type PatternPresetId, type PatternPresetOptions, renderPatternPreset } from "./pattern-preset"

export type BackgroundPatternPreset = PatternPresetId

export interface BackgroundProps extends PatternPresetOptions {
  /** Pattern preset. `"none"` renders nothing. */
  pattern?: BackgroundPatternPreset
  /** Pattern stroke color. Default: `var(--chart-grid, var(--border))` */
  color?: string
  /** Apply the pattern texture to the plot area. Default: true */
  showFill?: boolean
  /** Pattern fill opacity. Default: 1 */
  opacity?: number
  /** Fade pattern at the left and right chart edges. Default: true */
  fadeHorizontal?: boolean
  /** Fade pattern at the top and bottom chart edges. Default: true */
  fadeVertical?: boolean
  /** Horizontal fade zone as % of plot width per edge. Default: 10 */
  fadeHorizontalLength?: number
  /** Vertical fade zone as % of plot height per edge. Default: 10 */
  fadeVerticalLength?: number
}

const BACKGROUND_ENTER_FADE_MS = 420

function clampFadeLength(length: number): number {
  return Math.min(45, Math.max(0, length))
}

function fadeMaskStops(lengthPercent: number): Array<{ offset: string; opacity: number }> {
  const edge = clampFadeLength(lengthPercent)
  return [
    { offset: "0%", opacity: 0 },
    { offset: `${edge}%`, opacity: 1 },
    { offset: `${100 - edge}%`, opacity: 1 },
    { offset: "100%", opacity: 0 }
  ]
}

/** Plot-area pattern fill for charts without a grid. Renders behind series layers (clip-excluded). */
export function Background(props: BackgroundProps = {}): ChartChild {
  const {
    pattern = "diagonal",
    color = "var(--chart-grid, var(--border))",
    scale = 1,
    strokeWidth,
    radius,
    complement,
    fill,
    dotFill,
    tileBackground,
    showFill = true,
    opacity = 1,
    fadeHorizontal = true,
    fadeVertical = true,
    fadeHorizontalLength = 10,
    fadeVerticalLength = 10
  } = props
  return {
    kind: "Background",
    layer: "clipExcluded",
    render: (h, ctx) => {
      const { innerWidth, innerHeight, isLoaded, enterTransition } = ctx
      if (pattern === "none" || !showFill || innerWidth <= 0 || innerHeight <= 0) return null
      const patternId = `chart-background-${ctx.id}`
      const patternNode = renderPatternPreset(h, pattern, patternId, {
        color,
        scale,
        strokeWidth,
        radius,
        complement,
        fill,
        dotFill,
        tileBackground
      })
      if (!patternNode) return null

      const hStops = fadeMaskStops(fadeHorizontalLength)
      const vStops = fadeMaskStops(fadeVerticalLength)
      const fadeMask = fadeHorizontal || fadeVertical
      const hMaskId = `chart-background-fade-h-${ctx.id}`
      const hGradientId = `${hMaskId}-gradient`
      const vMaskId = `chart-background-fade-v-${ctx.id}`
      const vGradientId = `${vMaskId}-gradient`
      const combinedMaskId = `chart-background-fade-${ctx.id}`

      let maskRef: string | undefined
      if (fadeHorizontal && fadeVertical) maskRef = `url(#${combinedMaskId})`
      else if (fadeHorizontal) maskRef = `url(#${hMaskId})`
      else if (fadeVertical) maskRef = `url(#${vMaskId})`

      const plotRect = (fillRef: string) =>
        h.rect.attrs({ fill: fillRef, height: String(innerHeight), width: String(innerWidth), x: "0", y: "0" })
      const stops = (list: typeof hStops) =>
        list.map((stop) => h.stop.attr("offset", stop.offset).style({ stopColor: "white", stopOpacity: String(stop.opacity) }))

      const revealOpacity = isLoaded ? opacity : 0
      const enterFade: Transition =
        enterTransition && typeof enterTransition === "object"
          ? enterTransition
          : { duration: BACKGROUND_ENTER_FADE_MS / 1000, ease: "easeOut" }

      return h.g.attrs({ "aria-hidden": "true", class: "chart-background" }).children(
        fadeMask
          ? h.defs.children(
              fadeHorizontal
                ? [
                    h.linearGradient.attrs({ id: hGradientId, x1: "0%", x2: "100%", y1: "0%", y2: "0%" }).children(stops(hStops)),
                    h.mask.attr("id", hMaskId).children(plotRect(`url(#${hGradientId})`))
                  ]
                : null,
              fadeVertical
                ? [
                    h.linearGradient.attrs({ id: vGradientId, x1: "0%", x2: "0%", y1: "0%", y2: "100%" }).children(stops(vStops)),
                    h.mask.attr("id", vMaskId).children(plotRect(`url(#${vGradientId})`))
                  ]
                : null,
              fadeHorizontal && fadeVertical
                ? h.mask.attr("id", combinedMaskId).children(h.g.attr("mask", `url(#${hMaskId})`).children(plotRect(`url(#${vGradientId})`)))
                : null
            )
          : null,
        h.defs.children(patternNode),
        motionEl(
          h.rect.attrs({
            fill: `url(#${patternId})`,
            height: String(innerHeight),
            opacity: "0",
            width: String(innerWidth),
            x: "0",
            y: "0",
            ...(maskRef ? { mask: maskRef } : {})
          }),
          {
            initial: { opacity: 0 },
            animate: { opacity: revealOpacity },
            transition: isLoaded ? enterFade : { duration: 0 }
          }
        )
      )
    }
  }
}

export default Background

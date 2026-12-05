import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { flat } from "./chart-keys"
import { arcPathD } from "./radial-motion"
import { type RadialBuildInput, radialShell } from "./radial-shell"
import { defaultRingColors, type RingChild, type RingCtx, type RingData, ringCssVars } from "./ring-context"
import { visxGroup } from "./visx-shapes"

export interface RingChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Data array - each item represents a ring */
  data: RingData[]
  /** Chart size in pixels. If not provided, uses parent container size */
  size?: number | undefined
  /** Stroke width of each ring. Default: 12 */
  strokeWidth?: number | undefined
  /** Gap between rings. Default: 6 */
  ringGap?: number | undefined
  /** Inner radius of the innermost ring. Default: 60 */
  baseInnerRadius?: number | undefined
  /** Additional class name for the container */
  className?: string | undefined
  /** Controlled hover state - index of hovered ring */
  hoveredIndex?: number | null | undefined
  /** The owner's message when hover state changes (controlled or not) */
  onHoverChange?: ((index: number | null) => unknown) | undefined
  /** Start angle in radians. Default: -PI/2 (top) */
  startAngle?: number | undefined
  /** End angle in radians. Default: 3*PI/2 (full circle) */
  endAngle?: number | undefined
  /** Motion transition for ring enter animation */
  enterTransition?: Transition | undefined
  /** Scales ring stagger delays (1 = default). */
  enterStaggerScale?: number | undefined
  /**
   * High-frequency geometry updates (e.g. studio NumberField scrub).
   * Uses plain SVG paths instead of Motion `d` morphing.
   */
  geometryScrubbing?: boolean | undefined
  /** Child components (Ring, RingCenter, etc.) */
  children: ReadonlyArray<RingChild | { kind: string; layer: string } | null | undefined | false>
}

type Child = RingChild & { render?: ((h: AnyH, ctx: any, index: number) => unknown) | undefined }

function ringChartBody(h: AnyH, props: RingChartProps, input: RadialBuildInput) {
  const {
    data,
    strokeWidth: strokeWidthProp = 12,
    ringGap: ringGapProp = 6,
    baseInnerRadius: baseInnerRadiusProp = 60,
    startAngle = -Math.PI / 2,
    endAngle = (3 * Math.PI) / 2,
    enterTransition,
    enterStaggerScale = 1,
    geometryScrubbing = false
  } = props
  // Use the smaller dimension to ensure the chart fits
  const size = Math.min(input.width, input.height)
  if (size < 10) return null
  const center = size / 2

  // Scale the dimensions to fit within the available space: the outermost
  // ring needs to fit within the chart with some padding.
  const ringCount = data.length
  const padding = 8 // Padding from edge
  const availableRadius = center - padding

  // The "design" outer radius (what we'd need at 1:1 scale)
  const designOuterRadius =
    baseInnerRadiusProp + (ringCount - 1) * (strokeWidthProp + ringGapProp) + strokeWidthProp

  // Scale factor to fit within available space
  const scale = Math.min(1, availableRadius / designOuterRadius)

  // Apply scaling to all dimensions
  const strokeWidth = strokeWidthProp * scale
  const ringGap = ringGapProp * scale
  const baseInnerRadius = baseInnerRadiusProp * scale

  const totalValue = data.reduce((sum, d) => sum + d.value, 0)

  // Get color for a ring index
  const getColor = (index: number) => {
    const item = data[index]
    if (item?.color) return item.color
    return defaultRingColors[index % defaultRingColors.length] as string
  }

  // Get ring radii for an index
  const getRingRadii = (index: number) => {
    const innerRadius = baseInnerRadius + index * (strokeWidth + ringGap)
    const outerRadius = innerRadius + strokeWidth
    return { innerRadius, outerRadius }
  }

  const arcRange = endAngle - startAngle
  const scrubRingLayers = geometryScrubbing
    ? data.map((ringData, index) => {
        const { innerRadius, outerRadius } = getRingRadii(index)
        const cornerRadius = (outerRadius - innerRadius) / 2
        const progress = ringData.value / ringData.maxValue
        const progressEndAngle = startAngle + arcRange * progress
        return {
          bgPath: arcPathD(innerRadius, outerRadius, startAngle, endAngle, cornerRadius),
          progressPath:
            progressEndAngle <= startAngle + 0.01
              ? ""
              : arcPathD(innerRadius, outerRadius, startAngle, progressEndAngle, cornerRadius),
          color: getColor(index)
        }
      })
    : null

  const ctx: RingCtx = {
    id: h.id("ring", props.key),
    data,
    size,
    center,
    strokeWidth,
    ringGap,
    baseInnerRadius,
    hoveredIndex: input.hoveredIndex,
    enterTransition,
    enterStaggerScale,
    totalValue,
    getColor,
    getRingRadii,
    startAngle,
    endAngle,
    geometryScrubbing,
    msg: input.msg as never
  }

  // Separate SVG children (rings) from HTML children (RingCenter): this avoids
  // Safari's foreignObject positioning bugs (WebKit #23113).
  const children = props.children.filter(Boolean) as Child[]
  const render = (child: Child, index: number) => (child.render ? flat(child.render(h, ctx, index)) : [])
  const defs = children.flatMap((child, i) => (child.layer === "defs" ? render(child, i) : []))
  const centers = children.flatMap((child, i) => (child.layer === "center" ? render(child, i) : []))
  const svgChildren = children.flatMap((child, i) =>
    child.layer === "svg" && !(geometryScrubbing && child.kind === "Ring") ? render(child, i) : []
  )

  // Use CSS Grid stacking to layer SVG and HTML content
  return h.div
    .attr("class", "grid")
    .style({ gridTemplateColumns: "1fr", gridTemplateRows: "1fr", width: `${size}px`, height: `${size}px` })
    .children(
      // SVG layer with rings
      h.svg
        .attrs({ "aria-hidden": "true", height: String(size), width: String(size) })
        .style({
          gridArea: "1 / 1",
          // No `paint` containment: it clips hover glow at the svg box.
          contain: "layout style",
          overflow: "visible"
        })
        .children(
          defs.length > 0 ? h.defs.children(defs) : null,
          visxGroup(h, { left: center, top: center }).children(
            scrubRingLayers
              ? scrubRingLayers.map((layer, index) =>
                  h.g
                    .key(`scrub-${data[index]?.label ?? index}`)
                    .children(
                      h.path.key("bg").attrs({ d: layer.bgPath, fill: ringCssVars.ringBackground }),
                      layer.progressPath ? h.path.key("progress").attrs({ d: layer.progressPath, fill: layer.color }) : null
                    )
                )
              : null,
            svgChildren
          )
        ),
      // HTML layer with center content - stacked on top via grid
      centers.length > 0
        ? h.div
            .attr("class", "pointer-events-none flex items-center justify-center")
            .style({ gridArea: "1 / 1" })
            .children(centers)
        : null
    )
}

/**
 * `RingChart(h, { key, data, size?, children: [Ring({ index: 0 }), RingCenter()] })`.
 * Hover is controlled with `hoveredIndex` (and `onHoverChange` returns the
 * owner's message) or kept by the chart.
 */
export function RingChart(h: AnyH, props: RingChartProps) {
  return radialShell(h, {
    key: props.key,
    spec: {
      fixedSize: props.size,
      className: props.className ?? "",
      hoveredIndex: props.hoveredIndex,
      build: (bh, input) => ringChartBody(bh, props, input)
    },
    onHoverChange: props.onHoverChange
  })
}

export default RingChart

import { pie as d3Pie } from "d3-shape"
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { flat } from "./chart-keys"
import { defaultPieColors, type PieArcData, type PieChild, type PieCtx, type PieData } from "./pie-context"
import { arcPathD } from "./radial-motion"
import { type RadialBuildInput, radialShell } from "./radial-shell"
import { visxGroup } from "./visx-shapes"

/** Default hover offset in pixels */
export const DEFAULT_HOVER_OFFSET = 10

export interface PieChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Data array - each item represents a slice */
  data: PieData[]
  /** Chart size in pixels. If not provided, uses parent container size */
  size?: number | undefined
  /** Inner radius for donut charts. Default: 0 (solid pie) */
  innerRadius?: number | undefined
  /** Padding angle between slices in radians. Default: 0 */
  padAngle?: number | undefined
  /** Corner radius for rounded slice edges. Default: 0 */
  cornerRadius?: number | undefined
  /** Start angle in radians. Default: -PI/2 (top) */
  startAngle?: number | undefined
  /** End angle in radians. Default: 3*PI/2 (full circle from top) */
  endAngle?: number | undefined
  /** Additional class name for the container */
  className?: string | undefined
  /** Controlled hover state - index of hovered slice */
  hoveredIndex?: number | null | undefined
  /** The owner's message when hover state changes (controlled or not) */
  onHoverChange?: ((index: number | null) => unknown) | undefined
  /**
   * Hover offset in pixels for slice hover effects.
   * This also determines the padding around the chart to prevent clipping.
   * Default: 10
   */
  hoverOffset?: number | undefined
  /** Child components (PieSlice, PieCenter, patterns, gradients, etc.) */
  children: ReadonlyArray<PieChild | { kind: string; layer: string } | null | undefined | false>
  /** Motion transition for slice enter animation */
  enterTransition?: Transition | undefined
  /** Scales slice stagger delays (1 = default). */
  enterStaggerScale?: number | undefined
  /**
   * High-frequency geometry updates (e.g. studio NumberField scrub).
   * Uses plain SVG paths instead of Motion `d` / spring hover morphing.
   */
  geometryScrubbing?: boolean | undefined
}

/** Arcs of the pie layout: d3's `pie` in data order. */
export function computePieArcs(data: PieData[], startAngle: number, endAngle: number, padAngle: number): PieArcData[] {
  const pieGenerator = d3Pie<PieData>()
    .value((d) => d.value)
    .startAngle(startAngle)
    .endAngle(endAngle)
    .padAngle(padAngle)
    .sort(null) // Maintain data order
  return pieGenerator(data).map((arc, index) => ({
    data: arc.data,
    index,
    startAngle: arc.startAngle,
    endAngle: arc.endAngle,
    padAngle: arc.padAngle,
    value: arc.value
  }))
}

type Child = PieChild & { render?: ((h: AnyH, ctx: any, index: number) => unknown) | undefined }

function pieChartBody(h: AnyH, props: PieChartProps, input: RadialBuildInput) {
  const {
    data,
    innerRadius = 0,
    padAngle = 0,
    cornerRadius = 0,
    startAngle = -Math.PI / 2,
    endAngle = (3 * Math.PI) / 2,
    hoverOffset = DEFAULT_HOVER_OFFSET,
    enterTransition,
    enterStaggerScale = 1,
    geometryScrubbing = false
  } = props
  // Use the smaller dimension to ensure the chart fits
  const size = Math.min(input.width, input.height)
  if (size < 10) return null
  const center = size / 2

  // Radii with padding based on hover offset to prevent clipping
  const outerRadius = center - hoverOffset
  const totalValue = data.reduce((sum, d) => sum + d.value, 0)
  const getColor = (index: number) => {
    const item = data[index]
    if (item?.color) return item.color
    return defaultPieColors[index % defaultPieColors.length] as string
  }
  // Fill for a slice index (supports patterns/gradients)
  const getFill = (index: number) => {
    const item = data[index]
    if (item?.fill) return item.fill
    return getColor(index)
  }
  const arcs = computePieArcs(data, startAngle, endAngle, padAngle)
  const scrubSlicePaths = geometryScrubbing
    ? arcs.map((arc) => arcPathD(innerRadius, outerRadius, arc.startAngle, arc.endAngle, cornerRadius, arc.padAngle))
    : null

  const ctx: PieCtx = {
    id: h.id("pie", props.key),
    data,
    arcs,
    size,
    center,
    outerRadius,
    innerRadius,
    padAngle,
    cornerRadius,
    hoverOffset,
    hoveredIndex: input.hoveredIndex,
    enterTransition,
    enterStaggerScale,
    replayKey: JSON.stringify([enterTransition ?? null, enterStaggerScale, geometryScrubbing]),
    totalValue,
    getColor,
    getFill,
    geometryScrubbing,
    scrubSlicePaths,
    msg: input.msg as never
  }

  const children = props.children.filter(Boolean) as Child[]
  const render = (child: Child, index: number) => (child.render ? flat(child.render(h, ctx, index)) : [])
  const defs = children.flatMap((child, i) => (child.layer === "defs" ? render(child, i) : []))
  const centers = children.flatMap((child, i) => (child.layer === "center" ? render(child, i) : []))
  const svgChildren = children.flatMap((child, i) =>
    child.layer === "svg" && !(geometryScrubbing && child.kind === "PieSlice") ? render(child, i) : []
  )

  // Use CSS Grid stacking to layer SVG and HTML content
  return h.div
    .attr("class", "grid")
    .style({ gridTemplateColumns: "1fr", gridTemplateRows: "1fr", width: `${size}px`, height: `${size}px` })
    .children(
      // SVG layer with pie slices
      h.svg
        .attrs({ "aria-hidden": "true", height: String(size), width: String(size) })
        .style({
          gridArea: "1 / 1",
          // No `paint` containment: it clips hover glow at the svg box.
          contain: "layout style",
          overflow: "visible"
        })
        .children(
          // Defs for patterns and gradients
          defs.length > 0 ? h.defs.children(defs) : null,
          visxGroup(h, { left: center, top: center }).children(
            scrubSlicePaths
              ? scrubSlicePaths.map((d, index) =>
                  d
                    ? h.path
                        .key(`scrub-${data[index]?.label ?? index}`)
                        .attrs({ d, fill: getFill(index), "pointer-events": "none" })
                    : null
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
 * `PieChart(h, { key, data, size?, innerRadius?, children: [PieSlice({ index: 0 }), PieCenter()] })`.
 * Hover is controlled with `hoveredIndex` (and `onHoverChange` returns the
 * owner's message) or kept by the chart.
 */
export function PieChart(h: AnyH, props: PieChartProps) {
  return radialShell(h, {
    key: props.key,
    spec: {
      fixedSize: props.size,
      className: props.className ?? "",
      hoveredIndex: props.hoveredIndex,
      build: (bh, input) => pieChartBody(bh, props, input)
    },
    onHoverChange: props.onHoverChange
  })
}

export default PieChart

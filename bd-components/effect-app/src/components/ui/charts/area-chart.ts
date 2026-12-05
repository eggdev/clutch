import type { AreaProps } from "./area"
import { AreaValueLabels } from "./area-value-labels"
import type { AnyH } from "./chart-context"
import { type LineChartProps, timeSeriesChart } from "./line-chart"

export type AreaChartProps = Omit<LineChartProps, "yScaleDomainMax">

/** The Areas among the children, as `extractAreaConfigs` collects them. */
function areaConfigs(children: AreaChartProps["children"]): AreaProps[] {
  return children.flatMap((child) => {
    if (!child || child.kind !== "Area") return []
    const props = child.props as AreaProps
    return [
      {
        ...props,
        stroke: props.stroke || props.fill || "var(--chart-line-primary, var(--chart-1))",
        strokeWidth: props.strokeWidth || 2
      }
    ]
  })
}

/** `AreaChart(h, { key, data, children: [Grid(), Area({ dataKey }), XAxis(), ChartTooltip()] })`. */
export function AreaChart(h: AnyH, props: AreaChartProps) {
  // Resolve labels together, above all fills and outside their edge masks.
  const children = [...props.children, AreaValueLabels(areaConfigs(props.children))]
  return timeSeriesChart(h, { ...props, children }, "chart-area-grow-clip")
}

export default AreaChart

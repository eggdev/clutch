import { BarChart } from "./bar-chart"
import type { AnyH, Margin } from "./chart-context"

const EMPTY_DATA: Record<string, unknown>[] = []

export interface BarChartLoadingProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Chart margins. */
  margin?: Partial<Margin>
  /** Aspect ratio as "width / height". Default: "2 / 1" */
  aspectRatio?: string
  /** Additional class name for the container. */
  className?: string
  /** Fill color for the loading skeleton. Defaults to the chart foreground. */
  loadingFill?: string
}

/**
 * Turnkey loading skeleton for bar charts, a thin shortcut for
 * `BarChart(h, { status: "loading", data: [] })`: shimmer-swept placeholder
 * bars while data is fetching; swap in a real `BarChart` once it resolves.
 */
export function BarChartLoading(h: AnyH, props: BarChartLoadingProps) {
  const { key, margin, aspectRatio = "2 / 1", className = "", loadingFill } = props
  return BarChart(h, {
    key,
    aspectRatio,
    className,
    data: EMPTY_DATA,
    ...(loadingFill === undefined ? {} : { loadingFill }),
    ...(margin === undefined ? {} : { margin }),
    status: "loading",
    xDataKey: "label",
    children: []
  } as never)
}

export default BarChartLoading

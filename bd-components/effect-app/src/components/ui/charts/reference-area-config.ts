import type { ReferenceAreaConfig as ChartReferenceAreaConfig } from "./chart-context"
import { normalizeYAxisId } from "./y-axis-scales"

/** What a `<ReferenceArea>` tells the chart: the y-axis tick labels inside it take `axisLabelColor`. */
export interface ReferenceAreaConfig extends ChartReferenceAreaConfig {
  yAxisId: string
}

export interface ReferenceAreaConfigProps {
  yAxisId?: string | number | undefined
  y1?: number | undefined
  y2?: number | undefined
  axisLabelColor?: string | undefined
}

/**
 * The config a reference area contributes to `ctx.referenceAreas`. The React
 * `extractReferenceAreaConfigs` walks the element tree for it; a descriptor
 * (`ReferenceArea(props)`) carries it in its `referenceArea` field.
 */
export function referenceAreaConfigFromProps(props: ReferenceAreaConfigProps): ReferenceAreaConfig {
  return {
    yAxisId: normalizeYAxisId(props.yAxisId),
    y1: props.y1,
    y2: props.y2,
    axisLabelColor: props.axisLabelColor
  }
}

import type { BandConfig } from "./chart-context"
import { normalizeYAxisId } from "./y-axis-scales"

export type { BandConfig } from "./chart-context"

/** Default `<Band>` colour (kept in sync with `Band`'s `fill` default). */
const DEFAULT_BAND_FILL = "var(--chart-line-primary, var(--chart-1))"

export interface BandConfigProps {
  upperKey?: unknown
  lowerKey?: unknown
  yAxisId?: string | number | undefined
  fill?: unknown
  label?: unknown
  showInTooltip?: unknown
}

/** Default tooltip label: the key for a single-key band, else `lower – upper`. */
export function defaultBandLabel(upperKey: string, lowerKey: string): string {
  return upperKey === lowerKey ? upperKey : `${lowerKey} – ${upperKey}`
}

const nonEmptyString = (value: unknown): value is string => typeof value === "string" && value.length > 0

/**
 * The y-domain and tooltip inputs of a band (`extractBandConfigs` in React
 * reads them off the element tree; `Band(props)` carries them in its `band`
 * descriptor field). `null` when either key is missing.
 */
export function bandConfigFromProps(props: BandConfigProps | undefined): BandConfig | null {
  if (!(nonEmptyString(props?.upperKey) && nonEmptyString(props.lowerKey))) return null
  return {
    yAxisId: normalizeYAxisId(props.yAxisId),
    upperKey: props.upperKey,
    lowerKey: props.lowerKey,
    color: nonEmptyString(props.fill) ? props.fill : DEFAULT_BAND_FILL,
    label: nonEmptyString(props.label) ? props.label : defaultBandLabel(props.upperKey, props.lowerKey),
    showInTooltip: props.showInTooltip !== false
  }
}

/** Band edge keys grouped by y-axis id (deduplicated, insertion order). */
export function bandKeysByAxis(
  configs: Pick<BandConfig, "yAxisId" | "upperKey" | "lowerKey">[]
): Record<string, string[]> {
  const byAxis: Record<string, string[]> = {}
  for (const config of configs) {
    const keys = byAxis[config.yAxisId] ?? []
    for (const key of [config.upperKey, config.lowerKey]) {
      if (!keys.includes(key)) keys.push(key)
    }
    byAxis[config.yAxisId] = keys
  }
  return byAxis
}

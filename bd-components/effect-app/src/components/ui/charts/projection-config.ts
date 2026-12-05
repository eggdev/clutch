import type { ProjectionPoint } from "./projection-utils"
import { projectionDateExtents, projectionValueExtents } from "./projection-utils"
import { normalizeYAxisId } from "./y-axis-scales"

export interface ProjectionLineConfig {
  yAxisId: string
  data: ProjectionPoint[]
}

interface ProjectionLineConfigProps {
  data?: ProjectionPoint[] | undefined
  yAxisId?: string | number | undefined
}

/** Dates as `Date`s. */
export function normalizeProjectionData(data: ProjectionPoint[] | undefined): ProjectionPoint[] {
  if (!data?.length) return []
  return data.map((point) => ({
    date: point.date instanceof Date ? point.date : new Date(point.date),
    value: point.value
  }))
}

/**
 * The domain-extension config of a `ProjectionLine` (`extractProjectionLineConfigs`
 * in React reads it off the element tree; the descriptor carries it in its
 * `projection` field). `null` when the path has fewer than two points.
 */
export function projectionLineConfigFromProps(props: ProjectionLineConfigProps): ProjectionLineConfig | null {
  const data = normalizeProjectionData(props.data)
  return data.length >= 2 ? { yAxisId: normalizeYAxisId(props.yAxisId), data } : null
}

export function mergeProjectionYDomain(
  domain: [number, number],
  configs: ProjectionLineConfig[],
  yAxisId: string
): [number, number] {
  const paths = configs.filter((config) => config.yAxisId === yAxisId).map((config) => config.data)
  const extents = projectionValueExtents(paths)
  if (!extents) return domain

  const [min, max] = domain
  const nextMin = Math.min(min, extents.minValue)
  const nextMax = Math.max(max, extents.maxValue)

  if (nextMin >= 0 && min >= 0) return [0, nextMax <= 0 ? 100 : nextMax * 1.1]

  const padding = (nextMax - nextMin) * 0.05 || 1
  return [nextMin - padding, nextMax + padding]
}

export function mergeProjectionXDomainMax(maxTime: number, configs: ProjectionLineConfig[]): number {
  const extents = projectionDateExtents(configs.map((config) => config.data))
  return extents ? Math.max(maxTime, extents.maxTime) : maxTime
}

/**
 * The slice of `@visx/scale` the charts use, on d3-scale directly: visx
 * applies `domain`, `nice`, then `range` (and `reverse`) to a d3 scale, so
 * the same config gives the same scale.
 */
import { scaleBand as d3ScaleBand, scaleLinear as d3ScaleLinear, scaleTime as d3ScaleTime } from "d3-scale"

export interface ContinuousScaleConfig<Domain> {
  readonly domain?: ReadonlyArray<Domain>
  readonly range?: ReadonlyArray<number>
  readonly nice?: boolean | number
  readonly clamp?: boolean
  readonly round?: boolean
  readonly reverse?: boolean
  readonly zero?: boolean
}

export type ScaleLinear<Output = number> = ReturnType<typeof d3ScaleLinear<Output>>
export type ScaleTime<Output = number> = ReturnType<typeof d3ScaleTime<Output>>
export type ScaleBand<Domain extends { toString(): string } = string> = ReturnType<typeof d3ScaleBand<Domain>>

export function scaleLinear<Output = number>(config: ContinuousScaleConfig<number>): ScaleLinear<Output> {
  const scale = d3ScaleLinear<Output>()
  if (config.domain) {
    scale.domain([...config.domain])
    if (config.zero) {
      const [a = 0, b = 0] = scale.domain()
      scale.domain([Math.min(0, a, b), Math.max(0, a, b)])
    }
  }
  if (config.nice === true) scale.nice()
  else if (typeof config.nice === "number") scale.nice(config.nice)
  if (config.round) (scale as any).interpolate((a: number, b: number) => (t: number) => Math.round(a + (b - a) * t))
  if (config.range) {
    const range = [...config.range]
    scale.range((config.reverse ? range.reverse() : range) as Array<Output>)
  }
  if (config.clamp) scale.clamp(true)
  return scale
}

export function scaleTime<Output = number>(config: ContinuousScaleConfig<Date | number>): ScaleTime<Output> {
  const scale = d3ScaleTime<Output>()
  if (config.domain) scale.domain([...config.domain] as Array<Date>)
  if (config.nice === true) scale.nice()
  else if (typeof config.nice === "number") scale.nice(config.nice)
  if (config.range) {
    const range = [...config.range]
    scale.range((config.reverse ? range.reverse() : range) as Array<Output>)
  }
  if (config.clamp) scale.clamp(true)
  return scale
}

export function scaleBand<Domain extends { toString(): string } = string>(config: {
  readonly domain?: ReadonlyArray<Domain>
  readonly range?: ReadonlyArray<number>
  readonly padding?: number
  readonly paddingInner?: number
  readonly paddingOuter?: number
  readonly align?: number
  readonly round?: boolean
}): ScaleBand<Domain> {
  const scale = d3ScaleBand<Domain>()
  if (config.domain) scale.domain([...config.domain])
  if (config.range) scale.range([config.range[0] ?? 0, config.range[1] ?? 0])
  if (config.round) scale.round(true)
  if (config.align != null) scale.align(config.align)
  if (config.padding != null) scale.padding(config.padding)
  if (config.paddingInner != null) scale.paddingInner(config.paddingInner)
  if (config.paddingOuter != null) scale.paddingOuter(config.paddingOuter)
  return scale
}

/** `getTicks` from visx: the scale's own ticks. */
export const getTicks = (scale: { ticks?: (count?: number) => ReadonlyArray<any> }, count?: number): Array<any> =>
  scale.ticks ? [...scale.ticks(count)] : []

/**
 * The `@visx/pattern` wrappers the chart docs use as chart children
 * (`PatternLines`, `PatternCircles`, `PatternWaves`, `PatternHexagons`).
 *
 * Each takes `(h, props)` and returns the `<defs><pattern>` element. To put one
 * in a chart's children use `ChartDefs((h) => PatternLines(h, props))` (see
 * `chart-defs.ts`), or the `*Def` helpers below.
 */
import type { AnyH, ChartChild } from "./chart-context"
import { ChartDefs } from "./chart-defs"
import {
  PatternCircles as VisxPatternCircles,
  type PatternCirclesProps,
  PatternHexagons as VisxPatternHexagons,
  type PatternHexagonsProps,
  PatternLines as VisxPatternLines,
  type PatternLinesProps,
  PatternWaves as VisxPatternWaves,
  type PatternWavesProps
} from "./patterns/index"

export const PatternLines = (h: AnyH, props: PatternLinesProps) => VisxPatternLines(h, props)
export const PatternCircles = (h: AnyH, props: PatternCirclesProps) => VisxPatternCircles(h, props)
export const PatternWaves = (h: AnyH, props: PatternWavesProps) => VisxPatternWaves(h, props)
export const PatternHexagons = (h: AnyH, props: PatternHexagonsProps) => VisxPatternHexagons(h, props)

/** `PatternLines` as a chart child (defs layer). */
export const PatternLinesDef = (props: PatternLinesProps): ChartChild => ChartDefs((h) => PatternLines(h, props), "PatternLines")
export const PatternCirclesDef = (props: PatternCirclesProps): ChartChild =>
  ChartDefs((h) => PatternCircles(h, props), "PatternCircles")
export const PatternWavesDef = (props: PatternWavesProps): ChartChild => ChartDefs((h) => PatternWaves(h, props), "PatternWaves")
export const PatternHexagonsDef = (props: PatternHexagonsProps): ChartChild =>
  ChartDefs((h) => PatternHexagons(h, props), "PatternHexagons")

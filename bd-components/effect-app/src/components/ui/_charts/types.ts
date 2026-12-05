/**
 * Spec types of the chart engine. A chart is plain data: a `ChartElement`
 * tree that mirrors the recharts JSX (`<AreaChart><XAxis/><Area/></AreaChart>`).
 */

export type DataKey = string | number | ((row: any) => any)

export interface Margin {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export interface ChartElement<K extends string = string, P = any> {
  readonly $: K
  readonly props: P
  readonly children: ReadonlyArray<ChartElement>
}

export type Child = ChartElement | false | null | undefined

export interface ChartProps {
  data?: ReadonlyArray<any> | undefined
  layout?: "horizontal" | "vertical" | undefined
  stackOffset?: "none" | "expand" | "sign" | "positive" | "silhouette" | "wiggle" | undefined
  margin?: Margin | undefined
  barCategoryGap?: number | string | undefined
  barGap?: number | string | undefined
  barSize?: number | string | undefined
  maxBarSize?: number | undefined
  reverseStackOrder?: boolean | undefined
  baseValue?: number | "dataMin" | "dataMax" | undefined
  accessibilityLayer?: boolean | undefined
  className?: string | undefined
  /** The `<title>` and `<desc>` of the chart's `<svg>`. */
  title?: string | undefined
  desc?: string | undefined
  /** Polar charts: the center, the angles and the radii (a number of pixels or a percentage string). */
  cx?: number | string | undefined
  cy?: number | string | undefined
  startAngle?: number | undefined
  endAngle?: number | undefined
  innerRadius?: number | string | undefined
  outerRadius?: number | string | undefined
}

export type Orientation = "top" | "bottom" | "left" | "right"

export interface AxisProps {
  dataKey?: DataKey | undefined
  type?: "category" | "number" | undefined
  hide?: boolean | undefined
  orientation?: Orientation | undefined
  width?: number | undefined
  height?: number | undefined
  mirror?: boolean | undefined
  reversed?: boolean | undefined
  scale?: string | ((...args: any[]) => any) | undefined
  domain?: ReadonlyArray<any> | ((...args: any[]) => any) | undefined
  allowDataOverflow?: boolean | undefined
  allowDecimals?: boolean | undefined
  allowDuplicatedCategory?: boolean | undefined
  tickCount?: number | undefined
  ticks?: ReadonlyArray<any> | undefined
  padding?: any
  tick?: boolean | ((props: any) => any) | undefined
  tickLine?: boolean | Record<string, any> | undefined
  axisLine?: boolean | Record<string, any> | undefined
  tickSize?: number | undefined
  tickMargin?: number | undefined
  minTickGap?: number | undefined
  interval?: number | "preserveStart" | "preserveEnd" | "preserveStartEnd" | "equidistantPreserveStart" | undefined
  tickFormatter?: ((value: any, index: number) => any) | undefined
  unit?: string | undefined
  angle?: number | undefined
  stroke?: string | undefined
  xAxisId?: string | number | undefined
  yAxisId?: string | number | undefined
  includeHidden?: boolean | undefined
  className?: string | undefined
  /** A string, `true`, a `Label(...)` element, a function, or label props: `{ value, position, angle, offset, ... }`. */
  label?: any
}

export interface GridProps {
  horizontal?: boolean | undefined
  vertical?: boolean | undefined
  stroke?: string | undefined
  fill?: string | undefined
  fillOpacity?: number | undefined
  horizontalFill?: ReadonlyArray<string> | undefined
  verticalFill?: ReadonlyArray<string> | undefined
  strokeDasharray?: string | undefined
  syncWithTicks?: boolean | undefined
  horizontalPoints?: ReadonlyArray<number> | undefined
  verticalPoints?: ReadonlyArray<number> | undefined
  x?: number | undefined
  y?: number | undefined
  width?: number | undefined
  height?: number | undefined
  [k: string]: any
}

export type CurveType =
  | "basis" | "basisClosed" | "basisOpen" | "bumpX" | "bumpY" | "bump" | "linear" | "linearClosed"
  | "natural" | "monotoneX" | "monotoneY" | "monotone" | "step" | "stepBefore" | "stepAfter"

export interface AreaProps {
  dataKey: DataKey
  type?: CurveType | ((ctx: any) => any) | undefined
  stackId?: string | number | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  fill?: string | undefined
  fillOpacity?: number | string | undefined
  name?: string | number | undefined
  unit?: string | undefined
  hide?: boolean | undefined
  dot?: boolean | Record<string, any> | undefined
  activeDot?: boolean | Record<string, any> | undefined
  connectNulls?: boolean | undefined
  baseValue?: number | "dataMin" | "dataMax" | undefined
  isAnimationActive?: boolean | undefined
  animationBegin?: number | undefined
  animationDuration?: number | undefined
  animationEasing?: string | undefined
  legendType?: string | undefined
  xAxisId?: string | number | undefined
  yAxisId?: string | number | undefined
  tooltipType?: string | undefined
  label?: any
  [k: string]: any
}

export interface LineProps {
  dataKey: DataKey
  type?: CurveType | ((ctx: any) => any) | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  strokeDasharray?: string | number | undefined
  fill?: string | undefined
  name?: string | number | undefined
  unit?: string | undefined
  hide?: boolean | undefined
  dot?: boolean | Record<string, any> | ((props: any) => any) | undefined
  activeDot?: boolean | Record<string, any> | ((props: any) => any) | undefined
  connectNulls?: boolean | undefined
  isAnimationActive?: boolean | undefined
  animateNewValues?: boolean | undefined
  animationBegin?: number | undefined
  animationDuration?: number | undefined
  animationEasing?: string | undefined
  legendType?: string | undefined
  xAxisId?: string | number | undefined
  yAxisId?: string | number | undefined
  tooltipType?: string | undefined
  label?: any
  [k: string]: any
}

export interface BarProps {
  dataKey: DataKey
  stackId?: string | number | undefined
  fill?: string | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  radius?: number | ReadonlyArray<number> | undefined
  name?: string | number | undefined
  unit?: string | undefined
  hide?: boolean | undefined
  barSize?: number | string | undefined
  maxBarSize?: number | undefined
  minPointSize?: number | ((value: any, index: number) => number) | undefined
  background?: boolean | Record<string, any> | undefined
  shape?: ((props: any) => any) | undefined
  activeBar?: boolean | ((props: any) => any) | Record<string, any> | undefined
  activeIndex?: number | undefined
  isAnimationActive?: boolean | undefined
  animationBegin?: number | undefined
  animationDuration?: number | undefined
  animationEasing?: string | undefined
  legendType?: string | undefined
  xAxisId?: string | number | undefined
  yAxisId?: string | number | undefined
  label?: any
  [k: string]: any
}

export interface LabelListProps {
  dataKey?: DataKey | undefined
  position?: string | { x: number | string; y: number | string } | undefined
  offset?: number | undefined
  className?: string | undefined
  valueAccessor?: ((entry: any, index: number) => any) | undefined
  content?: ((props: any) => any) | undefined
  formatter?: ((value: any) => any) | undefined
  [k: string]: any
}

export interface TooltipProps {
  /** `false` hides the cursor; an object merges its SVG props into it. */
  cursor?: boolean | Record<string, any> | undefined
  content?: ((ctx: TooltipContentContext) => any) | undefined
  active?: boolean | undefined
  offset?: number | undefined
  animationDuration?: number | undefined
  animationEasing?: string | undefined
  isAnimationActive?: boolean | undefined
  filterNull?: boolean | undefined
  position?: { x?: number; y?: number } | undefined
  allowEscapeViewBox?: { x?: boolean; y?: boolean } | undefined
  reverseDirection?: { x?: boolean; y?: boolean } | undefined
  useTranslate3d?: boolean | undefined
  wrapperStyle?: Record<string, any> | undefined
  defaultIndex?: number | undefined
  includeHidden?: boolean | undefined
  /** Default content: the name and value separator (` : `), inline styles, class names and formatters. */
  separator?: string | undefined
  contentStyle?: Record<string, any> | undefined
  itemStyle?: Record<string, any> | undefined
  labelStyle?: Record<string, any> | undefined
  wrapperClassName?: string | undefined
  labelClassName?: string | undefined
  formatter?: ((value: any, name: any, item: any, index: number, payload: ReadonlyArray<any>) => any) | undefined
  labelFormatter?: ((label: any, payload: ReadonlyArray<any>) => any) | undefined
  itemSorter?: string | ((item: any) => any) | undefined
  payloadUniqBy?: boolean | ((item: any) => any) | undefined
  [k: string]: any
}

export interface TooltipPayloadItem {
  dataKey: any
  unit: any
  formatter: any
  name: any
  color: any
  value: any
  type: any
  payload: any
  chartType: any
  hide: any
  [k: string]: any
}

export interface TooltipContentContext {
  /** Effect UI builders of the chart's `h`. */
  readonly h: any
  readonly active: boolean
  readonly payload: ReadonlyArray<TooltipPayloadItem>
  readonly label: any
  readonly coordinate: { x: number; y: number }
  readonly config: any
  readonly props: TooltipProps
}

export interface LegendProps {
  content?: ((ctx: LegendContentContext) => any) | undefined
  iconSize?: number | undefined
  iconType?: string | undefined
  layout?: "horizontal" | "vertical" | undefined
  align?: "left" | "center" | "right" | undefined
  verticalAlign?: "top" | "middle" | "bottom" | undefined
  wrapperStyle?: Record<string, any> | undefined
  payload?: ReadonlyArray<any> | undefined
  width?: number | undefined
  height?: number | undefined
  /** Default content: the text formatter, the color of an inactive entry (`#ccc`) and the uniqueness rule. */
  formatter?: ((value: any, entry: any, index: number) => any) | undefined
  inactiveColor?: string | undefined
  payloadUniqBy?: boolean | ((item: any) => any) | undefined
  /** Default content: item events. Each takes the legend entry and its index and returns a message of the chart's owner. */
  onClick?: ((entry: LegendPayloadItem, index: number) => any) | undefined
  onMouseEnter?: ((entry: LegendPayloadItem, index: number) => any) | undefined
  onMouseLeave?: ((entry: LegendPayloadItem, index: number) => any) | undefined
  [k: string]: any
}

export interface LegendPayloadItem {
  inactive?: boolean
  dataKey: any
  type: string
  color: any
  value: any
  payload: any
  /** The icon of an entry of a custom `payload`: a function of the entry returning a spec element or a builder, or a spec element. */
  legendIcon?: ((entry: any) => any) | ChartElement | undefined
}

export interface LegendContentContext {
  readonly h: any
  readonly payload: ReadonlyArray<LegendPayloadItem>
  readonly verticalAlign: "top" | "middle" | "bottom"
  readonly config: any
  readonly props: LegendProps
}

export interface PieProps {
  data?: ReadonlyArray<any> | undefined
  dataKey?: DataKey | undefined
  nameKey?: DataKey | undefined
  cx?: number | string | undefined
  cy?: number | string | undefined
  startAngle?: number | undefined
  endAngle?: number | undefined
  innerRadius?: number | string | undefined
  outerRadius?: number | string | undefined
  paddingAngle?: number | undefined
  minAngle?: number | undefined
  cornerRadius?: number | string | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  fill?: string | undefined
  /** `true` for the default text, an object of text props, or a function of the label props (returns text or a builder). */
  label?: boolean | Record<string, any> | ((props: any) => any) | undefined
  labelLine?: boolean | Record<string, any> | ((props: any) => any) | undefined
  /** The index (or indexes) of the active sector. */
  activeIndex?: number | ReadonlyArray<number> | undefined
  /** Draws the active sector: a function of the sector's props that returns `Sector(props)` or a builder. */
  activeShape?: ((props: any) => any) | Record<string, any> | undefined
  inactiveShape?: ((props: any) => any) | Record<string, any> | undefined
  blendStroke?: boolean | undefined
  hide?: boolean | undefined
  name?: string | undefined
  isAnimationActive?: boolean | undefined
  animationBegin?: number | undefined
  animationDuration?: number | undefined
  animationEasing?: string | undefined
  legendType?: string | undefined
  tooltipType?: string | undefined
  rootTabIndex?: number | undefined
  [k: string]: any
}

export interface RadarProps {
  dataKey: DataKey
  name?: string | number | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  fill?: string | undefined
  fillOpacity?: number | string | undefined
  hide?: boolean | undefined
  dot?: boolean | Record<string, any> | ((props: any) => any) | undefined
  activeDot?: boolean | Record<string, any> | ((props: any) => any) | undefined
  shape?: ((props: any) => any) | undefined
  label?: any
  isAnimationActive?: boolean | undefined
  animationBegin?: number | undefined
  animationDuration?: number | undefined
  animationEasing?: string | undefined
  legendType?: string | undefined
  angleAxisId?: string | number | undefined
  radiusAxisId?: string | number | undefined
  [k: string]: any
}

export interface RadialBarProps {
  dataKey: DataKey
  stackId?: string | number | undefined
  fill?: string | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  cornerRadius?: number | string | undefined
  background?: boolean | Record<string, any> | undefined
  minPointSize?: number | undefined
  shape?: ((props: any) => any) | undefined
  activeShape?: ((props: any) => any) | undefined
  activeIndex?: number | undefined
  label?: any
  hide?: boolean | undefined
  isAnimationActive?: boolean | undefined
  animationBegin?: number | undefined
  animationDuration?: number | undefined
  animationEasing?: string | undefined
  legendType?: string | undefined
  angleAxisId?: string | number | undefined
  radiusAxisId?: string | number | undefined
  [k: string]: any
}

export interface PolarGridProps {
  gridType?: "polygon" | "circle" | undefined
  radialLines?: boolean | undefined
  polarAngles?: ReadonlyArray<number> | undefined
  polarRadius?: ReadonlyArray<number> | undefined
  stroke?: string | undefined
  className?: string | undefined
  [k: string]: any
}

export interface PolarAngleAxisProps {
  dataKey?: DataKey | undefined
  type?: "category" | "number" | undefined
  angleAxisId?: string | number | undefined
  tick?: boolean | Record<string, any> | ((props: any) => any) | undefined
  tickLine?: boolean | Record<string, any> | undefined
  axisLine?: boolean | Record<string, any> | undefined
  axisLineType?: "polygon" | "circle" | undefined
  tickSize?: number | undefined
  tickFormatter?: ((value: any, index: number) => any) | undefined
  orientation?: "inner" | "outer" | undefined
  domain?: ReadonlyArray<any> | undefined
  allowDuplicatedCategory?: boolean | undefined
  reversed?: boolean | undefined
  hide?: boolean | undefined
  [k: string]: any
}

export interface PolarRadiusAxisProps {
  dataKey?: DataKey | undefined
  type?: "category" | "number" | undefined
  radiusAxisId?: string | number | undefined
  angle?: number | undefined
  orientation?: "left" | "right" | "middle" | undefined
  tick?: boolean | Record<string, any> | ((props: any) => any) | undefined
  axisLine?: boolean | Record<string, any> | undefined
  tickCount?: number | undefined
  tickFormatter?: ((value: any, index: number) => any) | undefined
  domain?: ReadonlyArray<any> | ((...args: any[]) => any) | undefined
  allowDataOverflow?: boolean | undefined
  reversed?: boolean | undefined
  hide?: boolean | undefined
  [k: string]: any
}

export interface LabelProps {
  value?: string | number | undefined
  /** A function of the label props (`viewBox`, `value`, ...) that returns text or a builder. */
  content?: ((props: any) => any) | undefined
  position?: string | { x: number | string; y: number | string } | undefined
  offset?: number | undefined
  className?: string | undefined
  formatter?: ((value: any) => any) | undefined
  [k: string]: any
}

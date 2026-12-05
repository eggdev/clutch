/**
 * Chart engine: a recharts-compatible SVG chart for Effect UI.
 *
 * It reproduces recharts 2.15's cartesian charts (same layout, ticks, scales,
 * SVG structure, class names, entry animation and tooltip rules) on d3-scale
 * and d3-shape, so the shadcn chart CSS and its pixels carry over.
 *
 * ## Spec
 *
 * A chart is plain data that mirrors the recharts JSX. Factories build the
 * elements; falsy children are dropped (`cond && Area(...)`).
 *
 * ```ts
 * const chart = AreaChart({ accessibilityLayer: true, data, margin: { left: 12, right: 12 } }, [
 *   CartesianGrid({ vertical: false }),
 *   XAxis({ dataKey: "month", tickLine: false, axisLine: false, tickMargin: 8, tickFormatter: (v) => v.slice(0, 3) }),
 *   ChartTooltip({ cursor: false, content: ChartTooltipContent() }),
 *   Area({ dataKey: "desktop", type: "natural", fill: "var(--chart-1)", fillOpacity: 0.4, stroke: "var(--chart-1)" })
 * ])
 * ChartContainer(h, { key: "area", config, className: "aspect-video w-full", chart })
 * ```
 *
 * - Charts: `AreaChart(props, children)`, `BarChart(props, children)`.
 *   Props: `data`, `layout` ("horizontal" | "vertical"), `stackOffset`
 *   ("none" | "expand" | "sign" | "positive" | "silhouette" | "wiggle"), `margin`
 *   (replaces the default 5-pixel margin as a whole), `barCategoryGap`,
 *   `barGap`, `barSize`, `maxBarSize`, `reverseStackOrder`, `baseValue`,
 *   `accessibilityLayer`, `className`.
 * - Axes: `XAxis(props)`, `YAxis(props)`: `dataKey`, `type`, `hide`,
 *   `orientation`, `width`, `height`, `mirror`, `reversed`, `scale`, `domain`,
 *   `allowDataOverflow`, `allowDecimals`, `allowDuplicatedCategory`,
 *   `tickCount`, `ticks`, `padding`, `tick` (boolean, props object, or a
 *   function returning a spec element or builder), `tickLine`, `axisLine`,
 *   `tickSize`, `tickMargin`, `minTickGap`, `interval`, `tickFormatter`,
 *   `unit`, `angle`, `xAxisId`/`yAxisId`.
 * - `CartesianGrid(props)`: `horizontal`, `vertical`, `stroke`, `fill`,
 *   `fillOpacity`, `horizontalFill`, `verticalFill`, `strokeDasharray`,
 *   `horizontalPoints`, `verticalPoints`, `syncWithTicks`.
 * - `Area(props, children?)`: `dataKey`, `type` (curve name), `stackId`,
 *   `stroke`, `strokeWidth`, `fill`, `fillOpacity`, `name`, `hide`, `dot`,
 *   `activeDot`, `connectNulls`, `baseValue`, `label`, animation props
 *   (`isAnimationActive`, `animationBegin`, `animationDuration` (1500),
 *   `animationEasing`), `legendType`, `xAxisId`, `yAxisId`.
 * - `Bar(props, children?)`: `dataKey`, `stackId`, `fill`, `stroke`,
 *   `strokeWidth`, `radius`, `name`, `hide`, `barSize`, `maxBarSize`,
 *   `minPointSize`, `background`, `shape` (function of the bar's props that
 *   returns `Rectangle(props)` or a builder), `activeBar`, `activeIndex`,
 *   `label`, animation props (`animationDuration` is 400), `legendType`.
 *   Children: `Cell(props)` (per-datum SVG props, index order) and
 *   `LabelList(props)`.
 * - `LabelList(props)`: `dataKey`, `position`, `offset`, `className`,
 *   `valueAccessor`, `content`, `formatter`, plus SVG props (`fontSize`,
 *   `fill`, ...).
 * - `ChartTooltip` / `Tooltip(props)`: `cursor` (false hides it, an object
 *   merges SVG props), `content` (function of `{ h, active, payload, label,
 *   coordinate, config, props }` that returns a builder), `offset` (10),
 *   `animationDuration` (400), `isAnimationActive`, `filterNull`, `position`,
 *   `allowEscapeViewBox`, `reverseDirection`, `useTranslate3d`,
 *   `wrapperStyle`, `defaultIndex`, `includeHidden`, `active`.
 * - `ChartLegend` / `Legend(props)`: `content` (function of `{ h, payload,
 *   verticalAlign, config, props }`), `align`, `verticalAlign`, `layout`,
 *   `iconType`, `wrapperStyle`, `payload`, `width`, `height`.
 * - `Svg((h) => builder)`: raw SVG in place (`<defs><linearGradient/></defs>`).
 * - Shape elements for callbacks: `Rectangle(props)`, `Curve(props)`,
 *   `Dot(props)`, `Text(props, text)`, `Layer(props, children)`.
 *
 * ## Mounting
 *
 * `ChartCanvas(h, { key, chart, config? })` renders the stateful chart
 * (ResponsiveContainer + chart). `ChartContainer` in `../chart.ts` wraps it
 * in the shadcn container div with the `--color-<key>` variables.
 *
 * ## What it reproduces
 *
 * - Responsive container: measures with `getBoundingClientRect` and a
 *   `ResizeObserver` (rounded), renders nothing until measured.
 * - Layout: margins, axis sizes, legend box (measured after the first
 *   render, as recharts does), nice ticks (`recharts-scale`), band and point
 *   scales, stacking (d3-shape `stack`, including `expand`), bar sizes and
 *   gaps, active shapes, minimum point sizes.
 * - Entry animation: react-smooth's wait of two frames, cubic-bezier easing,
 *   area clip-rect reveal (1500 ms), bar growth (400 ms), morph between data
 *   sets that bump recharts' `updateId`. Labels and dots appear when the
 *   animation ends. A chart whose data content, size, layout, stack offset or
 *   margin did not change does not animate again.
 * - Tooltip: wrapper positioning rules, cursor, active dots, the 400 ms glide,
 *   Escape to dismiss, keyboard (arrow keys with `accessibilityLayer`),
 *   `defaultIndex`.
 *
 * - Polar charts (`polar.ts`, `polar-render.ts`): PieChart, RadarChart and
 *   RadialBarChart with PolarGrid, PolarAngleAxis and PolarRadiusAxis; pie
 *   sectors (active and inactive shape, labels, label lines, padding, corner
 *   radius), radar dots and polygons, radial bars; polar `Label` and
 *   `LabelList`; item tooltips for pies, axis tooltips for the others.
 *
 * - Legend events: `ChartLegend({ onClick, onMouseEnter, onMouseLeave })` take
 *   `(entry, index)` and return a message of the component that owns the
 *   chart; `legendIcon` on a custom `payload` entry is a function of the entry
 *   (or a spec element) that returns the icon, as the element recharts clones.
 * - Default content: `Tooltip` without `content` renders recharts'
 *   `DefaultTooltipContent` and `Legend` without `content` renders
 *   `DefaultLegendContent` (`default-content.ts`), with the same markup and
 *   inline styles; `separator`, `contentStyle`, `itemStyle`, `labelStyle`,
 *   `wrapperClassName`, `labelClassName`, `formatter`, `labelFormatter`,
 *   `itemSorter`, `payloadUniqBy`, `inactiveColor`.
 * - Axis `label` (a string, `true`, label props, a function, or `Label(...)`
 *   children of `XAxis` / `YAxis`) and the chart's `title` and `desc`.
 *
 * Not ported: Brush, ReferenceLine/Area/Dot, ErrorBar.
 */
export { Chart } from "./component.ts"
export type { ChartElement } from "./types.ts"
export type * from "./types.ts"

import { Chart } from "./component.ts"
import type {
  AreaProps,
  AxisProps,
  BarProps,
  Child,
  ChartElement,
  ChartProps,
  GridProps,
  LabelListProps,
  LabelProps,
  LegendProps,
  LineProps,
  PieProps,
  PolarAngleAxisProps,
  PolarGridProps,
  PolarRadiusAxisProps,
  RadarProps,
  RadialBarProps,
  TooltipProps
} from "./types.ts"
import { resolveElement } from "./render.ts"

const element = <K extends string, P>(kind: K, props: P, children: ReadonlyArray<Child> = []): ChartElement<K, P> => ({
  $: kind,
  props,
  children: children.filter((c): c is ChartElement => c !== false && c !== null && c !== undefined)
})

export const AreaChart = (props: ChartProps, children: ReadonlyArray<Child> = []) => element("AreaChart", props, children)
export const LineChart = (props: ChartProps, children: ReadonlyArray<Child> = []) => element("LineChart", props, children)
export const BarChart = (props: ChartProps, children: ReadonlyArray<Child> = []) => element("BarChart", props, children)
export const PieChart = (props: ChartProps, children: ReadonlyArray<Child> = []) => element("PieChart", props, children)
export const RadarChart = (props: ChartProps, children: ReadonlyArray<Child> = []) => element("RadarChart", props, children)
export const RadialBarChart = (props: ChartProps, children: ReadonlyArray<Child> = []) => element("RadialBarChart", props, children)
/** `children` may hold `Label(...)` elements, as `<XAxis><Label/></XAxis>` does. */
export const XAxis = (props: AxisProps = {}, children: ReadonlyArray<Child> = []) => element("XAxis", props, children)
export const YAxis = (props: AxisProps = {}, children: ReadonlyArray<Child> = []) => element("YAxis", props, children)
export const CartesianGrid = (props: GridProps = {}) => element("CartesianGrid", props)
export const Area = (props: AreaProps, children: ReadonlyArray<Child> = []) => element("Area", props, children)
export const Line = (props: LineProps, children: ReadonlyArray<Child> = []) => element("Line", props, children)
export const Bar = (props: BarProps, children: ReadonlyArray<Child> = []) => element("Bar", props, children)
export const Pie = (props: PieProps, children: ReadonlyArray<Child> = []) => element("Pie", props, children)
export const Radar = (props: RadarProps, children: ReadonlyArray<Child> = []) => element("Radar", props, children)
export const RadialBar = (props: RadialBarProps, children: ReadonlyArray<Child> = []) => element("RadialBar", props, children)
export const PolarGrid = (props: PolarGridProps = {}) => element("PolarGrid", props)
export const PolarAngleAxis = (props: PolarAngleAxisProps = {}) => element("PolarAngleAxis", props)
export const PolarRadiusAxis = (props: PolarRadiusAxisProps = {}, children: ReadonlyArray<Child> = []) =>
  element("PolarRadiusAxis", props, children)
/** A label placed by its parent (a `Pie` or a `PolarRadiusAxis`); its `content` receives the parent's `viewBox`. */
export const Label = (props: LabelProps = {}) => element("Label", props)
export const LabelList = (props: LabelListProps = {}) => element("LabelList", props)
export const Cell = (props: Record<string, any> = {}) => element("Cell", props)
export const Tooltip = (props: TooltipProps = {}) => element("Tooltip", props)
export const Legend = (props: LegendProps = {}) => element("Legend", props)
/** Raw SVG placed in the chart's `<svg>` at this position. */
export const Svg = (render: (h: any) => any) => element("Svg", { render })
export const Rectangle = (props: Record<string, any>) => element("Rectangle", props)
export const Curve = (props: Record<string, any>) => element("Curve", props)
export const Dot = (props: Record<string, any>) => element("Dot", props)
export const Text = (props: Record<string, any>, text?: string | number) =>
  ({ $: "Text", props, children: text === undefined ? [] : [text] }) as unknown as ChartElement
export const Sector = (props: Record<string, any>) => element("Sector", props)
export const Polygon = (props: Record<string, any>) => element("Polygon", props)
export const Layer = (props: Record<string, any>, children: ReadonlyArray<Child> = []) => element("Layer", props, children)

/** Turns a spec element a callback returns (`Sector(...)`, `Dot(...)`, ...) into a builder, for use inside builders you compose. */
export const renderElement = (h: any, value: unknown) => resolveElement(h, value)

/** The stateful chart: responsive container, layout, animation, tooltip state. */
export const ChartCanvas = (h: any, options: { readonly key?: string | undefined; readonly chart: ChartElement; readonly config?: unknown }) => {
  const uid: string = h.id("chart", options.key)
  // The legend's `onClick` / `onMouseEnter` / `onMouseLeave` get `(entry, index)` and return the owner's message.
  const legend = options.chart.children.find((c) => c.$ === "Legend")
  const handlers: Record<string, string> = { click: "onClick", enter: "onMouseEnter", leave: "onMouseLeave" }
  return (Chart as any)(h, {
    key: uid,
    props: { uid, chart: options.chart, config: options.config ?? {} },
    onEmit: {
      LegendEvent: ({ kind, index, entry }: { kind: string; index: number; entry: unknown }) => {
        const handler = legend?.props[handlers[kind]!]
        return typeof handler === "function" ? handler(entry, index) : undefined
      }
    }
  })
}

export { Chart as ChartComponent }

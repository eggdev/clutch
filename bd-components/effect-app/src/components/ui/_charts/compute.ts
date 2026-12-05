/**
 * The chart's data flow: stacking, axis maps, offsets, scales, graphical
 * item geometry and tooltip data. A port of recharts' `generateCategoricalChart`,
 * `ChartUtils` and `CartesianUtils` for cartesian charts, kept function by
 * function so it can be compared with the original.
 */
import * as d3Scales from "d3-scale"
import {
  stack as shapeStack,
  stackOffsetExpand,
  stackOffsetNone,
  stackOffsetSilhouette,
  stackOffsetWiggle,
  stackOrderNone
} from "d3-shape"
import type { ChartElement } from "./types.ts"
import { computePolar, getPolarTooltipData } from "./polar.ts"
import {
  findEntryInArray,
  getNiceTickValues,
  getPercentValue,
  getTickValuesFixedDomain,
  getValueByDataKey,
  hasDuplicate,
  isNil,
  isNumber,
  isNumOrStr,
  isStr,
  mathSign,
  range,
  uniqueId
} from "./numeric.ts"

type Any = any

// -----------------------------------------------------------------------------
// Defaults
// -----------------------------------------------------------------------------

export const CHART_DEFAULTS = {
  layout: "horizontal",
  stackOffset: "none",
  barCategoryGap: "10%",
  barGap: 4,
  margin: { top: 5, right: 5, bottom: 5, left: 5 },
  reverseStackOrder: false
}

export const AREA_DEFAULTS = {
  stroke: "#3182bd",
  fill: "#3182bd",
  fillOpacity: 0.6,
  xAxisId: 0,
  yAxisId: 0,
  legendType: "line",
  connectNulls: false,
  points: [],
  dot: false,
  activeDot: true,
  hide: false,
  isAnimationActive: true,
  animationBegin: 0,
  animationDuration: 1500,
  animationEasing: "ease"
}

export const LINE_DEFAULTS = {
  xAxisId: 0,
  yAxisId: 0,
  connectNulls: false,
  activeDot: true,
  dot: true,
  legendType: "line",
  stroke: "#3182bd",
  strokeWidth: 1,
  fill: "#fff",
  points: [],
  isAnimationActive: true,
  animateNewValues: true,
  animationBegin: 0,
  animationDuration: 1500,
  animationEasing: "ease",
  hide: false,
  label: false
}

export const BAR_DEFAULTS = {
  xAxisId: 0,
  yAxisId: 0,
  legendType: "rect",
  minPointSize: 0,
  hide: false,
  data: [],
  layout: "vertical",
  activeBar: false,
  isAnimationActive: true,
  animationBegin: 0,
  animationDuration: 400,
  animationEasing: "ease"
}

export const PIE_DEFAULTS = {
  stroke: "#fff",
  fill: "#808080",
  legendType: "rect",
  cx: "50%",
  cy: "50%",
  startAngle: 0,
  endAngle: 360,
  innerRadius: 0,
  outerRadius: "80%",
  paddingAngle: 0,
  labelLine: true,
  hide: false,
  minAngle: 0,
  isAnimationActive: true,
  animationBegin: 400,
  animationDuration: 1500,
  animationEasing: "ease",
  nameKey: "name",
  blendStroke: false,
  rootTabIndex: 0
}

export const RADAR_DEFAULTS = {
  angleAxisId: 0,
  radiusAxisId: 0,
  hide: false,
  activeDot: true,
  dot: false,
  legendType: "rect",
  isAnimationActive: true,
  animationBegin: 0,
  animationDuration: 1500,
  animationEasing: "ease"
}

export const RADIAL_BAR_DEFAULTS = {
  angleAxisId: 0,
  radiusAxisId: 0,
  minPointSize: 0,
  hide: false,
  legendType: "rect",
  data: [],
  isAnimationActive: true,
  animationBegin: 0,
  animationDuration: 1500,
  animationEasing: "ease",
  forceCornerRadius: false,
  cornerIsExternal: false
}

export const ANGLE_AXIS_DEFAULTS = {
  type: "category",
  angleAxisId: 0,
  scale: "auto",
  cx: 0,
  cy: 0,
  orientation: "outer",
  axisLine: true,
  tickLine: true,
  tickSize: 8,
  tick: true,
  hide: false,
  allowDuplicatedCategory: true
}

export const RADIUS_AXIS_DEFAULTS = {
  type: "number",
  radiusAxisId: 0,
  cx: 0,
  cy: 0,
  angle: 0,
  orientation: "right",
  stroke: "#ccc",
  axisLine: true,
  tick: true,
  tickCount: 5,
  allowDataOverflow: false,
  scale: "auto",
  allowDuplicatedCategory: true
}

/** The defaults each polar chart adds to the shared chart defaults. */
export const POLAR_CHART_DEFAULTS: Record<string, Record<string, any>> = {
  PieChart: { layout: "centric", startAngle: 0, endAngle: 360, cx: "50%", cy: "50%", innerRadius: 0, outerRadius: "80%" },
  RadarChart: { layout: "centric", startAngle: 90, endAngle: -270, cx: "50%", cy: "50%", innerRadius: 0, outerRadius: "80%" },
  RadialBarChart: { layout: "radial", startAngle: 0, endAngle: 360, cx: "50%", cy: "50%", innerRadius: 0, outerRadius: "80%" }
}

export const XAXIS_DEFAULTS = {
  allowDecimals: true,
  hide: false,
  orientation: "bottom",
  width: 0,
  height: 30,
  mirror: false,
  xAxisId: 0,
  tickCount: 5,
  type: "category",
  padding: { left: 0, right: 0 },
  allowDataOverflow: false,
  scale: "auto",
  reversed: false,
  allowDuplicatedCategory: true
}

export const YAXIS_DEFAULTS = {
  allowDuplicatedCategory: true,
  allowDecimals: true,
  hide: false,
  orientation: "left",
  width: 60,
  height: 0,
  mirror: false,
  yAxisId: 0,
  tickCount: 5,
  type: "number",
  padding: { top: 0, bottom: 0 },
  allowDataOverflow: false,
  scale: "auto",
  reversed: false
}

export const CARTESIAN_AXIS_DEFAULTS = {
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  viewBox: { x: 0, y: 0, width: 0, height: 0 },
  orientation: "bottom",
  ticks: [],
  stroke: "#666",
  tickLine: true,
  axisLine: true,
  tick: true,
  mirror: false,
  minTickGap: 5,
  tickSize: 6,
  tickMargin: 2,
  interval: "preserveEnd"
}

const ORIENT_MAP: Record<string, ReadonlyArray<string>> = { xAxis: ["bottom", "top"], yAxis: ["left", "right"] }

// -----------------------------------------------------------------------------
// Items
// -----------------------------------------------------------------------------

export interface Item {
  readonly el: ChartElement
  readonly kind: "Area" | "Bar" | "Line" | "Pie" | "Radar" | "RadialBar"
  readonly props: Any
  readonly index: number
}

const isItem = (el: ChartElement) => el.$ === "Area" || el.$ === "Bar" || el.$ === "Line"

const ITEM_DEFAULTS: Record<string, Record<string, Any>> = {
  Area: AREA_DEFAULTS,
  Line: LINE_DEFAULTS,
  Bar: BAR_DEFAULTS,
  Pie: PIE_DEFAULTS,
  Radar: RADAR_DEFAULTS,
  RadialBar: RADIAL_BAR_DEFAULTS
}

export const itemOf = (el: ChartElement, index: number): Item => ({
  el,
  kind: el.$ as Item["kind"],
  props: { ...ITEM_DEFAULTS[el.$], ...stripUndefined(el.props) },
  index
})

export const stripUndefined = (o: Any) => {
  const out: Any = {}
  for (const k of Object.keys(o ?? {})) if (o[k] !== undefined) out[k] = o[k]
  return out
}

/** The color a tooltip and a legend show for an item. */
export const getMainColorOfGraphicItem = (item: Item): string | undefined => {
  const { stroke, fill } = item.props
  if (item.kind === "Area") return stroke && stroke !== "none" ? stroke : fill
  if (item.kind === "Line") return stroke
  if (item.kind === "Radar") return stroke && stroke !== "none" ? stroke : fill
  return fill
}

// -----------------------------------------------------------------------------
// ChartUtils
// -----------------------------------------------------------------------------

const lmin = (xs: ReadonlyArray<Any>) => {
  let r: Any
  for (const x of xs) if (x != null && (r === undefined || x < r)) r = x
  return r
}
const lmax = (xs: ReadonlyArray<Any>) => {
  let r: Any
  for (const x of xs) if (x != null && (r === undefined || x > r)) r = x
  return r
}

export const getDomainOfDataByKey = (data: ReadonlyArray<Any>, key: Any, type: string, filterNil?: boolean): Array<Any> => {
  const flat: Array<Any> = []
  for (const entry of data) {
    const v = getValueByDataKey(entry, key)
    if (Array.isArray(v)) flat.push(...v)
    else flat.push(v)
  }
  if (type === "number") {
    const domain = flat.filter((entry) => isNumber(entry) || parseFloat(entry))
    return domain.length ? [lmin(domain), lmax(domain)] : [Infinity, -Infinity]
  }
  const valid = filterNil ? flat.filter((e) => !isNil(e)) : flat
  return valid.map((e) => (isNumOrStr(e) || e instanceof Date ? e : ""))
}

const getDomainOfItemsWithSameAxis = (
  data: ReadonlyArray<Any>,
  items: ReadonlyArray<Item>,
  type: string,
  filterNil: boolean
): Array<Any> => {
  const domains = items.map((item) => getDomainOfDataByKey(data, item.props.dataKey, type, filterNil))
  if (type === "number") {
    return domains.reduce<Array<number>>(
      (result, entry) => [Math.min(result[0]!, entry[0]), Math.max(result[1]!, entry[1])],
      [Infinity, -Infinity]
    )
  }
  const tag: Record<string, boolean> = {}
  return domains.reduce<Array<Any>>((result, entry) => {
    for (const e of entry) {
      const k = String(e)
      if (!tag[k]) {
        tag[k] = true
        result.push(e)
      }
    }
    return result
  }, [])
}

export const isCategoricalAxis = (layout: string, axisType: string) =>
  (layout === "horizontal" && axisType === "xAxis") ||
  (layout === "vertical" && axisType === "yAxis") ||
  (layout === "centric" && axisType === "angleAxis") ||
  (layout === "radial" && axisType === "radiusAxis")

const MIN_VALUE_REG = /^dataMin[\s]*-[\s]*([0-9]+([.]{1}[0-9]+){0,1})$/
const MAX_VALUE_REG = /^dataMax[\s]*\+[\s]*([0-9]+([.]{1}[0-9]+){0,1})$/

export const parseSpecifiedDomain = (specified: Any, dataDomain: Any, allowDataOverflow?: boolean): Any => {
  if (typeof specified === "function") return specified(dataDomain, allowDataOverflow)
  if (!Array.isArray(specified)) return dataDomain
  const domain: Array<Any> = []
  if (isNumber(specified[0])) {
    domain[0] = allowDataOverflow ? specified[0] : Math.min(specified[0], dataDomain[0])
  } else if (isStr(specified[0]) && MIN_VALUE_REG.test(specified[0])) {
    domain[0] = dataDomain[0] - +MIN_VALUE_REG.exec(specified[0])![1]!
  } else if (typeof specified[0] === "function") {
    domain[0] = specified[0](dataDomain[0])
  } else {
    domain[0] = dataDomain[0]
  }
  if (isNumber(specified[1])) {
    domain[1] = allowDataOverflow ? specified[1] : Math.max(specified[1], dataDomain[1])
  } else if (isStr(specified[1]) && MAX_VALUE_REG.test(specified[1])) {
    domain[1] = dataDomain[1] + +MAX_VALUE_REG.exec(specified[1])![1]!
  } else if (typeof specified[1] === "function") {
    domain[1] = specified[1](dataDomain[1])
  } else {
    domain[1] = dataDomain[1]
  }
  return domain
}

const getDefaultDomainByAxisType = (axisType: string) => (axisType === "number" ? [0, "auto"] : undefined)

const isDomainSpecifiedByUser = (domain: Any, allowDataOverflow: Any, type: string) =>
  type === "number" && allowDataOverflow === true && Array.isArray(domain) && !!domain[0] && !!domain[1] && isNumber(domain[0]) && isNumber(domain[1])

const parseDomainOfCategoryAxis = (specified: Any, calculated: Any) =>
  !specified || !specified.length ? calculated : specified

// -----------------------------------------------------------------------------
// Stacking
// -----------------------------------------------------------------------------

const offsetSign = (series: Any) => {
  const n = series.length
  if (n <= 0) return
  for (let j = 0, m = series[0].length; j < m; ++j) {
    let positive = 0
    let negative = 0
    for (let i = 0; i < n; ++i) {
      const value = Number.isNaN(series[i][j][1]) ? series[i][j][0] : series[i][j][1]
      if (value >= 0) {
        series[i][j][0] = positive
        series[i][j][1] = positive + value
        positive = series[i][j][1]
      } else {
        series[i][j][0] = negative
        series[i][j][1] = negative + value
        negative = series[i][j][1]
      }
    }
  }
}

const offsetPositive = (series: Any) => {
  const n = series.length
  if (n <= 0) return
  for (let j = 0, m = series[0].length; j < m; ++j) {
    let positive = 0
    for (let i = 0; i < n; ++i) {
      const value = Number.isNaN(series[i][j][1]) ? series[i][j][0] : series[i][j][1]
      if (value >= 0) {
        series[i][j][0] = positive
        series[i][j][1] = positive + value
        positive = series[i][j][1]
      } else {
        series[i][j][0] = 0
        series[i][j][1] = 0
      }
    }
  }
}

const STACK_OFFSET_MAP: Record<string, Any> = {
  sign: offsetSign,
  expand: stackOffsetExpand,
  none: stackOffsetNone,
  silhouette: stackOffsetSilhouette,
  wiggle: stackOffsetWiggle,
  positive: offsetPositive
}

export const getStackedData = (data: ReadonlyArray<Any>, stackItems: ReadonlyArray<Item>, offsetType: string): Array<Any> => {
  const dataKeys = stackItems.map((item) => item.props.dataKey)
  const stack = (shapeStack as Any)()
    .keys(dataKeys)
    .value((d: Any, key: Any) => +getValueByDataKey(d, key, 0))
    .order(stackOrderNone)
    .offset(STACK_OFFSET_MAP[offsetType])
  return stack(data)
}

export interface StackGroup {
  numericAxisId: string
  cateAxisId: string
  items: Array<Item>
  stackedData?: Array<Any>
}
export interface StackGroups {
  [axisId: string]: { hasStack: boolean; stackGroups: Record<string, StackGroup> }
}

export const getStackGroupsByAxisId = (
  data: ReadonlyArray<Any>,
  _items: ReadonlyArray<Item>,
  numericAxisId: string,
  cateAxisId: string,
  offsetType: string,
  reverseStackOrder: boolean
): StackGroups => {
  const items = reverseStackOrder ? _items.slice().reverse() : _items.slice()
  const parent: StackGroups = {}
  for (const item of items) {
    const { stackId, hide } = item.props
    if (hide) continue
    const axisId = String(item.props[numericAxisId])
    const parentGroup = parent[axisId] ?? { hasStack: false, stackGroups: {} }
    if (isNumOrStr(stackId)) {
      const child = parentGroup.stackGroups[String(stackId)] ?? { numericAxisId, cateAxisId, items: [] }
      child.items.push(item)
      parentGroup.hasStack = true
      parentGroup.stackGroups[String(stackId)] = child
    } else {
      parentGroup.stackGroups[uniqueId("_stackId_")] = { numericAxisId, cateAxisId, items: [item] }
    }
    parent[axisId] = parentGroup
  }
  const out: StackGroups = {}
  for (const axisId of Object.keys(parent)) {
    const group = parent[axisId]!
    if (group.hasStack) {
      const next: Record<string, StackGroup> = {}
      for (const stackId of Object.keys(group.stackGroups)) {
        const g = group.stackGroups[stackId]!
        next[stackId] = { numericAxisId, cateAxisId, items: g.items, stackedData: getStackedData(data, g.items, offsetType) }
      }
      group.stackGroups = next
    }
    out[axisId] = group
  }
  return out
}

export const getStackedDataOfItem = (item: Item, stackGroups: Record<string, StackGroup>) => {
  const { stackId } = item.props
  if (isNumOrStr(stackId)) {
    const group = stackGroups[String(stackId)]
    if (group) {
      const itemIndex = group.items.indexOf(item)
      return itemIndex >= 0 ? group.stackedData![itemIndex] : null
    }
  }
  return null
}

const getDomainOfSingle = (data: ReadonlyArray<Any>) =>
  data.reduce<Array<number>>(
    (result, entry) => [lmin(entry.concat([result[0]]).filter(isNumber)), lmax(entry.concat([result[1]]).filter(isNumber))],
    [Infinity, -Infinity]
  )

const getDomainOfStackGroups = (stackGroups: Record<string, StackGroup>, startIndex: number, endIndex: number): Array<number> =>
  Object.keys(stackGroups)
    .reduce<Array<number>>(
      (result, stackId) => {
        const stackedData = stackGroups[stackId]!.stackedData!
        const domain = stackedData.reduce<Array<number>>(
          (res, entry) => {
            const s = getDomainOfSingle(entry.slice(startIndex, endIndex + 1))
            return [Math.min(res[0]!, s[0]!), Math.max(res[1]!, s[1]!)]
          },
          [Infinity, -Infinity]
        )
        return [Math.min(domain[0]!, result[0]!), Math.max(domain[1]!, result[1]!)]
      },
      [Infinity, -Infinity]
    )
    .map((r) => (r === Infinity || r === -Infinity ? 0 : r))

// -----------------------------------------------------------------------------
// Displayed data
// -----------------------------------------------------------------------------

export const getDisplayedData = (data: ReadonlyArray<Any> | undefined, items: ReadonlyArray<Item>, start: number, end: number): Array<Any> => {
  const itemsData = items.reduce<Array<Any>>((result, item) => {
    const d = item.props.data
    return d && d.length ? [...result, ...d] : result
  }, [])
  if (itemsData.length > 0) return itemsData
  if (data && data.length && isNumber(start) && isNumber(end)) return data.slice(start, end + 1)
  return []
}

// -----------------------------------------------------------------------------
// Axis maps
// -----------------------------------------------------------------------------

export type Axis = Any
export type AxisMap = Record<string, Axis>

const axisIdOf = (item: Item, axisIdKey: string) => String(item.props[axisIdKey] ?? 0)

export const getAxisMapByAxes = (
  props: Any,
  { axes, graphicalItems, axisType, axisIdKey, stackGroups, dataStartIndex, dataEndIndex }: Any
): AxisMap => {
  const { layout, stackOffset } = props
  const isCategorical = isCategoricalAxis(layout, axisType)
  const defaults: Any =
    axisType === "xAxis"
      ? XAXIS_DEFAULTS
      : axisType === "yAxis"
      ? YAXIS_DEFAULTS
      : axisType === "angleAxis"
      ? ANGLE_AXIS_DEFAULTS
      : RADIUS_AXIS_DEFAULTS
  const result: AxisMap = {}
  for (const child of axes as Array<ChartElement>) {
    const childProps: Any = { ...defaults, ...stripUndefined(child.props) }
    const { type, dataKey, allowDataOverflow, allowDuplicatedCategory, scale, ticks, includeHidden } = childProps
    const axisId = String(childProps[axisIdKey])
    if (result[axisId]) continue
    const axisItems: Array<Item> = graphicalItems.filter((item: Item) => axisIdOf(item, axisIdKey) === axisId)
    const displayedData = getDisplayedData(props.data, axisItems, dataStartIndex, dataEndIndex)
    const len = displayedData.length
    let domain: Any
    let duplicateDomain: Any
    let categoricalDomain: Any
    if (isDomainSpecifiedByUser(childProps.domain, allowDataOverflow, type)) {
      domain = parseSpecifiedDomain(childProps.domain, null, allowDataOverflow)
      if (isCategorical && (type === "number" || scale !== "auto")) {
        categoricalDomain = getDomainOfDataByKey(displayedData, dataKey, "category")
      }
    }
    const defaultDomain = getDefaultDomainByAxisType(type)
    if (!domain || domain.length === 0) {
      const childDomain = childProps.domain ?? defaultDomain
      if (dataKey !== undefined && dataKey !== null && dataKey !== "") {
        domain = getDomainOfDataByKey(displayedData, dataKey, type)
        if (type === "category" && isCategorical) {
          const duplicate = hasDuplicate(domain)
          if (allowDuplicatedCategory && duplicate) {
            duplicateDomain = domain
            domain = range(0, len)
          } else if (!allowDuplicatedCategory) {
            domain = parseDomainOfCategoryAxis(childDomain, domain).reduce(
              (final: Array<Any>, entry: Any) => (final.indexOf(entry) >= 0 ? final : [...final, entry]),
              []
            )
          }
        } else if (type === "category") {
          if (!allowDuplicatedCategory) {
            domain = parseDomainOfCategoryAxis(childDomain, domain).reduce(
              (final: Array<Any>, entry: Any) =>
                final.indexOf(entry) >= 0 || entry === "" || isNil(entry) ? final : [...final, entry],
              []
            )
          } else {
            domain = domain.filter((entry: Any) => entry !== "" && !isNil(entry))
          }
        }
        if (isCategorical && (type === "number" || scale !== "auto")) {
          categoricalDomain = getDomainOfDataByKey(displayedData, dataKey, "category")
        }
      } else if (isCategorical) {
        domain = range(0, len)
      } else if (stackGroups && stackGroups[axisId] && stackGroups[axisId].hasStack && type === "number") {
        domain =
          stackOffset === "expand"
            ? [0, 1]
            : getDomainOfStackGroups(stackGroups[axisId].stackGroups, dataStartIndex, dataEndIndex)
      } else {
        domain = getDomainOfItemsWithSameAxis(
          displayedData,
          graphicalItems.filter((item: Item) => axisIdOf(item, axisIdKey) === axisId && (includeHidden || !item.props.hide)),
          type,
          true
        )
      }
      if (type === "number") {
        if (childDomain) domain = parseSpecifiedDomain(childDomain, domain, allowDataOverflow)
      } else if (type === "category" && childDomain) {
        const axisDomain = childDomain
        const isDomainValid = domain.every((entry: Any) => axisDomain.indexOf(entry) >= 0)
        if (isDomainValid) domain = axisDomain
      }
      void ticks
    }
    result[axisId] = {
      ...childProps,
      axisType,
      domain,
      categoricalDomain,
      duplicateDomain,
      originalDomain: childProps.domain ?? defaultDomain,
      isCategorical,
      layout
    }
  }
  return result
}

export const getAxisMapByItems = (
  props: Any,
  { graphicalItems, defaults, axisType, axisIdKey, stackGroups, dataStartIndex, dataEndIndex }: Any
): AxisMap => {
  const { layout } = props
  const displayedData = getDisplayedData(props.data, graphicalItems, dataStartIndex, dataEndIndex)
  const len = displayedData.length
  const isCategorical = isCategoricalAxis(layout, axisType)
  let index = -1
  const result: AxisMap = {}
  for (const child of graphicalItems as Array<Item>) {
    const axisId = axisIdOf(child, axisIdKey)
    const originalDomain = getDefaultDomainByAxisType("number")
    if (!result[axisId]) {
      index++
      let domain: Any
      if (isCategorical) {
        domain = range(0, len)
      } else if (stackGroups && stackGroups[axisId] && stackGroups[axisId].hasStack) {
        domain = getDomainOfStackGroups(stackGroups[axisId].stackGroups, dataStartIndex, dataEndIndex)
      } else {
        domain = parseSpecifiedDomain(
          originalDomain,
          getDomainOfItemsWithSameAxis(
            displayedData,
            graphicalItems.filter((item: Item) => axisIdOf(item, axisIdKey) === axisId && !item.props.hide),
            "number",
            false
          ),
          defaults.allowDataOverflow
        )
      }
      result[axisId] = {
        axisType,
        ...defaults,
        hide: true,
        orientation: ORIENT_MAP[axisType]?.[index % 2] ?? null,
        domain,
        originalDomain,
        isCategorical,
        layout
      }
    }
  }
  return result
}

// -----------------------------------------------------------------------------
// Scales and ticks
// -----------------------------------------------------------------------------

export const parseScale = (axis: Axis, chartType: string, hasBar: boolean) => {
  const { scale, type, layout, axisType } = axis
  if (scale === "auto") {
    if (layout === "radial" && axisType === "radiusAxis") return { scale: d3Scales.scaleBand() as Any, realScaleType: "band" }
    if (layout === "radial" && axisType === "angleAxis") return { scale: d3Scales.scaleLinear() as Any, realScaleType: "linear" }
    if (type === "category" && chartType && (chartType.indexOf("LineChart") >= 0 || chartType.indexOf("AreaChart") >= 0 || (chartType.indexOf("ComposedChart") >= 0 && !hasBar))) {
      return { scale: d3Scales.scalePoint() as Any, realScaleType: "point" }
    }
    if (type === "category") return { scale: d3Scales.scaleBand() as Any, realScaleType: "band" }
    return { scale: d3Scales.scaleLinear() as Any, realScaleType: "linear" }
  }
  if (isStr(scale)) {
    const name = `scale${scale.charAt(0).toUpperCase()}${scale.slice(1)}`
    const factory = (d3Scales as Any)[name]
    return { scale: (factory || d3Scales.scalePoint)() as Any, realScaleType: factory ? name : "point" }
  }
  return typeof scale === "function" ? { scale, realScaleType: undefined } : { scale: d3Scales.scalePoint() as Any, realScaleType: "point" }
}

const EPS = 1e-4
export const checkDomainOfScale = (scale: Any) => {
  const domain = scale.domain()
  if (!domain || domain.length <= 2) return
  const len = domain.length
  const r = scale.range()
  const minValue = Math.min(r[0], r[1]) - EPS
  const maxValue = Math.max(r[0], r[1]) + EPS
  const first = scale(domain[0])
  const last = scale(domain[len - 1])
  if (first < minValue || first > maxValue || last < minValue || last > maxValue) scale.domain([domain[0], domain[len - 1]])
}

export const getTicksOfScale = (scale: Any, opts: Axis): { niceTicks: Array<number> } | null => {
  const { realScaleType, type, tickCount, originalDomain, allowDecimals } = opts
  const scaleType = realScaleType || opts.scale
  if (scaleType !== "auto" && scaleType !== "linear") return null
  if (tickCount && type === "number" && originalDomain && (originalDomain[0] === "auto" || originalDomain[1] === "auto")) {
    const domain = scale.domain()
    if (!domain.length) return null
    const tickValues = getNiceTickValues(domain, tickCount, allowDecimals)
    scale.domain([lmin(tickValues), lmax(tickValues)])
    return { niceTicks: tickValues }
  }
  if (tickCount && type === "number") {
    const domain = scale.domain()
    return { niceTicks: getTickValuesFixedDomain(domain, tickCount, allowDecimals) }
  }
  return null
}

export const getBandSizeOfAxis = (axis: Axis | null, ticks: ReadonlyArray<Any> | null | undefined, isBar?: boolean): number | undefined => {
  if (axis && axis.scale && axis.scale.bandwidth) {
    const bandWidth = axis.scale.bandwidth()
    if (!isBar || bandWidth > 0) return bandWidth
  }
  if (axis && ticks && ticks.length >= 2) {
    const ordered = ticks.slice().sort((a, b) => a.coordinate - b.coordinate)
    let bandSize = Infinity
    for (let i = 1, len = ordered.length; i < len; i++) {
      const cur = ordered[i]
      const prev = ordered[i - 1]
      bandSize = Math.min((cur.coordinate || 0) - (prev.coordinate || 0), bandSize)
    }
    return bandSize === Infinity ? 0 : bandSize
  }
  return isBar ? undefined : 0
}

export interface TickCoord {
  coordinate: number
  value: Any
  index?: number
  offset?: number
  [k: string]: Any
}

export const getTicksOfAxis = (axis: Axis | null | undefined, isGrid?: boolean, isAll?: boolean): Array<TickCoord> | null => {
  if (!axis) return null
  const scale = axis.scale
  const { duplicateDomain, type, range: axisRange } = axis
  const offsetForBand = axis.realScaleType === "scaleBand" ? scale.bandwidth() / 2 : 2
  let offset = (isGrid || isAll) && type === "category" && scale.bandwidth ? scale.bandwidth() / offsetForBand : 0
  if (axis.axisType === "angleAxis" && axisRange?.length >= 2) offset = mathSign(axisRange[0] - axisRange[1]) * 2 * offset
  if (isGrid && (axis.ticks || axis.niceTicks)) {
    const result = (axis.ticks || axis.niceTicks).map((entry: Any) => {
      const scaleContent = duplicateDomain ? duplicateDomain.indexOf(entry) : entry
      return { coordinate: scale(scaleContent) + offset, value: entry, offset }
    })
    return result.filter((row: Any) => !Number.isNaN(row.coordinate))
  }
  if (axis.isCategorical && axis.categoricalDomain) {
    return axis.categoricalDomain.map((entry: Any, index: number) => ({ coordinate: scale(entry) + offset, value: entry, index, offset }))
  }
  if (scale.ticks && !isAll) {
    return scale.ticks(axis.tickCount).map((entry: Any) => ({ coordinate: scale(entry) + offset, value: entry, offset }))
  }
  return scale.domain().map((entry: Any, index: number) => ({
    coordinate: scale(entry) + offset,
    value: duplicateDomain ? duplicateDomain[entry] : entry,
    index,
    offset
  }))
}

// -----------------------------------------------------------------------------
// Offset and formatAxisMap
// -----------------------------------------------------------------------------

export interface Offset {
  top: number
  right: number
  bottom: number
  left: number
  width: number
  height: number
  brushBottom: number
}

export interface LegendBox {
  readonly width: number
  readonly height: number
}

export const calculateOffset = (
  { props, xAxisMap, yAxisMap, legend }: { props: Any; xAxisMap: AxisMap; yAxisMap: AxisMap; legend: Any },
  prevLegendBBox: LegendBox | null
): Offset => {
  const { width, height } = props
  const margin = props.margin || {}
  const offsetH = Object.keys(yAxisMap).reduce<Any>(
    (result, id) => {
      const entry = yAxisMap[id]!
      const orientation = entry.orientation
      if (!entry.mirror && !entry.hide) return { ...result, [orientation]: result[orientation] + entry.width }
      return result
    },
    { left: margin.left || 0, right: margin.right || 0 }
  )
  const offsetV = Object.keys(xAxisMap).reduce<Any>(
    (result, id) => {
      const entry = xAxisMap[id]!
      const orientation = entry.orientation
      if (!entry.mirror && !entry.hide) return { ...result, [orientation]: result[orientation] + entry.height }
      return result
    },
    { top: margin.top || 0, bottom: margin.bottom || 0 }
  )
  let offset: Any = { ...offsetV, ...offsetH }
  const brushBottom = offset.bottom
  if (legend && prevLegendBBox) offset = appendOffsetOfLegend(offset, props, legend, prevLegendBBox)
  const offsetWidth = width - offset.left - offset.right
  const offsetHeight = height - offset.top - offset.bottom
  return { brushBottom, ...offset, width: Math.max(offsetWidth, 0), height: Math.max(offsetHeight, 0) }
}

export const LEGEND_DEFAULTS = { iconSize: 14, layout: "horizontal", align: "center", verticalAlign: "bottom" }

const appendOffsetOfLegend = (offset: Any, props: Any, legendEl: ChartElement, legendBox: LegendBox) => {
  const legendProps: Any = { ...LEGEND_DEFAULTS, ...stripUndefined(legendEl.props) }
  const { align, verticalAlign, layout } = legendProps
  const boxWidth = legendBox.width
  const boxHeight = legendBox.height
  if ((layout === "vertical" || (layout === "horizontal" && verticalAlign === "middle")) && align !== "center" && isNumber(offset[align])) {
    return { ...offset, [align]: offset[align] + (boxWidth || 0) }
  }
  if ((layout === "horizontal" || (layout === "vertical" && align === "center")) && verticalAlign !== "middle" && isNumber(offset[verticalAlign])) {
    return { ...offset, [verticalAlign]: offset[verticalAlign] + (boxHeight || 0) }
  }
  return offset
}

const formatAxisMap = (props: Any, axisMap: AxisMap, offset: Offset, axisType: string, chartName: string, hasBar: boolean): AxisMap => {
  const { width, height, layout } = props
  const ids = Object.keys(axisMap)
  const steps: Record<string, number> = {
    left: offset.left,
    leftMirror: offset.left,
    right: width - offset.right,
    rightMirror: width - offset.right,
    top: offset.top,
    topMirror: offset.top,
    bottom: height - offset.bottom,
    bottomMirror: height - offset.bottom
  }
  const out: AxisMap = {}
  for (const id of ids) {
    const axis = axisMap[id]!
    const { orientation, domain, mirror, reversed } = axis
    const padding = axis.padding ?? {}
    const offsetKey = `${orientation}${mirror ? "Mirror" : ""}`
    let calculatedPadding: number | undefined
    let rng: Array<number>
    let x = 0
    let y = 0
    let needSpace: boolean
    if (axis.type === "number" && (axis.padding === "gap" || axis.padding === "no-gap")) {
      const diff = domain[1] - domain[0]
      let smallest = Infinity
      const sorted = (axis.categoricalDomain ?? []).slice().sort((a: Any, b: Any) => a - b)
      sorted.forEach((value: Any, index: number) => {
        if (index > 0) smallest = Math.min((value || 0) - (sorted[index - 1] || 0), smallest)
      })
      if (Number.isFinite(smallest)) {
        const smallestInPercent = smallest / diff
        const rangeWidth = axis.layout === "vertical" ? offset.height : offset.width
        if (axis.padding === "gap") calculatedPadding = (smallestInPercent * rangeWidth) / 2
        if (axis.padding === "no-gap") {
          const gap = getPercentValue(props.barCategoryGap, smallestInPercent * rangeWidth)
          const halfBand = (smallestInPercent * rangeWidth) / 2
          calculatedPadding = halfBand - gap - ((halfBand - gap) / rangeWidth) * gap
        }
      }
    }
    if (axisType === "xAxis") {
      rng = [
        offset.left + (padding.left || 0) + (calculatedPadding || 0),
        offset.left + offset.width - (padding.right || 0) - (calculatedPadding || 0)
      ]
    } else if (axisType === "yAxis") {
      rng =
        layout === "horizontal"
          ? [offset.top + offset.height - (padding.bottom || 0), offset.top + (padding.top || 0)]
          : [
            offset.top + (padding.top || 0) + (calculatedPadding || 0),
            offset.top + offset.height - (padding.bottom || 0) - (calculatedPadding || 0)
          ]
    } else {
      rng = axis.range
    }
    if (reversed) rng = [rng[1]!, rng[0]!]
    const { scale, realScaleType } = parseScale(axis, chartName, hasBar)
    scale.domain(domain).range(rng)
    checkDomainOfScale(scale)
    const ticks = getTicksOfScale(scale, { ...axis, realScaleType })
    if (axisType === "xAxis") {
      needSpace = (orientation === "top" && !mirror) || (orientation === "bottom" && mirror)
      x = offset.left
      y = steps[offsetKey]! - (needSpace ? axis.height : 0)
    } else {
      needSpace = (orientation === "left" && !mirror) || (orientation === "right" && mirror)
      x = steps[offsetKey]! - (needSpace ? axis.width : 0)
      y = offset.top
    }
    const finalAxis: Axis = {
      ...axis,
      ...ticks,
      realScaleType,
      x,
      y,
      scale,
      width: axisType === "xAxis" ? offset.width : axis.width,
      height: axisType === "yAxis" ? offset.height : axis.height
    }
    finalAxis.bandSize = getBandSizeOfAxis(finalAxis, ticks as Any)
    if (!axis.hide && axisType === "xAxis") steps[offsetKey]! += (needSpace ? -1 : 1) * finalAxis.height
    else if (!axis.hide) steps[offsetKey]! += (needSpace ? -1 : 1) * finalAxis.width
    out[id] = finalAxis
  }
  return out
}

// -----------------------------------------------------------------------------
// Bars: sizes and positions
// -----------------------------------------------------------------------------

export const getBarSizeList = ({ barSize: globalSize, totalSize, stackGroups = {} }: { barSize: Any; totalSize: number; stackGroups: StackGroups }) => {
  const result: Record<string, Array<{ item: Item; stackList: Array<Item>; barSize: number | undefined }>> = {}
  for (const numericAxisId of Object.keys(stackGroups)) {
    const sgs = stackGroups[numericAxisId]!.stackGroups
    for (const stackId of Object.keys(sgs)) {
      const { items, cateAxisId } = sgs[stackId]!
      const barItems = items.filter((item) => item.kind === "Bar" || item.kind === "RadialBar")
      if (barItems.length) {
        const first = barItems[0]!
        const selfSize = first.props.barSize
        const cateId = String(first.props[cateAxisId])
        if (!result[cateId]) result[cateId] = []
        const barSize = isNil(selfSize) ? globalSize : selfSize
        result[cateId]!.push({
          item: first,
          stackList: barItems.slice(1),
          barSize: isNil(barSize) ? undefined : getPercentValue(barSize, totalSize, 0)
        })
      }
    }
  }
  return result
}

export interface BarPosition {
  item: Item
  position: { offset: number; size: number }
}

export const getBarPosition = ({ barGap, barCategoryGap, bandSize, sizeList = [], maxBarSize }: Any): Array<BarPosition> | null => {
  const len = sizeList.length
  if (len < 1) return null
  let realBarGap = getPercentValue(barGap, bandSize, 0, true)
  let result: Array<BarPosition>
  if (sizeList[0].barSize === +sizeList[0].barSize) {
    let useFull = false
    let fullBarSize = bandSize / len
    let sum = sizeList.reduce((res: number, entry: Any) => res + entry.barSize || 0, 0)
    sum += (len - 1) * realBarGap
    if (sum >= bandSize) {
      sum -= (len - 1) * realBarGap
      realBarGap = 0
    }
    if (sum >= bandSize && fullBarSize > 0) {
      useFull = true
      fullBarSize *= 0.9
      sum = len * fullBarSize
    }
    const offset = ((bandSize - sum) / 2) >> 0
    let prev = { offset: offset - realBarGap, size: 0 }
    result = sizeList.reduce((res: Array<BarPosition>, entry: Any) => {
      const newPosition = {
        item: entry.item,
        position: { offset: prev.offset + prev.size + realBarGap, size: useFull ? fullBarSize : entry.barSize }
      }
      const newRes = [...res, newPosition]
      prev = newRes[newRes.length - 1]!.position
      if (entry.stackList && entry.stackList.length) {
        entry.stackList.forEach((item: Item) => newRes.push({ item, position: prev }))
      }
      return newRes
    }, [])
  } else {
    const offset = getPercentValue(barCategoryGap, bandSize, 0, true)
    if (bandSize - 2 * offset - (len - 1) * realBarGap <= 0) realBarGap = 0
    let originalSize = (bandSize - 2 * offset - (len - 1) * realBarGap) / len
    if (originalSize > 1) originalSize >>= 0
    const size = maxBarSize === +maxBarSize ? Math.min(originalSize, maxBarSize) : originalSize
    result = sizeList.reduce((res: Array<BarPosition>, entry: Any, i: number) => {
      const newRes = [
        ...res,
        { item: entry.item, position: { offset: offset + (originalSize + realBarGap) * i + (originalSize - size) / 2, size } }
      ]
      if (entry.stackList && entry.stackList.length) {
        entry.stackList.forEach((item: Item) => newRes.push({ item, position: newRes[newRes.length - 1]!.position }))
      }
      return newRes
    }, [])
  }
  return result
}

export const getBaseValueOfBar = (numericAxis: Axis) => {
  const domain = numericAxis.scale.domain()
  if (numericAxis.type === "number") {
    const minValue = Math.min(domain[0], domain[1])
    const maxValue = Math.max(domain[0], domain[1])
    if (minValue <= 0 && maxValue >= 0) return 0
    if (maxValue < 0) return maxValue
    return minValue
  }
  return domain[0]
}

export const truncateByDomain = (value: Array<Any>, domain: Any) => {
  if (!domain || domain.length !== 2 || !isNumber(domain[0]) || !isNumber(domain[1])) return value
  const minValue = Math.min(domain[0], domain[1])
  const maxValue = Math.max(domain[0], domain[1])
  const result = [value[0], value[1]]
  if (!isNumber(value[0]) || value[0] < minValue) result[0] = minValue
  if (!isNumber(value[1]) || value[1] > maxValue) result[1] = maxValue
  if (result[0] > maxValue) result[0] = maxValue
  if (result[1] < minValue) result[1] = minValue
  return result
}

// -----------------------------------------------------------------------------
// Cartesian coordinates
// -----------------------------------------------------------------------------

const getCateCoordinateOfLine = ({ axis, ticks, bandSize, entry, index, dataKey }: Any): number | null => {
  if (axis.type === "category") {
    if (!axis.allowDuplicatedCategory && axis.dataKey && !isNil(entry[axis.dataKey])) {
      const matched = findEntryInArray(ticks, "value", entry[axis.dataKey])
      if (matched) return matched.coordinate + bandSize / 2
    }
    return ticks[index] ? ticks[index].coordinate + bandSize / 2 : null
  }
  const value = getValueByDataKey(entry, !isNil(dataKey) ? dataKey : axis.dataKey)
  return !isNil(value) ? axis.scale(value) : null
}

export const getCateCoordinateOfBar = ({ axis, ticks, offset, bandSize, entry, index }: Any): number | null => {
  if (axis.type === "category") return ticks[index] ? ticks[index].coordinate + offset : null
  const value = getValueByDataKey(entry, axis.dataKey, axis.domain[index])
  return !isNil(value) ? axis.scale(value) - bandSize / 2 + offset : null
}

const areaBaseValue = (props: Any, item: Item, xAxis: Axis, yAxis: Axis) => {
  const { layout, baseValue: chartBaseValue } = props
  const baseValue = item.props.baseValue ?? chartBaseValue
  if (isNumber(baseValue) && typeof baseValue === "number") return baseValue
  const numericAxis = layout === "horizontal" ? yAxis : xAxis
  const domain = numericAxis.scale.domain()
  if (numericAxis.type === "number") {
    const domainMax = Math.max(domain[0], domain[1])
    const domainMin = Math.min(domain[0], domain[1])
    if (baseValue === "dataMin") return domainMin
    if (baseValue === "dataMax") return domainMax
    return domainMax < 0 ? domainMax : Math.max(Math.min(domain[0], domain[1]), 0)
  }
  if (baseValue === "dataMin") return domain[0]
  if (baseValue === "dataMax") return domain[1]
  return domain[0]
}

// -----------------------------------------------------------------------------
// The chart state
// -----------------------------------------------------------------------------

export interface FormattedItem {
  readonly item: Item
  readonly key: string
  readonly childIndex: number
  /** Area: `points`, `baseLine`, `isRange`; Bar: `data`. Plus `layout` and the offset. */
  readonly props: Any
}

export interface ChartState {
  readonly chartName: string
  readonly props: Any
  readonly width: number
  readonly height: number
  readonly offset: Offset
  readonly children: ReadonlyArray<ChartElement>
  readonly graphicalItems: ReadonlyArray<Item>
  readonly formattedItems: ReadonlyArray<FormattedItem>
  readonly stackGroups: StackGroups
  readonly xAxisMap: AxisMap
  readonly yAxisMap: AxisMap
  readonly tooltipTicks: Array<TickCoord>
  readonly orderedTooltipTicks: Array<TickCoord>
  readonly tooltipAxis: Axis
  readonly tooltipAxisBandSize: number | undefined
  readonly dataStartIndex: number
  readonly dataEndIndex: number
  /** Set for pie, radar and radial bar charts. */
  readonly polar: PolarState | null
}

export interface PolarState {
  readonly layout: "centric" | "radial"
  readonly tooltipEventType: "axis" | "item"
  readonly angleAxisMap: AxisMap
  readonly radiusAxisMap: AxisMap
}

export const chartNameOf = (chart: ChartElement) => chart.$

export const computeChart = (chart: ChartElement, width: number, height: number, legendBBox: LegendBox | null): ChartState => {
  const chartName = chart.$
  if (POLAR_CHART_DEFAULTS[chartName]) return computePolar(chart, width, height, legendBBox)
  const props: Any = { ...CHART_DEFAULTS, ...stripUndefined(chart.props), width, height }
  const children = chart.children
  const data = props.data as ReadonlyArray<Any> | undefined
  const dataStartIndex = 0
  const dataEndIndex = data && data.length !== 0 ? data.length - 1 : 0
  const layout = props.layout
  const numericAxisName = layout === "horizontal" ? "yAxis" : "xAxis"
  const cateAxisName = layout === "horizontal" ? "xAxis" : "yAxis"
  const graphicalItems = children.filter(isItem).map(itemOf)
  const hasBar = graphicalItems.some((item) => item.kind === "Bar")
  const stackGroups = getStackGroupsByAxisId(
    data as ReadonlyArray<Any>,
    graphicalItems,
    `${numericAxisName}Id`,
    `${cateAxisName}Id`,
    props.stackOffset,
    props.reverseStackOrder
  )
  const legend = children.find((c) => c.$ === "Legend")
  const axisMapFor = (axisType: "xAxis" | "yAxis"): AxisMap => {
    const axisIdKey = `${axisType}Id`
    const axes = children.filter((c) => c.$ === (axisType === "xAxis" ? "XAxis" : "YAxis"))
    const stacks = axisType === numericAxisName ? stackGroups : (false as Any)
    if (axes.length) {
      return getAxisMapByAxes(props, { axes, graphicalItems, axisType, axisIdKey, stackGroups: stacks, dataStartIndex, dataEndIndex })
    }
    if (graphicalItems.length) {
      return getAxisMapByItems(props, {
        graphicalItems,
        defaults: axisType === "xAxis" ? XAXIS_DEFAULTS : YAXIS_DEFAULTS,
        axisType,
        axisIdKey,
        stackGroups: stacks,
        dataStartIndex,
        dataEndIndex
      })
    }
    return {}
  }
  let xAxisMap = axisMapFor("xAxis")
  let yAxisMap = axisMapFor("yAxis")
  const offset = calculateOffset({ props, xAxisMap, yAxisMap, legend }, legendBBox)
  xAxisMap = formatAxisMap(props, xAxisMap, offset, "xAxis", chartName, hasBar)
  yAxisMap = formatAxisMap(props, yAxisMap, offset, "yAxis", chartName, hasBar)
  const cateAxisMap = cateAxisName === "xAxis" ? xAxisMap : yAxisMap
  const tooltipAxis = cateAxisMap[Object.keys(cateAxisMap)[0] ?? ""] ?? null
  const tooltipTicks = getTicksOfAxis(tooltipAxis, false, true) ?? []
  const orderedTooltipTicks = tooltipTicks.slice().sort((a, b) => a.coordinate - b.coordinate)
  const tooltipAxisBandSize = getBandSizeOfAxis(tooltipAxis, tooltipTicks)

  const formattedItems: Array<FormattedItem> = []
  graphicalItems.forEach((item, index) => {
    const displayedData = getDisplayedData(data, [item], dataStartIndex, dataEndIndex)
    const numericAxisId = String(item.props[`${numericAxisName}Id`] ?? 0)
    const cateAxisId = String(item.props[`${cateAxisName}Id`] ?? 0)
    const xAxis = xAxisMap[String(item.props.xAxisId ?? 0)]
    const yAxis = yAxisMap[String(item.props.yAxisId ?? 0)]
    const xAxisTicks = getTicksOfAxis(xAxis)
    const yAxisTicks = getTicksOfAxis(yAxis)
    const cateAxis = cateAxisName === "xAxis" ? xAxis : yAxis
    const cateTicks = cateAxisName === "xAxis" ? xAxisTicks : yAxisTicks
    const stackedData =
      stackGroups[numericAxisId] && stackGroups[numericAxisId]!.hasStack
        ? getStackedDataOfItem(item, stackGroups[numericAxisId]!.stackGroups)
        : null
    const bandSize = getBandSizeOfAxis(cateAxis, cateTicks) as number
    let barPosition: Array<BarPosition> | null = []
    if (item.kind === "Bar") {
      const sizeList = getBarSizeList({
        barSize: props.barSize,
        stackGroups,
        totalSize: cateAxisName === "xAxis" ? xAxis.width : yAxis.height
      })
      const maxBarSize = isNil(item.props.maxBarSize) ? props.maxBarSize : item.props.maxBarSize
      const barBandSize = (getBandSizeOfAxis(cateAxis, cateTicks, true) ?? maxBarSize) ?? 0
      barPosition = getBarPosition({
        barGap: props.barGap,
        barCategoryGap: props.barCategoryGap,
        bandSize: barBandSize !== bandSize ? barBandSize : bandSize,
        sizeList: sizeList[cateAxisId],
        maxBarSize
      })
      if (barPosition && barBandSize !== bandSize) {
        barPosition = barPosition.map((pos) => ({ ...pos, position: { ...pos.position, offset: pos.position.offset - barBandSize / 2 } }))
      }
    }
    const composed =
      item.kind === "Area"
        ? composeArea({ props, item, xAxis, yAxis, xAxisTicks, yAxisTicks, bandSize, stackedData, dataStartIndex, displayedData, offset })
        : item.kind === "Line"
        ? composeLine({ props, item, xAxis, yAxis, xAxisTicks, yAxisTicks, bandSize, displayedData, offset })
        : composeBar({ props, item, barPosition, bandSize, xAxis, yAxis, xAxisTicks, yAxisTicks, stackedData, dataStartIndex, displayedData, offset })
    if (composed) {
      formattedItems.push({
        item,
        key: `item-${index}`,
        childIndex: children.indexOf(item.el),
        props: { ...composed, [numericAxisName]: numericAxisName === "xAxis" ? xAxis : yAxis, [cateAxisName]: cateAxis }
      })
    }
  })

  return {
    chartName,
    props,
    width,
    height,
    offset,
    children,
    graphicalItems,
    formattedItems,
    stackGroups,
    xAxisMap,
    yAxisMap,
    tooltipTicks,
    orderedTooltipTicks,
    tooltipAxis,
    tooltipAxisBandSize,
    dataStartIndex,
    dataEndIndex,
    polar: null
  }
}

const composeArea = ({ props, item, xAxis, yAxis, xAxisTicks, yAxisTicks, bandSize, stackedData, dataStartIndex, displayedData, offset }: Any) => {
  const layout = props.layout
  const dataKey = item.props.dataKey
  const hasStack = stackedData && stackedData.length
  const baseValue = areaBaseValue(props, item, xAxis, yAxis)
  const isHorizontalLayout = layout === "horizontal"
  let isRange = false
  const points = displayedData.map((entry: Any, index: number) => {
    let value: Any
    if (hasStack) {
      value = stackedData[dataStartIndex + index]
    } else {
      value = getValueByDataKey(entry, dataKey)
      if (!Array.isArray(value)) value = [baseValue, value]
      else isRange = true
    }
    const isBreakPoint = value[1] == null || (hasStack && getValueByDataKey(entry, dataKey) == null)
    if (isHorizontalLayout) {
      return {
        x: getCateCoordinateOfLine({ axis: xAxis, ticks: xAxisTicks, bandSize, entry, index }),
        y: isBreakPoint ? null : yAxis.scale(value[1]),
        value,
        payload: entry
      }
    }
    return {
      x: isBreakPoint ? null : xAxis.scale(value[1]),
      y: getCateCoordinateOfLine({ axis: yAxis, ticks: yAxisTicks, bandSize, entry, index }),
      value,
      payload: entry
    }
  })
  let baseLine: Any
  if (hasStack || isRange) {
    baseLine = points.map((entry: Any) => {
      const x = Array.isArray(entry.value) ? entry.value[0] : null
      if (isHorizontalLayout) return { x: entry.x, y: x != null && entry.y != null ? yAxis.scale(x) : null }
      return { x: x != null ? xAxis.scale(x) : null, y: entry.y }
    })
  } else {
    baseLine = isHorizontalLayout ? yAxis.scale(baseValue) : xAxis.scale(baseValue)
  }
  return { points, baseLine, layout, isRange, ...offset }
}

const composeLine = ({ props, item, xAxis, yAxis, xAxisTicks, yAxisTicks, bandSize, displayedData, offset }: Any) => {
  const layout = props.layout
  const dataKey = item.props.dataKey
  const points = displayedData.map((entry: Any, index: number) => {
    const value = getValueByDataKey(entry, dataKey)
    if (layout === "horizontal") {
      return {
        x: getCateCoordinateOfLine({ axis: xAxis, ticks: xAxisTicks, bandSize, entry, index }),
        y: isNil(value) ? null : yAxis.scale(value),
        value,
        payload: entry
      }
    }
    return {
      x: isNil(value) ? null : xAxis.scale(value),
      y: getCateCoordinateOfLine({ axis: yAxis, ticks: yAxisTicks, bandSize, entry, index }),
      value,
      payload: entry
    }
  })
  return { points, layout, ...offset }
}

const composeBar = ({ props, item, barPosition, bandSize, xAxis, yAxis, xAxisTicks, yAxisTicks, stackedData, dataStartIndex, displayedData, offset }: Any) => {
  const pos = (barPosition as Array<BarPosition> | null)?.find((p) => p.item === item)?.position
  if (!pos) return null
  const layout = props.layout
  const { dataKey, minPointSize: minPointSizeProp } = item.props
  const children: ReadonlyArray<ChartElement> = item.el.children
  const numericAxis = layout === "horizontal" ? yAxis : xAxis
  const stackedDomain = stackedData ? numericAxis.scale.domain() : null
  const baseValue = getBaseValueOfBar(numericAxis)
  const cells = children.filter((c) => c.$ === "Cell")
  const rects = displayedData.map((entry: Any, index: number) => {
    let value: Any
    let x: Any
    let y: Any
    let width: number
    let height: number
    let background: Any
    if (stackedData) {
      value = truncateByDomain(stackedData[dataStartIndex + index], stackedDomain)
    } else {
      value = getValueByDataKey(entry, dataKey)
      if (!Array.isArray(value)) value = [baseValue, value]
    }
    const minPointSize =
      typeof minPointSizeProp === "number" ? minPointSizeProp : isNumber(value[1]) || isNil(value[1]) ? minPointSizeProp(value[1], index) : 0
    if (layout === "horizontal") {
      const baseValueScale = yAxis.scale(value[0])
      const currentValueScale = yAxis.scale(value[1])
      x = getCateCoordinateOfBar({ axis: xAxis, ticks: xAxisTicks, bandSize, offset: pos.offset, entry, index })
      y = currentValueScale ?? baseValueScale ?? undefined
      width = pos.size
      const computedHeight = baseValueScale - currentValueScale
      height = Number.isNaN(computedHeight) ? 0 : computedHeight
      background = { x, y: yAxis.y, width, height: yAxis.height }
      if (Math.abs(minPointSize) > 0 && Math.abs(height) < Math.abs(minPointSize)) {
        const delta = mathSign(height || minPointSize) * (Math.abs(minPointSize) - Math.abs(height))
        y -= delta
        height += delta
      }
    } else {
      const baseValueScale = xAxis.scale(value[0])
      const currentValueScale = xAxis.scale(value[1])
      x = baseValueScale
      y = getCateCoordinateOfBar({ axis: yAxis, ticks: yAxisTicks, bandSize, offset: pos.offset, entry, index })
      width = currentValueScale - baseValueScale
      height = pos.size
      background = { x: xAxis.x, y, width: xAxis.width, height }
      if (Math.abs(minPointSize) > 0 && Math.abs(width) < Math.abs(minPointSize)) {
        width += mathSign(width || minPointSize) * (Math.abs(minPointSize) - Math.abs(width))
      }
    }
    const cell = cells[index]
    return {
      ...entry,
      x,
      y,
      width,
      height,
      value: stackedData ? value : value[1],
      payload: entry,
      background,
      ...(cell ? stripUndefined(cell.props) : {}),
      tooltipPayload: [getTooltipItem(item, entry)],
      tooltipPosition: { x: x + width / 2, y: y + height / 2 }
    }
  })
  return { data: rects, layout, ...offset }
}

// -----------------------------------------------------------------------------
// Tooltip data
// -----------------------------------------------------------------------------

export const getTooltipItem = (item: Item, payload: Any) => {
  const { dataKey, name, unit, formatter, tooltipType, chartType, hide } = item.props
  return {
    dataKey,
    unit,
    formatter,
    name: name || dataKey,
    color: getMainColorOfGraphicItem(item),
    value: getValueByDataKey(payload, dataKey),
    type: tooltipType,
    payload,
    chartType,
    hide
  }
}

export const getTooltipContent = (state: ChartState, activeIndex: number, activeLabel: Any): Array<Any> | null => {
  const { graphicalItems, tooltipAxis } = state
  const chartData = state.props.data
  const displayedData = getDisplayedData(chartData, graphicalItems, state.dataStartIndex, state.dataEndIndex)
  if (activeIndex < 0 || !graphicalItems || !graphicalItems.length || activeIndex >= displayedData.length) return null
  return graphicalItems.reduce<Array<Any>>((result, item) => {
    let data = item.props.data ?? chartData
    if (data && state.dataStartIndex + state.dataEndIndex !== 0 && state.dataEndIndex - state.dataStartIndex >= activeIndex) {
      data = data.slice(state.dataStartIndex, state.dataEndIndex + 1)
    }
    let payload: Any
    if (tooltipAxis.dataKey && !tooltipAxis.allowDuplicatedCategory) {
      const entries = data === undefined ? displayedData : data
      payload = findEntryInArray(entries, tooltipAxis.dataKey, activeLabel)
    } else {
      payload = (data && data[activeIndex]) || displayedData[activeIndex]
    }
    if (!payload) return result
    return [...result, getTooltipItem(item, payload)]
  }, [])
}

export const calculateActiveTickIndex = (
  coordinate: number,
  ticks: ReadonlyArray<TickCoord> = [],
  unsortedTicks?: ReadonlyArray<TickCoord>,
  axis?: Axis
): number => {
  let index = -1
  const len = ticks?.length ?? 0
  if (len <= 1) return 0
  if (axis && axis.axisType === "angleAxis" && Math.abs(Math.abs(axis.range[1] - axis.range[0]) - 360) <= 1e-6) {
    const range = axis.range
    const un = unsortedTicks!
    for (let i = 0; i < len; i++) {
      const before = i > 0 ? un[i - 1]!.coordinate : un[len - 1]!.coordinate
      const cur = un[i]!.coordinate
      const after = i >= len - 1 ? un[0]!.coordinate : un[i + 1]!.coordinate
      if (mathSign(cur - before) !== mathSign(after - cur)) {
        const diffInterval: Array<number> = []
        let sameDirectionCoord: number
        if (mathSign(after - cur) === mathSign(range[1] - range[0])) {
          sameDirectionCoord = after
          const curInRange = cur + range[1] - range[0]
          diffInterval[0] = Math.min(curInRange, (curInRange + before) / 2)
          diffInterval[1] = Math.max(curInRange, (curInRange + before) / 2)
        } else {
          sameDirectionCoord = before
          const afterInRange = after + range[1] - range[0]
          diffInterval[0] = Math.min(cur, (afterInRange + cur) / 2)
          diffInterval[1] = Math.max(cur, (afterInRange + cur) / 2)
        }
        const sameInterval = [Math.min(cur, (sameDirectionCoord + cur) / 2), Math.max(cur, (sameDirectionCoord + cur) / 2)]
        if ((coordinate > sameInterval[0]! && coordinate <= sameInterval[1]!) || (coordinate >= diffInterval[0]! && coordinate <= diffInterval[1]!)) {
          index = un[i]!.index!
          break
        }
      } else {
        const minValue = Math.min(before, after)
        const maxValue = Math.max(before, after)
        if (coordinate > (minValue + cur) / 2 && coordinate <= (maxValue + cur) / 2) {
          index = un[i]!.index!
          break
        }
      }
    }
  } else {
    for (let i = 0; i < len; i++) {
      if (
        (i === 0 && coordinate <= (ticks[i]!.coordinate + ticks[i + 1]!.coordinate) / 2) ||
        (i > 0 && i < len - 1 && coordinate > (ticks[i]!.coordinate + ticks[i - 1]!.coordinate) / 2 && coordinate <= (ticks[i]!.coordinate + ticks[i + 1]!.coordinate) / 2) ||
        (i === len - 1 && coordinate > (ticks[i]!.coordinate + ticks[i - 1]!.coordinate) / 2)
      ) {
        index = ticks[i]!.index ?? i
        break
      }
    }
  }
  return index
}

export interface TooltipData {
  activeTooltipIndex: number
  activeLabel: Any
  activePayload: Array<Any> | null
  activeCoordinate: { x: number; y: number; [k: string]: Any }
  /** Pie and radial bar item tooltips: the hovered sector. */
  activeItem?: Any
}

/** `getMouseInfo`: the tooltip data for a mouse position in chart pixels, or `null` outside the plot area. */
export const getTooltipData = (state: ChartState, chartX: number, chartY: number): TooltipData | null => {
  if (state.polar) return getPolarTooltipData(state, chartX, chartY)
  const { offset } = state
  const layout = state.props.layout
  const inRange =
    chartX >= offset.left && chartX <= offset.left + offset.width && chartY >= offset.top && chartY <= offset.top + offset.height
  if (!inRange) return null
  const pos = layout === "horizontal" ? chartX : chartY
  const ticks = state.orderedTooltipTicks
  const activeIndex = calculateActiveTickIndex(pos, ticks)
  if (activeIndex >= 0 && state.tooltipTicks) {
    const activeLabel = state.tooltipTicks[activeIndex] && state.tooltipTicks[activeIndex]!.value
    const activePayload = getTooltipContent(state, activeIndex, activeLabel)
    const entry = ticks.find((tick) => tick && tick.index === activeIndex)
    const activeCoordinate = entry
      ? layout === "horizontal"
        ? { x: entry.coordinate, y: chartY }
        : { x: chartX, y: entry.coordinate }
      : { x: 0, y: 0 }
    return { activeTooltipIndex: activeIndex, activeLabel, activePayload, activeCoordinate }
  }
  return null
}

/** The tooltip data of a tick index, for a keyboard or a `defaultIndex`. */
export const getTooltipDataAtIndex = (state: ChartState, index: number, chartY?: number): TooltipData | null => {
  const tick = state.tooltipTicks[index]
  if (!tick || state.polar) return null
  const layout = state.props.layout
  const activeLabel = tick.value
  const dependent = chartY ?? (state.offset.top + state.height) / 2
  return {
    activeTooltipIndex: index,
    activeLabel,
    activePayload: getTooltipContent(state, index, activeLabel),
    activeCoordinate: layout === "horizontal" ? { x: tick.coordinate, y: dependent } : { x: dependent, y: tick.coordinate }
  }
}

// -----------------------------------------------------------------------------
// Legend payload
// -----------------------------------------------------------------------------

export const getLegendPayload = (state: ChartState): Array<Any> => {
  const legend = state.children.find((c) => c.$ === "Legend")
  if (!legend) return []
  const legendProps: Any = { ...LEGEND_DEFAULTS, ...stripUndefined(legend.props) }
  if (legendProps.payload) return legendProps.payload
  if (state.chartName === "PieChart" || state.chartName === "RadialBarChart") {
    return state.formattedItems.flatMap(({ item, props }) =>
      (props.sectors || props.data || []).map((entry: Any) => ({
        type: legendProps.iconType || item.props.legendType,
        value: entry.name,
        color: entry.fill,
        payload: entry
      }))
    )
  }
  // A hidden bar has no layout, so no formatted item, but recharts still lists it (inactive) in the legend.
  const listed = new Set(state.formattedItems.map(({ item }) => item))
  const items: ReadonlyArray<Item> =
    state.polar === null && state.graphicalItems.length
      ? state.graphicalItems.filter((item: Item) => listed.has(item) || item.props.hide)
      : state.formattedItems.map(({ item }) => item)
  const raw = items.map((item) => {
    const { dataKey, name, legendType, hide } = item.props
    return {
      inactive: hide,
      dataKey,
      type: legendProps.iconType || legendType || "square",
      color: getMainColorOfGraphicItem(item),
      value: name || dataKey,
      payload: item.props
    }
  })
  return raw
}

/**
 * Polar charts: pie, radar and radial bar. A port of recharts' `PolarUtils`,
 * `Pie`, `Radar` and `RadialBar` `getComposedData`, and the polar parts of
 * `generateCategoricalChart`, kept function by function.
 */
import type { ChartElement } from "./types.ts"
import {
  type Axis,
  type AxisMap,
  type BarPosition,
  calculateActiveTickIndex,
  calculateOffset,
  CHART_DEFAULTS,
  checkDomainOfScale,
  type ChartState,
  type FormattedItem,
  getAxisMapByAxes,
  getAxisMapByItems,
  getBandSizeOfAxis,
  getBarPosition,
  getBarSizeList,
  getBaseValueOfBar,
  getCateCoordinateOfBar,
  getDisplayedData,
  getStackedDataOfItem,
  getStackGroupsByAxisId,
  getTicksOfAxis,
  getTicksOfScale,
  getTooltipContent,
  getTooltipItem,
  ANGLE_AXIS_DEFAULTS,
  RADIUS_AXIS_DEFAULTS,
  type Item,
  itemOf,
  type LegendBox,
  type Offset,
  parseScale,
  POLAR_CHART_DEFAULTS,
  stripUndefined,
  type TooltipData,
  truncateByDomain
} from "./compute.ts"
import { getPercentValue, getValueByDataKey, isNil, isNumber, mathSign } from "./numeric.ts"
import { pickSvgProps } from "./shapes.ts"

type Any = any

// -----------------------------------------------------------------------------
// PolarUtils
// -----------------------------------------------------------------------------

export const RADIAN = Math.PI / 180

export const polarToCartesian = (cx: number, cy: number, radius: number, angle: number) => ({
  x: cx + Math.cos(-RADIAN * angle) * radius,
  y: cy + Math.sin(-RADIAN * angle) * radius
})

export const getMaxRadius = (width: number, height: number, offset: Any = { top: 0, right: 0, bottom: 0, left: 0 }) =>
  Math.min(Math.abs(width - (offset.left || 0) - (offset.right || 0)), Math.abs(height - (offset.top || 0) - (offset.bottom || 0))) / 2

const distanceBetweenPoints = (point: { x: number; y: number }, other: { x: number; y: number }) =>
  Math.sqrt(Math.pow(point.x - other.x, 2) + Math.pow(point.y - other.y, 2))

const getAngleOfPoint = ({ x, y }: { x: number; y: number }, { cx, cy }: { cx: number; cy: number }) => {
  const radius = distanceBetweenPoints({ x, y }, { x: cx, y: cy })
  if (radius <= 0) return { radius, angle: undefined as number | undefined }
  const cos = (x - cx) / radius
  let angleInRadian = Math.acos(cos)
  if (y > cy) angleInRadian = 2 * Math.PI - angleInRadian
  return { radius, angle: (angleInRadian * 180) / Math.PI }
}

const formatAngleOfSector = ({ startAngle, endAngle }: { startAngle: number; endAngle: number }) => {
  const startCnt = Math.floor(startAngle / 360)
  const endCnt = Math.floor(endAngle / 360)
  const min = Math.min(startCnt, endCnt)
  return { startAngle: startAngle - min * 360, endAngle: endAngle - min * 360 }
}

const reverseFormatAngleOfSector = (angle: number, { startAngle, endAngle }: { startAngle: number; endAngle: number }) => {
  const startCnt = Math.floor(startAngle / 360)
  const endCnt = Math.floor(endAngle / 360)
  return angle + Math.min(startCnt, endCnt) * 360
}

/** `false` outside the radii, `null` outside the angles, `true` at the center, else the sector with the point's `radius` and `angle`. */
export const inRangeOfSector = ({ x, y }: { x: number; y: number }, sector: Any): Any => {
  const { radius, angle } = getAngleOfPoint({ x, y }, sector)
  const { innerRadius, outerRadius } = sector
  if (radius < innerRadius || radius > outerRadius) return false
  if (radius === 0) return true
  const { startAngle, endAngle } = formatAngleOfSector(sector)
  let formatAngle = angle!
  let inRange: boolean
  if (startAngle <= endAngle) {
    while (formatAngle > endAngle) formatAngle -= 360
    while (formatAngle < startAngle) formatAngle += 360
    inRange = formatAngle >= startAngle && formatAngle <= endAngle
  } else {
    while (formatAngle > startAngle) formatAngle -= 360
    while (formatAngle < endAngle) formatAngle += 360
    inRange = formatAngle >= endAngle && formatAngle <= startAngle
  }
  if (inRange) return { ...sector, radius, angle: reverseFormatAngleOfSector(formatAngle, sector) }
  return null
}

/** `formatAxisMap` of `PolarUtils`: scales, ranges and ticks of the angle and radius axes. */
const formatPolarAxisMap = (props: Any, axisMap: AxisMap, offset: Offset, axisType: string, chartName: string): AxisMap => {
  const { width, height } = props
  let { startAngle, endAngle } = props
  const cx = getPercentValue(props.cx, width, width / 2)
  const cy = getPercentValue(props.cy, height, height / 2)
  const maxRadius = getMaxRadius(width, height, offset)
  const innerRadius = getPercentValue(props.innerRadius, maxRadius, 0)
  const outerRadius = getPercentValue(props.outerRadius, maxRadius, maxRadius * 0.8)
  const out: AxisMap = {}
  for (const id of Object.keys(axisMap)) {
    const axis = axisMap[id]!
    const { domain, reversed } = axis
    let rng: Array<number>
    if (isNil(axis.range)) {
      rng = axisType === "angleAxis" ? [startAngle, endAngle] : [innerRadius, outerRadius]
      if (reversed) rng = [rng[1]!, rng[0]!]
    } else {
      rng = axis.range
      startAngle = rng[0]!
      endAngle = rng[1]!
    }
    const { scale, realScaleType } = parseScale(axis, chartName, false)
    scale.domain(domain).range(rng)
    checkDomainOfScale(scale)
    const ticks = getTicksOfScale(scale, { ...axis, realScaleType })
    out[id] = {
      ...axis,
      ...ticks,
      range: rng,
      radius: outerRadius,
      realScaleType,
      scale,
      cx,
      cy,
      innerRadius,
      outerRadius,
      startAngle,
      endAngle
    }
  }
  return out
}

// -----------------------------------------------------------------------------
// Pie
// -----------------------------------------------------------------------------

const getRealPieData = (itemProps: Any, itemEl: ChartElement): Array<Any> => {
  const { data } = itemProps
  const presentation = pickSvgProps(itemProps)
  const cells = itemEl.children.filter((c) => c.$ === "Cell")
  if (data && data.length) {
    return data.map((entry: Any, index: number) => ({ payload: entry, ...presentation, ...entry, ...(cells[index] ? cells[index]!.props : {}) }))
  }
  if (cells.length) return cells.map((cell) => ({ ...presentation, ...cell.props }))
  return []
}

const parseCoordinateOfPie = (itemProps: Any, offset: Offset) => {
  const { top, left, width, height } = offset
  const maxPieRadius = getMaxRadius(width, height)
  const cx = left + getPercentValue(itemProps.cx, width, width / 2)
  const cy = top + getPercentValue(itemProps.cy, height, height / 2)
  const innerRadius = getPercentValue(itemProps.innerRadius, maxPieRadius, 0)
  const outerRadius = getPercentValue(itemProps.outerRadius, maxPieRadius, maxPieRadius * 0.8)
  const maxRadius = itemProps.maxRadius || Math.sqrt(width * width + height * height) / 2
  return { cx, cy, innerRadius, outerRadius, maxRadius }
}

const composePie = ({ item, offset }: { item: Item; offset: Offset }) => {
  const itemProps = item.props
  const pieData = getRealPieData(itemProps, item.el)
  if (!pieData.length) return null
  const { cornerRadius, startAngle, endAngle, paddingAngle, dataKey, nameKey, valueKey, tooltipType } = itemProps
  const minAngle = Math.abs(itemProps.minAngle)
  const coordinate = parseCoordinateOfPie(itemProps, offset)
  const sign = mathSign(endAngle - startAngle)
  const deltaAngle = sign * Math.min(Math.abs(endAngle - startAngle), 360)
  const absDeltaAngle = Math.abs(deltaAngle)
  const realDataKey = isNil(dataKey) && isNil(valueKey) ? "value" : isNil(dataKey) ? valueKey : dataKey
  const notZeroItemCount = pieData.filter((entry) => getValueByDataKey(entry, realDataKey, 0) !== 0).length
  const totalPaddingAngle = (absDeltaAngle >= 360 ? notZeroItemCount : notZeroItemCount - 1) * paddingAngle
  const realTotalAngle = absDeltaAngle - notZeroItemCount * minAngle - totalPaddingAngle
  const sum = pieData.reduce((result, entry) => {
    const val = getValueByDataKey(entry, realDataKey, 0)
    return result + (isNumber(val) ? val : 0)
  }, 0)
  let sectors: Array<Any> | undefined
  if (sum > 0) {
    let prev: Any
    sectors = pieData.map((entry, i) => {
      const val = getValueByDataKey(entry, realDataKey, 0)
      const name = getValueByDataKey(entry, nameKey, i)
      const percent = (isNumber(val) ? val : 0) / sum
      const tempStartAngle = i ? prev.endAngle + mathSign(deltaAngle) * paddingAngle * (val !== 0 ? 1 : 0) : startAngle
      const tempEndAngle = tempStartAngle + mathSign(deltaAngle) * ((val !== 0 ? minAngle : 0) + percent * realTotalAngle)
      const midAngle = (tempStartAngle + tempEndAngle) / 2
      const middleRadius = (coordinate.innerRadius + coordinate.outerRadius) / 2
      const tooltipPayload = [{ name, value: val, payload: entry, dataKey: realDataKey, type: tooltipType }]
      const tooltipPosition = polarToCartesian(coordinate.cx, coordinate.cy, middleRadius, midAngle)
      prev = {
        percent,
        cornerRadius,
        name,
        tooltipPayload,
        midAngle,
        middleRadius,
        tooltipPosition,
        ...entry,
        ...coordinate,
        value: getValueByDataKey(entry, realDataKey),
        startAngle: tempStartAngle,
        endAngle: tempEndAngle,
        payload: entry,
        paddingAngle: mathSign(deltaAngle) * paddingAngle
      }
      return prev
    })
  }
  return { ...coordinate, sectors, data: pieData }
}

// -----------------------------------------------------------------------------
// Radar
// -----------------------------------------------------------------------------

const composeRadar = ({ radiusAxis, angleAxis, displayedData, dataKey, bandSize }: Any) => {
  const { cx, cy } = angleAxis
  let isRange = false
  const points: Array<Any> = []
  const angleBandSize = angleAxis.type !== "number" ? bandSize ?? 0 : 0
  displayedData.forEach((entry: Any, i: number) => {
    const name = getValueByDataKey(entry, angleAxis.dataKey, i)
    const value = getValueByDataKey(entry, dataKey)
    const angle = angleAxis.scale(name) + angleBandSize
    const pointValue = Array.isArray(value) ? value[value.length - 1] : value
    const radius = isNil(pointValue) ? undefined : radiusAxis.scale(pointValue)
    if (Array.isArray(value) && value.length >= 2) isRange = true
    points.push({ ...polarToCartesian(cx, cy, radius as number, angle), name, value, cx, cy, radius, angle, payload: entry })
  })
  const baseLinePoints: Array<Any> = []
  if (isRange) {
    points.forEach((point) => {
      if (Array.isArray(point.value)) {
        const baseValue = point.value[0]
        const radius = isNil(baseValue) ? undefined : radiusAxis.scale(baseValue)
        baseLinePoints.push({ ...point, radius, ...polarToCartesian(cx, cy, radius, point.angle) })
      } else {
        baseLinePoints.push(point)
      }
    })
  }
  return { points, isRange, baseLinePoints }
}

// -----------------------------------------------------------------------------
// RadialBar
// -----------------------------------------------------------------------------

const composeRadialBar = ({
  item,
  props,
  radiusAxis,
  radiusAxisTicks,
  angleAxis,
  angleAxisTicks,
  displayedData,
  dataKey,
  stackedData,
  barPosition,
  bandSize,
  dataStartIndex
}: Any) => {
  const pos = (barPosition as Array<BarPosition> | null)?.find((p) => p.item === item)?.position
  if (!pos) return null
  const { cx, cy } = angleAxis
  const layout = props.layout
  const { minPointSize } = item.props
  const cells = (item.el.children as ReadonlyArray<ChartElement>).filter((c) => c.$ === "Cell")
  const numericAxis = layout === "radial" ? angleAxis : radiusAxis
  const stackedDomain = stackedData ? numericAxis.scale.domain() : null
  const baseValue = getBaseValueOfBar(numericAxis)
  const sectors = displayedData.map((entry: Any, index: number) => {
    let value: Any
    let innerRadius: number
    let outerRadius: number
    let startAngle: number
    let endAngle: number
    let backgroundSector: Any
    if (stackedData) {
      value = truncateByDomain(stackedData[dataStartIndex + index], stackedDomain)
    } else {
      value = getValueByDataKey(entry, dataKey)
      if (!Array.isArray(value)) value = [baseValue, value]
    }
    if (layout === "radial") {
      innerRadius = getCateCoordinateOfBar({ axis: radiusAxis, ticks: radiusAxisTicks, bandSize, offset: pos.offset, entry, index })!
      endAngle = angleAxis.scale(value[1])
      startAngle = angleAxis.scale(value[0])
      outerRadius = innerRadius + pos.size
      const deltaAngle = endAngle - startAngle
      if (Math.abs(minPointSize) > 0 && Math.abs(deltaAngle) < Math.abs(minPointSize)) {
        endAngle += mathSign(deltaAngle || minPointSize) * (Math.abs(minPointSize) - Math.abs(deltaAngle))
      }
      backgroundSector = { background: { cx, cy, innerRadius, outerRadius, startAngle: props.startAngle, endAngle: props.endAngle } }
    } else {
      innerRadius = radiusAxis.scale(value[0])
      outerRadius = radiusAxis.scale(value[1])
      startAngle = getCateCoordinateOfBar({ axis: angleAxis, ticks: angleAxisTicks, bandSize, offset: pos.offset, entry, index })!
      endAngle = startAngle + pos.size
      const deltaRadius = outerRadius - innerRadius
      if (Math.abs(minPointSize) > 0 && Math.abs(deltaRadius) < Math.abs(minPointSize)) {
        outerRadius += mathSign(deltaRadius || minPointSize) * (Math.abs(minPointSize) - Math.abs(deltaRadius))
      }
    }
    return {
      ...entry,
      ...backgroundSector,
      payload: entry,
      value: stackedData ? value : value[1],
      cx,
      cy,
      innerRadius,
      outerRadius,
      startAngle,
      endAngle,
      ...(cells[index] ? cells[index]!.props : {}),
      tooltipPayload: [getTooltipItem(item, entry)],
      tooltipPosition: polarToCartesian(cx, cy, (innerRadius + outerRadius) / 2, (startAngle + endAngle) / 2)
    }
  })
  return { data: sectors, layout }
}

// -----------------------------------------------------------------------------
// The chart state
// -----------------------------------------------------------------------------

const firstOf = (map: Record<string, Any>) => map[Object.keys(map)[0] ?? ""]

export const computePolar = (chart: ChartElement, width: number, height: number, legendBBox: LegendBox | null): ChartState => {
  const chartName = chart.$
  const props: Any = { ...CHART_DEFAULTS, ...POLAR_CHART_DEFAULTS[chartName], ...stripUndefined(chart.props), width, height }
  const children = chart.children
  const data = props.data as ReadonlyArray<Any> | undefined
  const dataStartIndex = 0
  const dataEndIndex = data && data.length !== 0 ? data.length - 1 : 0
  const layout: "centric" | "radial" = props.layout
  const numericAxisName = layout === "centric" ? "radiusAxis" : "angleAxis"
  const cateAxisName = layout === "centric" ? "angleAxis" : "radiusAxis"
  const kind = chartName === "PieChart" ? "Pie" : chartName === "RadarChart" ? "Radar" : "RadialBar"
  const graphicalItems = children.filter((c) => c.$ === kind).map(itemOf)
  const stackGroups = getStackGroupsByAxisId(
    data as ReadonlyArray<Any>,
    graphicalItems,
    `${numericAxisName}Id`,
    `${cateAxisName}Id`,
    props.stackOffset,
    props.reverseStackOrder
  )
  const legend = children.find((c) => c.$ === "Legend")

  // A pie reads no axis; the other two charts keep the scales of their axes.
  const rawMaps: Record<string, AxisMap> = { angleAxis: {}, radiusAxis: {} }
  if (kind !== "Pie") {
    for (const axisType of ["angleAxis", "radiusAxis"] as const) {
      const axisIdKey = `${axisType}Id`
      const axes = children.filter((c) => c.$ === (axisType === "angleAxis" ? "PolarAngleAxis" : "PolarRadiusAxis"))
      const stacks = axisType === numericAxisName ? stackGroups : (false as Any)
      if (axes.length) {
        rawMaps[axisType] = getAxisMapByAxes(props, { axes, graphicalItems, axisType, axisIdKey, stackGroups: stacks, dataStartIndex, dataEndIndex })
      } else if (graphicalItems.length) {
        rawMaps[axisType] = getAxisMapByItems(props, {
          graphicalItems,
          defaults: axisType === "angleAxis" ? ANGLE_AXIS_DEFAULTS : RADIUS_AXIS_DEFAULTS,
          axisType,
          axisIdKey,
          stackGroups: stacks,
          dataStartIndex,
          dataEndIndex
        })
      }
    }
  }
  const offset = calculateOffset({ props, xAxisMap: {}, yAxisMap: {}, legend }, legendBBox)
  const angleAxisMap = formatPolarAxisMap(props, rawMaps.angleAxis!, offset, "angleAxis", chartName)
  const radiusAxisMap = formatPolarAxisMap(props, rawMaps.radiusAxis!, offset, "radiusAxis", chartName)
  const cateAxisMap = cateAxisName === "angleAxis" ? angleAxisMap : radiusAxisMap
  const tooltipAxis = firstOf(cateAxisMap) ?? null
  const tooltipTicks = getTicksOfAxis(tooltipAxis, false, true) ?? []
  const orderedTooltipTicks = tooltipTicks.slice().sort((a, b) => a.coordinate - b.coordinate)
  const tooltipAxisBandSize = getBandSizeOfAxis(tooltipAxis, tooltipTicks)

  const formattedItems: Array<FormattedItem> = []
  graphicalItems.forEach((item, index) => {
    const displayedData = getDisplayedData(data, [item], dataStartIndex, dataEndIndex)
    let composed: Any
    let axes: Any = {}
    if (item.kind === "Pie") {
      composed = composePie({ item, offset })
    } else {
      const angleAxis = angleAxisMap[String(item.props.angleAxisId ?? 0)]
      const radiusAxis = radiusAxisMap[String(item.props.radiusAxisId ?? 0)]
      const angleAxisTicks = getTicksOfAxis(angleAxis)
      const radiusAxisTicks = getTicksOfAxis(radiusAxis)
      const cateAxis = cateAxisName === "angleAxis" ? angleAxis : radiusAxis
      const cateTicks = cateAxisName === "angleAxis" ? angleAxisTicks : radiusAxisTicks
      const numericAxisId = String(item.props[`${numericAxisName}Id`] ?? 0)
      const cateAxisId = String(item.props[`${cateAxisName}Id`] ?? 0)
      const stackedData =
        stackGroups[numericAxisId] && stackGroups[numericAxisId]!.hasStack
          ? getStackedDataOfItem(item, stackGroups[numericAxisId]!.stackGroups)
          : null
      const bandSize = getBandSizeOfAxis(cateAxis, cateTicks) as number
      axes = { angleAxis, radiusAxis }
      if (item.kind === "Radar") {
        composed = composeRadar({ radiusAxis, angleAxis, displayedData, dataKey: item.props.dataKey, bandSize })
      } else {
        const sizeList = getBarSizeList({ barSize: props.barSize, stackGroups, totalSize: undefined as unknown as number })
        const maxBarSize = isNil(item.props.maxBarSize) ? props.maxBarSize : item.props.maxBarSize
        const barBandSize = (getBandSizeOfAxis(cateAxis, cateTicks, true) ?? maxBarSize) ?? 0
        let barPosition = getBarPosition({
          barGap: props.barGap,
          barCategoryGap: props.barCategoryGap,
          bandSize: barBandSize !== bandSize ? barBandSize : bandSize,
          sizeList: sizeList[cateAxisId],
          maxBarSize
        })
        if (barPosition && barBandSize !== bandSize) {
          barPosition = barPosition.map((pos) => ({ ...pos, position: { ...pos.position, offset: pos.position.offset - barBandSize / 2 } }))
        }
        composed = composeRadialBar({
          item,
          props,
          radiusAxis,
          radiusAxisTicks,
          angleAxis,
          angleAxisTicks,
          displayedData,
          dataKey: item.props.dataKey,
          stackedData,
          barPosition,
          bandSize,
          dataStartIndex
        })
      }
    }
    if (composed) {
      formattedItems.push({ item, key: `item-${index}`, childIndex: children.indexOf(item.el), props: { ...composed, ...axes } })
    }
  })

  const tooltipEl = children.find((c) => c.$ === "Tooltip")
  const allowed = chartName === "PieChart" ? ["item"] : chartName === "RadialBarChart" ? ["axis", "item"] : ["axis"]
  const fallback = chartName === "PieChart" ? "item" : "axis"
  let tooltipEventType: "axis" | "item" = fallback
  if (tooltipEl && typeof tooltipEl.props.shared === "boolean") {
    const wanted = tooltipEl.props.shared ? "axis" : "item"
    tooltipEventType = allowed.includes(wanted) ? wanted : fallback
  }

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
    xAxisMap: {},
    yAxisMap: {},
    tooltipTicks,
    orderedTooltipTicks,
    tooltipAxis: (tooltipAxis ?? {}) as Axis,
    tooltipAxisBandSize,
    dataStartIndex,
    dataEndIndex,
    polar: { layout, tooltipEventType, angleAxisMap, radiusAxisMap }
  }
}

// -----------------------------------------------------------------------------
// Tooltip data
// -----------------------------------------------------------------------------

/** Pie and radial bar sectors in draw order, with the item that owns them. */
export const sectorsOf = (state: ChartState): Array<{ fi: FormattedItem; index: number; sector: Any }> =>
  state.formattedItems.flatMap((fi) => {
    const list: ReadonlyArray<Any> = fi.props.sectors ?? fi.props.data ?? []
    return fi.item.kind === "Pie" || fi.item.kind === "RadialBar" ? list.map((sector, index) => ({ fi, index, sector })) : []
  })

/** A pointer position in chart pixels to tooltip data: the sector under it (item tooltips) or the axis tick (axis tooltips). */
export const getPolarTooltipData = (state: ChartState, chartX: number, chartY: number): TooltipData | null => {
  const polar = state.polar!
  if (polar.tooltipEventType === "item") {
    for (const { sector } of sectorsOf(state)) {
      if (!sector || (sector.startAngle === 0 && sector.endAngle === 0 && state.chartName === "PieChart")) continue
      if (inRangeOfSector({ x: chartX, y: chartY }, sector)) {
        return {
          activeTooltipIndex: -1,
          activeLabel: undefined,
          activePayload: sector.tooltipPayload,
          activeCoordinate: sector.tooltipPosition || { x: sector.cx, y: sector.cy },
          activeItem: sector
        }
      }
    }
    return null
  }
  const angleAxis = firstOf(polar.angleAxisMap)
  if (!angleAxis || !firstOf(polar.radiusAxisMap)) return null
  const rangeObj = inRangeOfSector({ x: chartX, y: chartY }, angleAxis)
  if (!rangeObj || rangeObj === true) return null
  const pos = polar.layout === "centric" ? rangeObj.angle : rangeObj.radius
  const ticks = state.orderedTooltipTicks
  const activeIndex = calculateActiveTickIndex(pos, ticks, state.tooltipTicks, state.tooltipAxis)
  if (activeIndex < 0 || !state.tooltipTicks) return null
  const activeLabel = state.tooltipTicks[activeIndex] && state.tooltipTicks[activeIndex]!.value
  const activePayload = getTooltipContent(state, activeIndex, activeLabel)
  const entry = ticks.find((tick) => tick && tick.index === activeIndex)
  let activeCoordinate: Any = { x: 0, y: 0 }
  if (entry) {
    if (polar.layout === "centric") {
      const angle = entry.coordinate
      const radius = rangeObj.radius
      activeCoordinate = { ...rangeObj, ...polarToCartesian(rangeObj.cx, rangeObj.cy, radius, angle), angle, radius }
    } else {
      const radius = entry.coordinate
      const angle = rangeObj.angle
      activeCoordinate = { ...rangeObj, ...polarToCartesian(rangeObj.cx, rangeObj.cy, radius, angle), angle, radius }
    }
  }
  return { activeTooltipIndex: activeIndex, activeLabel, activePayload, activeCoordinate }
}

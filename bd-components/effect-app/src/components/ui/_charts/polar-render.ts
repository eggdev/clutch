/**
 * Renders the polar parts of a chart: `PolarGrid`, `PolarAngleAxis`,
 * `PolarRadiusAxis`, `Pie`, `Radar` and `RadialBar`, with recharts' structure,
 * class names, attributes and animation.
 */
import type { ChartElement } from "./types.ts"
import {
  ANGLE_AXIS_DEFAULTS,
  type FormattedItem,
  getTicksOfAxis,
  RADIUS_AXIS_DEFAULTS,
  stripUndefined
} from "./compute.ts"
import { getValueByDataKey, interpolateNumber, isNil, isNumber } from "./numeric.ts"
import { polarToCartesian } from "./polar.ts"
import { pickSvgProps, toAttrs } from "./shapes.ts"
import {
  clsx,
  curvePath,
  dotEl,
  firstOf,
  flat,
  isEqual,
  itemStore,
  layer,
  polygonEl,
  progress,
  type RenderInput,
  renderLabelLists,
  renderLabelsByParent,
  renderText,
  resolveElement,
  sectorEl
} from "./render.ts"

type Any = any

const isSpec = (value: Any) => value && typeof value === "object" && typeof value.$ === "string" && "props" in value

const tickClassName = (tick: Any) => (!isSpec(tick) && typeof tick !== "function" && typeof tick !== "boolean" && tick ? tick.className : "")

// -----------------------------------------------------------------------------
// PolarGrid
// -----------------------------------------------------------------------------

const getPolygonPath = (radius: number, cx: number, cy: number, polarAngles: ReadonlyArray<number>) => {
  let path = ""
  polarAngles.forEach((angle, i) => {
    const point = polarToCartesian(cx, cy, radius, angle)
    path += i ? `L ${point.x},${point.y}` : `M ${point.x},${point.y}`
  })
  path += "Z"
  return path
}

export const renderPolarGrid = (input: RenderInput, el: ChartElement) => {
  const { h, state } = input
  const polar = state.polar!
  const radiusAxis = firstOf(polar.radiusAxisMap)
  const angleAxis = firstOf(polar.angleAxisMap)
  if (!angleAxis) return null
  const { cx, cy, innerRadius, outerRadius } = angleAxis
  const { polarAngles: userAngles, polarRadius: userRadius } = el.props
  const polarAngles: ReadonlyArray<number> = Array.isArray(userAngles)
    ? userAngles
    : (getTicksOfAxis(angleAxis, true) ?? []).map((entry) => entry.coordinate)
  const polarRadius: ReadonlyArray<number> = Array.isArray(userRadius)
    ? userRadius
    : (getTicksOfAxis(radiusAxis, true) ?? []).map((entry) => entry.coordinate)
  const { gridType = "polygon", radialLines = true, ...rest }: Any = { ...el.props, polarAngles, polarRadius, cx, cy, innerRadius, outerRadius }
  if (outerRadius <= 0) return null
  const common: Any = { cx, cy, innerRadius, outerRadius, gridType, radialLines, ...rest }

  const angles =
    polarAngles.length && radialLines
      ? h.g.attrs({ class: "recharts-polar-grid-angle" }).children(
        polarAngles.map((entry) => {
          const start = polarToCartesian(cx, cy, innerRadius, entry)
          const end = polarToCartesian(cx, cy, outerRadius, entry)
          return h.line.attrs({
            ...toAttrs({ stroke: "#ccc", ...pickSvgProps(common) }),
            x1: String(start.x),
            y1: String(start.y),
            x2: String(end.x),
            y2: String(end.y)
          })
        })
      )
      : null

  const concentric =
    polarRadius.length
      ? h.g.attrs({ class: "recharts-polar-grid-concentric" }).children(
        polarRadius.map((radius, index) => {
          const props: Any = { ...common, radius, index }
          const shared = { stroke: "#ccc", ...pickSvgProps(props), fill: "none" }
          if (gridType === "circle") {
            return h.circle.attrs({
              ...toAttrs(shared),
              class: clsx("recharts-polar-grid-concentric-circle", props.className),
              cx: String(cx),
              cy: String(cy),
              r: String(radius)
            })
          }
          return h.path.attrs({
            ...toAttrs(shared),
            class: clsx("recharts-polar-grid-concentric-polygon", props.className),
            d: getPolygonPath(radius, cx, cy, polarAngles)
          })
        })
      )
      : null

  return h.g.attrs({ class: "recharts-polar-grid" }).children(angles, concentric)
}

// -----------------------------------------------------------------------------
// PolarAngleAxis
// -----------------------------------------------------------------------------

const EPS = 1e-5

const renderTickItem = (h: Any, option: Any, props: Any, value: unknown, className: string) => {
  if (isSpec(option)) return resolveElement(h, { ...option, props: { ...props, ...option.props } })
  if (typeof option === "function") return resolveElement(h, option({ ...props, h }))
  return renderText(h, { ...props, className }, value)
}

export const renderPolarAngleAxis = (input: RenderInput, el: ChartElement) => {
  const { h, state } = input
  const axisOption = state.polar!.angleAxisMap[String(el.props.angleAxisId ?? 0)]
  if (!axisOption) return null
  const ticks = getTicksOfAxis(axisOption, true)
  const props: Any = {
    ...ANGLE_AXIS_DEFAULTS,
    ...stripUndefined(el.props),
    ...axisOption,
    className: clsx("angleAxis", axisOption.className),
    ticks
  }
  const { cx, cy, radius, axisLine, axisLineType, tick, tickLine, tickFormatter, stroke, orientation, tickSize } = props
  if (radius <= 0 || !ticks || !ticks.length) return null
  const axisProps = pickSvgProps(props)

  const renderAxisLine = () => {
    const lineProps = { ...axisProps, fill: "none", ...pickSvgProps(axisLine) }
    if (axisLineType === "circle") return dotEl(h, { className: "recharts-polar-angle-axis-line", ...lineProps, cx, cy, r: radius })
    const points = ticks.map((entry) => polarToCartesian(cx, cy, radius, entry.coordinate))
    return polygonEl(h, { className: "recharts-polar-angle-axis-line", ...lineProps, points })
  }

  const renderTicks = () => {
    const customTickProps = pickSvgProps(tick)
    const tickLineProps = { ...axisProps, fill: "none", ...pickSvgProps(tickLine) }
    const tickLineSize = tickSize || 8
    const items = ticks.map((entry, i) => {
      const p1 = polarToCartesian(cx, cy, radius, entry.coordinate)
      const p2 = polarToCartesian(cx, cy, radius + (orientation === "inner" ? -1 : 1) * tickLineSize, entry.coordinate)
      const lineCoord = { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }
      const cos = Math.cos(-entry.coordinate * (Math.PI / 180))
      let textAnchor: string
      if (cos > EPS) textAnchor = orientation === "outer" ? "start" : "end"
      else if (cos < -EPS) textAnchor = orientation === "outer" ? "end" : "start"
      else textAnchor = "middle"
      const tickProps = {
        textAnchor,
        ...axisProps,
        stroke: "none",
        fill: stroke,
        ...customTickProps,
        index: i,
        payload: entry,
        x: lineCoord.x2,
        y: lineCoord.y2
      }
      return layer(h, clsx("recharts-polar-angle-axis-tick", tickClassName(tick))).children(
        tickLine &&
          h.line.attrs({
            class: "recharts-polar-angle-axis-tick-line",
            ...toAttrs(tickLineProps),
            ...Object.fromEntries(Object.entries(lineCoord).map(([k, v]) => [k, String(v)]))
          }),
        tick &&
          renderTickItem(h, tick, tickProps, tickFormatter ? tickFormatter(entry.value, i) : entry.value, "recharts-polar-angle-axis-tick-value")
      )
    })
    return layer(h, "recharts-polar-angle-axis-ticks").children(items)
  }

  return layer(h, clsx("recharts-polar-angle-axis", props.className)).children(axisLine && renderAxisLine(), renderTicks())
}

// -----------------------------------------------------------------------------
// PolarRadiusAxis
// -----------------------------------------------------------------------------

export const renderPolarRadiusAxis = (input: RenderInput, el: ChartElement) => {
  const { h, state } = input
  const axisOption = state.polar!.radiusAxisMap[String(el.props.radiusAxisId ?? 0)]
  if (!axisOption) return null
  const ticks = getTicksOfAxis(axisOption, true)
  const props: Any = {
    ...RADIUS_AXIS_DEFAULTS,
    ...stripUndefined(el.props),
    ...axisOption,
    className: clsx("radiusAxis", axisOption.className),
    ticks
  }
  const { cx, cy, angle, axisLine, tick, tickFormatter, stroke, orientation } = props
  if (!ticks || !ticks.length) return null

  const renderAxisLine = () => {
    const { cx: _cx, cy: _cy, angle: _angle, ticks: _ticks, axisLine: _axisLine, ...others } = props
    void _cx
    void _cy
    void _angle
    void _ticks
    void _axisLine
    const extent = ticks.reduce((result, entry) => [Math.min(result[0]!, entry.coordinate), Math.max(result[1]!, entry.coordinate)], [Infinity, -Infinity])
    const point0 = polarToCartesian(cx, cy, extent[0]!, angle)
    const point1 = polarToCartesian(cx, cy, extent[1]!, angle)
    const lineProps = {
      ...pickSvgProps(others),
      fill: "none",
      ...pickSvgProps(axisLine),
      x1: point0.x,
      y1: point0.y,
      x2: point1.x,
      y2: point1.y
    }
    return h.line.attrs({ class: "recharts-polar-radius-axis-line", ...toAttrs(lineProps) })
  }

  const renderTicks = () => {
    const { ticks: _ticks, tick: _tick, angle: _angle, tickFormatter: _tickFormatter, stroke: _stroke, ...others } = props
    void _ticks
    void _tick
    void _angle
    void _tickFormatter
    void _stroke
    const textAnchor = orientation === "left" ? "end" : orientation === "right" ? "start" : "middle"
    const axisProps = pickSvgProps(others)
    const customTickProps = pickSvgProps(tick)
    const items = ticks.map((entry, i) => {
      const coord = polarToCartesian(cx, cy, entry.coordinate, angle)
      const tickProps = {
        textAnchor,
        transform: `rotate(${90 - angle}, ${coord.x}, ${coord.y})`,
        ...axisProps,
        stroke: "none",
        fill: stroke,
        ...customTickProps,
        index: i,
        ...coord,
        payload: entry
      }
      return layer(h, clsx("recharts-polar-radius-axis-tick", tickClassName(tick))).children(
        renderTickItem(h, tick, tickProps, tickFormatter ? tickFormatter(entry.value, i) : entry.value, "recharts-polar-radius-axis-tick-value")
      )
    })
    return layer(h, "recharts-polar-radius-axis-ticks").children(items)
  }

  let maxTick = ticks[0]!
  let minTick = ticks[0]!
  for (const entry of ticks) {
    if ((entry.coordinate || 0) > (maxTick.coordinate || 0)) maxTick = entry
    if ((entry.coordinate || 0) < (minTick.coordinate || 0)) minTick = entry
  }
  const viewBox = {
    cx,
    cy,
    startAngle: angle,
    endAngle: angle,
    innerRadius: minTick.coordinate || 0,
    outerRadius: maxTick.coordinate || 0
  }
  return layer(h, clsx("recharts-polar-radius-axis", props.className)).children(
    axisLine && renderAxisLine(),
    tick && renderTicks(),
    renderLabelsByParent(h, el, props, viewBox)
  )
}

// -----------------------------------------------------------------------------
// Shapes shared by Pie and RadialBar
// -----------------------------------------------------------------------------

/** `Shape` of recharts' `ActiveShapeUtils` for sectors. */
const sectorShape = (h: Any, props: Any, option: Any, isActive: boolean, transform?: (option: Any, props: Any) => Any) => {
  let shape: Any
  if (isSpec(option)) {
    shape = resolveElement(h, { ...option, props: { ...props, ...option.props } })
  } else if (typeof option === "function") {
    shape = resolveElement(h, option({ ...props, h }))
  } else if (option && typeof option === "object") {
    shape = sectorEl(h, transform ? transform(option, props) : { ...props, ...option })
  } else {
    shape = sectorEl(h, props)
  }
  return isActive ? layer(h, "recharts-active-shape").children(shape) : shape
}

// -----------------------------------------------------------------------------
// Pie
// -----------------------------------------------------------------------------

const textAnchorOf = (x: number, cx: number) => (x > cx ? "start" : x < cx ? "end" : "middle")

export const renderPie = (input: RenderInput, fi: FormattedItem): Any => {
  const { h, uid, store, tooltip } = input
  const el = fi.item.el
  const props: Any = { ...fi.item.props, ...fi.props, animationId: input.animationId }
  const { hide, sectors, className, label, cx, cy, innerRadius, outerRadius, isAnimationActive } = props
  if (hide || !sectors || !sectors.length || !isNumber(cx) || !isNumber(cy) || !isNumber(innerRadius) || !isNumber(outerRadius)) return null

  // `getDerivedStateFromProps`
  const s = itemStore(store, `pie-${fi.item.index}`, true)
  if (s.animationId === undefined) {
    s.animationId = props.animationId
    s.curData = sectors
    s.finished = true
  } else if (isAnimationActive && props.animationId !== s.animationId) {
    s.animationId = props.animationId
    s.prevData = s.curData
    s.curData = sectors
    s.finished = true
  } else if (sectors !== s.curData) {
    s.curData = sectors
    s.finished = true
  }
  const prevSectors = s.prevData
  const animating = isAnimationActive && sectors.length && (!prevSectors || !isEqual(prevSectors, sectors))
  const prog = progress(input, props)
  if (animating && prog.started && (input.elapsed as number) >= (props.animationBegin ?? 0)) s.finished = prog.ended
  const finished = s.finished !== false

  // The active sector: the `activeIndex` prop, else the hovered sector when the pie has an `activeShape`.
  let activeIndex = props.activeIndex
  if (activeIndex === undefined && props.activeShape && tooltip.active && tooltip.data && tooltip.data.activeItem) {
    const found = sectors.findIndex(
      (sector: Any) =>
        sector === tooltip.data!.activeItem ||
        (sector.startAngle === tooltip.data!.activeItem.startAngle && sector.endAngle === tooltip.data!.activeItem.endAngle)
    )
    activeIndex = found >= 0 ? found : undefined
  }
  const isActiveIndex = (i: number) => (Array.isArray(activeIndex) ? activeIndex.indexOf(i) !== -1 : i === activeIndex)
  const hasActiveIndex = Array.isArray(activeIndex) ? activeIndex.length !== 0 : activeIndex || activeIndex === 0

  const renderSectorsStatically = (list: ReadonlyArray<Any>) =>
    flat(
      list.map((entry, i) => {
        if (entry?.startAngle === 0 && entry?.endAngle === 0 && list.length !== 1) return null
        const isActive = isActiveIndex(i)
        const inactiveShape = props.inactiveShape && hasActiveIndex ? props.inactiveShape : null
        const option = isActive ? props.activeShape : inactiveShape
        const sectorProps = { ...entry, stroke: props.blendStroke ? entry.fill : entry.stroke, tabIndex: -1 }
        return layer(h, "recharts-pie-sector", { tabindex: "-1" }).children(sectorShape(h, sectorProps, option, isActive))
      })
    )

  let body: Any
  if (animating) {
    const t = prog.t
    const stepData: Array<Any> = []
    let curAngle = sectors[0].startAngle
    sectors.forEach((entry: Any, index: number) => {
      const prev = prevSectors && prevSectors[index]
      const paddingAngle = index > 0 ? (isNil(entry.paddingAngle) ? 0 : entry.paddingAngle) : 0
      if (prev) {
        const angleIp = interpolateNumber(prev.endAngle - prev.startAngle, entry.endAngle - entry.startAngle)
        const latest = { ...entry, startAngle: curAngle + paddingAngle, endAngle: curAngle + angleIp(t) + paddingAngle }
        stepData.push(latest)
        curAngle = latest.endAngle
      } else {
        const interpolatorAngle = interpolateNumber(0, entry.endAngle - entry.startAngle)
        const latest = { ...entry, startAngle: curAngle + paddingAngle, endAngle: curAngle + interpolatorAngle(t) + paddingAngle }
        stepData.push(latest)
        curAngle = latest.endAngle
      }
    })
    body = layer(h, undefined).children(renderSectorsStatically(stepData))
  } else {
    body = renderSectorsStatically(sectors)
  }

  const renderLabels = () => {
    if (isAnimationActive && !finished) return null
    const { labelLine, dataKey, valueKey } = props
    const pieProps = pickSvgProps(props)
    const customLabelProps = pickSvgProps(label)
    const customLabelLineProps = pickSvgProps(labelLine)
    const offsetRadius = (label && label.offsetRadius) || 20
    const realDataKey = isNil(dataKey) && isNil(valueKey) ? "value" : isNil(dataKey) ? valueKey : dataKey
    const labels = sectors.map((entry: Any, i: number) => {
      const midAngle = (entry.startAngle + entry.endAngle) / 2
      const endPoint = polarToCartesian(entry.cx, entry.cy, entry.outerRadius + offsetRadius, midAngle)
      const labelProps = {
        ...pieProps,
        ...entry,
        stroke: "none",
        ...customLabelProps,
        index: i,
        textAnchor: textAnchorOf(endPoint.x, entry.cx),
        ...endPoint
      }
      const lineProps = {
        ...pieProps,
        ...entry,
        fill: "none",
        stroke: entry.fill,
        ...customLabelLineProps,
        index: i,
        points: [polarToCartesian(entry.cx, entry.cy, entry.outerRadius, midAngle), endPoint]
      }
      let line: Any = null
      if (labelLine) {
        if (isSpec(labelLine)) line = resolveElement(h, { ...labelLine, props: { ...lineProps, ...labelLine.props } })
        else if (typeof labelLine === "function") line = resolveElement(h, labelLine({ ...lineProps, h }))
        else {
          line = curvePath(h, {
            ...lineProps,
            type: "linear",
            className: clsx("recharts-pie-label-line", typeof labelLine !== "boolean" ? labelLine.className : "")
          })
        }
      }
      let text: Any
      const value = getValueByDataKey(entry, realDataKey)
      if (isSpec(label)) {
        text = resolveElement(h, { ...label, props: { ...labelProps, ...label.props } })
      } else {
        let content = value
        let done = false
        if (typeof label === "function") {
          const result = label({ ...labelProps, h })
          if (result !== null && typeof result === "object") {
            text = resolveElement(h, result)
            done = true
          } else {
            content = result
          }
        }
        if (!done) {
          const optionClass = typeof label !== "boolean" && typeof label !== "function" && label ? label.className : ""
          text = renderText(h, { ...labelProps, alignmentBaseline: "middle", className: clsx("recharts-pie-label-text", optionClass) }, content)
        }
      }
      return layer(h, undefined).children(line, text)
    })
    return layer(h, "recharts-pie-labels").children(flat(labels))
  }

  return layer(h, clsx("recharts-pie", className), { tabindex: String(props.rootTabIndex) }).children(
    body,
    label && renderLabels(),
    renderLabelsByParent(h, el, props, null, false),
    (!isAnimationActive || finished) && renderLabelLists(h, el, props, sectors, { checkPropsLabel: false, uid: `${uid}-pie-${fi.item.index}` })
  )
}

// -----------------------------------------------------------------------------
// Radar
// -----------------------------------------------------------------------------

export const renderRadar = (input: RenderInput, fi: FormattedItem): Any => {
  const { h, uid, store } = input
  const el = fi.item.el
  const props: Any = { ...fi.item.props, ...fi.props, animationId: input.animationId }
  const { hide, className, points, isAnimationActive, isRange, dot, shape, baseLinePoints, connectNulls, dataKey } = props
  if (hide || !points || !points.length) return null

  const s = itemStore(store, `radar-${fi.item.index}`, false)
  if (props.animationId !== s.animationId) {
    s.animationId = props.animationId
    s.prevPoints = s.curPoints
    s.curPoints = points
  } else if (points !== s.curPoints) {
    s.curPoints = points
  }
  const prevPoints = s.prevPoints
  const animating = isAnimationActive && points.length && !isRange && (!prevPoints || !isEqual(prevPoints, points))
  const prog = progress(input, props)
  if (animating && prog.started) s.finished = prog.ended
  const finished = s.finished === true

  const renderDots = (list: ReadonlyArray<Any>) => {
    const baseProps = pickSvgProps(props)
    const customDotProps = pickSvgProps(dot)
    const dots = list.map((entry, i) => {
      const dotProps = { r: 3, ...baseProps, ...customDotProps, dataKey, cx: entry.x, cy: entry.y, index: i, payload: entry }
      if (isSpec(dot)) return resolveElement(h, { ...dot, props: { ...dotProps, ...dot.props } })
      if (typeof dot === "function") return resolveElement(h, dot({ ...dotProps, h }))
      return dotEl(h, { ...dotProps, className: clsx("recharts-radar-dot", typeof dot !== "boolean" && dot ? dot.className : "") })
    })
    return layer(h, "recharts-radar-dots").children(flat(dots))
  }

  const renderPolygonStatically = (list: ReadonlyArray<Any>) => {
    let radar: Any
    if (isSpec(shape)) radar = resolveElement(h, { ...shape, props: { ...props, points: list, ...shape.props } })
    else if (typeof shape === "function") radar = resolveElement(h, shape({ ...props, points: list, h }))
    else radar = polygonEl(h, { ...pickSvgProps(props), className: props.className, points: list, baseLinePoints: isRange ? baseLinePoints : null, connectNulls })
    return layer(h, "recharts-radar-polygon").children(radar, dot ? renderDots(list) : null)
  }

  let polygon: Any
  if (animating) {
    const t = prog.t
    const factor = prevPoints && prevPoints.length / points.length
    const stepData = points.map((entry: Any, index: number) => {
      const prev = prevPoints && prevPoints[Math.floor(index * factor)]
      if (prev) {
        return { ...entry, x: interpolateNumber(prev.x, entry.x)(t), y: interpolateNumber(prev.y, entry.y)(t) }
      }
      return { ...entry, x: interpolateNumber(entry.cx, entry.x)(t), y: interpolateNumber(entry.cy, entry.y)(t) }
    })
    polygon = renderPolygonStatically(stepData)
  } else {
    polygon = renderPolygonStatically(points)
  }

  return layer(h, clsx("recharts-radar", className)).children(
    polygon,
    (!isAnimationActive || finished) && renderLabelLists(h, el, props, points, { uid: `${uid}-radar-${fi.item.index}` })
  )
}

// -----------------------------------------------------------------------------
// RadialBar
// -----------------------------------------------------------------------------

const parseCornerRadius = (cornerRadius: Any) => (typeof cornerRadius === "string" ? parseInt(cornerRadius, 10) : cornerRadius)

const typeGuardSectorProps = (option: Any, props: Any) => ({
  ...props,
  ...option,
  cx: Number(`${props.cx || option.cx}`),
  cy: Number(`${props.cy || option.cy}`)
})

export const renderRadialBar = (input: RenderInput, fi: FormattedItem): Any => {
  const { h, uid, store } = input
  const el = fi.item.el
  const props: Any = { ...fi.item.props, ...fi.props, animationId: input.animationId }
  const { hide, data, className, background, isAnimationActive } = props
  if (hide || !data || !data.length) return null

  const s = itemStore(store, `radial-${fi.item.index}`, false)
  if (props.animationId !== s.animationId) {
    s.animationId = props.animationId
    s.prevData = s.curData
    s.curData = data
  } else if (data !== s.curData) {
    s.curData = data
  }
  const prevData = s.prevData
  const animating = isAnimationActive && data.length && (!prevData || !isEqual(prevData, data))
  const prog = progress(input, props)
  if (animating && prog.started) s.finished = prog.ended
  const finished = s.finished === true

  const renderSectorsStatically = (list: ReadonlyArray<Any>) => {
    const { shape, activeShape, activeIndex, cornerRadius, children: _children, ...others } = props
    void _children
    const baseProps = pickSvgProps(others)
    return flat(
      list.map((entry, i) => {
        const isActive = i === activeIndex
        const sectorProps = {
          ...baseProps,
          cornerRadius: parseCornerRadius(cornerRadius),
          ...entry,
          className: `recharts-radial-bar-sector ${entry.className}`,
          forceCornerRadius: others.forceCornerRadius,
          cornerIsExternal: others.cornerIsExternal
        }
        return sectorShape(h, sectorProps, isActive ? activeShape : shape, isActive, typeGuardSectorProps)
      })
    )
  }

  const renderBackground = (list: ReadonlyArray<Any>) => {
    const backgroundProps = pickSvgProps(background)
    return flat(
      list.map((entry, i) => {
        const { value: _value, background: entryBackground, ...rest } = entry
        void _value
        if (!entryBackground) return null
        const sectorProps = {
          cornerRadius: parseCornerRadius(props.cornerRadius),
          ...rest,
          fill: "#eee",
          ...entryBackground,
          ...backgroundProps,
          index: i,
          className: clsx("recharts-radial-bar-background-sector", (backgroundProps as Any).className)
        }
        return sectorShape(h, sectorProps, entryBackground, false, typeGuardSectorProps)
      })
    )
  }

  let sectorsBody: Any
  if (animating) {
    const t = prog.t
    const stepData = data.map((entry: Any, index: number) => {
      const prev = prevData && prevData[index]
      if (prev) {
        return {
          ...entry,
          startAngle: interpolateNumber(prev.startAngle, entry.startAngle)(t),
          endAngle: interpolateNumber(prev.endAngle, entry.endAngle)(t)
        }
      }
      return { ...entry, endAngle: interpolateNumber(entry.startAngle, entry.endAngle)(t) }
    })
    sectorsBody = layer(h, undefined).children(renderSectorsStatically(stepData))
  } else {
    sectorsBody = renderSectorsStatically(data)
  }

  return layer(h, clsx("recharts-area", className)).children(
    background && layer(h, "recharts-radial-bar-background").children(renderBackground(data)),
    layer(h, "recharts-radial-bar-sectors").children(sectorsBody),
    (!isAnimationActive || finished) && renderLabelLists(h, el, props, data, { uid: `${uid}-radial-${fi.item.index}` })
  )
}

/**
 * Renders a computed chart (`ChartState`) as Effect UI SVG builders with
 * recharts' structure, class names and attributes.
 */
import type { ChartElement } from "./types.ts"
import {
  CARTESIAN_AXIS_DEFAULTS,
  type ChartState,
  type FormattedItem,
  getLegendPayload,
  getMainColorOfGraphicItem,
  getTicksOfAxis,
  LEGEND_DEFAULTS,
  type TickCoord,
  type TooltipData,
  XAXIS_DEFAULTS,
  YAXIS_DEFAULTS
} from "./compute.ts"
import { renderDefaultLegendContent, renderDefaultTooltipContent, styleText, uniqPayload } from "./default-content.ts"
import { getTicks, getWordsByLines, startDyOf } from "./measure.ts"
import { easing, getPercentValue, getValueByDataKey, interpolateNumber, isNil, isNumber, isNumOrStr, isPercent, mathSign } from "./numeric.ts"
import {
  type Attrs,
  curveAttrs,
  dotAttrs,
  filterProps,
  getCurvePath,
  getRangePath,
  getSinglePolygonPath,
  pickSvgProps,
  rectangleAttrs,
  sectorAttrs,
  symbolPath,
  toAttrs
} from "./shapes.ts"
import { polarToCartesian } from "./polar.ts"
import { renderPie, renderPolarAngleAxis, renderPolarGrid, renderPolarRadiusAxis, renderRadar, renderRadialBar } from "./polar-render.ts"

type Any = any

// -----------------------------------------------------------------------------
// Per-instance store (recharts' per-component state)
// -----------------------------------------------------------------------------

export interface ItemStore {
  animationId?: string
  curPoints?: Any
  curBaseLine?: Any
  prevPoints?: Any
  prevBaseLine?: Any
  curData?: Any
  prevData?: Any
  finished?: boolean
}

export interface Store {
  readonly items: Map<string, ItemStore>
  /** The latest computed chart, for event handlers. */
  state: ChartState | null
}

export const makeStore = (): Store => ({ items: new Map(), state: null })

export const itemStore = (store: Store, key: string, initialFinished: boolean): ItemStore => {
  let s = store.items.get(key)
  if (!s) {
    s = { finished: initialFinished }
    store.items.set(key, s)
  }
  return s
}

export const isEqual = (a: Any, b: Any): boolean => {
  if (a === b) return true
  if (typeof a === "number" && typeof b === "number") return Number.isNaN(a) && Number.isNaN(b)
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  for (const k of ka) {
    if (!Object.prototype.hasOwnProperty.call(b, k) || !isEqual(a[k], b[k])) return false
  }
  return true
}

// -----------------------------------------------------------------------------
// Render input
// -----------------------------------------------------------------------------

export interface TooltipView {
  readonly active: boolean
  readonly data: TooltipData | null
  readonly dismissed: boolean
  readonly box: { readonly width: number; readonly height: number }
}

export interface RenderInput {
  readonly h: Any
  readonly uid: string
  readonly state: ChartState
  readonly config: Any
  readonly font: { readonly fontSize: string; readonly letterSpacing: string }
  /** Milliseconds since this animation started, or `null` before it starts. */
  readonly elapsed: number | null
  readonly animationId: string
  readonly tooltip: TooltipView
  readonly store: Store
  readonly legendBox: { readonly width: number; readonly height: number } | null
  /** The message of a legend item event (`click`, `enter`, `leave`) at an index of the legend entries. */
  readonly legendEvent?: ((kind: "click" | "enter" | "leave", index: number) => Any) | undefined
  /** Attaches the mounts that measure the legend and the tooltip wrappers. */
  readonly hooks: { readonly legend: (b: Any) => Any; readonly tooltip: (b: Any, active: boolean) => Any }
}

export const clsx = (...parts: Array<unknown>) => parts.filter(Boolean).join(" ")

export const strip = (o: Any) => {
  const out: Any = {}
  for (const k of Object.keys(o ?? {})) if (o[k] !== undefined) out[k] = o[k]
  return out
}

// -----------------------------------------------------------------------------
// Primitives
// -----------------------------------------------------------------------------

export const layer = (h: Any, className: string | undefined, attrs?: Attrs) =>
  h.g.attrs({ class: clsx("recharts-layer", className), ...attrs })

const sizeOf = (n: number) => String(n)

/** Children lists must not hold nested `null`s: the renderer's list diff needs a flat list of nodes. */
export const flat = (xs: ReadonlyArray<Any>): Array<Any> => xs.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false)

/** recharts' `<Text>`; `props` use prop names (camelCase). */
export const renderText = (h: Any, rawProps: Any, children: unknown) => {
  const {
    x: propsX = 0,
    y: propsY = 0,
    lineHeight = "1em",
    capHeight = "0.71em",
    scaleToFit = false,
    textAnchor = "start",
    verticalAnchor = "end",
    fill = "#808080",
    ...props
  } = rawProps
  const lines = getWordsByLines(children, {
    width: props.width,
    scaleToFit,
    breakAll: props.breakAll,
    maxLines: props.maxLines,
    style: props.style
  })
  const { dx, dy, angle, className, breakAll } = props
  if (!isNumOrStr(propsX) || !isNumOrStr(propsY)) return null
  const x = (propsX as number) + (isNumber(dx) ? dx : 0)
  const y = (propsY as number) + (isNumber(dy) ? dy : 0)
  const startDy = startDyOf(verticalAnchor, lines.length, lineHeight, capHeight)
  const textProps: Any = { ...props }
  delete textProps.dx
  delete textProps.dy
  delete textProps.angle
  delete textProps.className
  delete textProps.breakAll
  const transforms: Array<string> = []
  if (scaleToFit) {
    const lineWidth = lines[0]!.width!
    const width = props.width
    transforms.push(`scale(${(isNumber(width) ? width / lineWidth : 1) / lineWidth})`)
  }
  if (angle) transforms.push(`rotate(${angle}, ${x}, ${y})`)
  if (transforms.length) textProps.transform = transforms.join(" ")
  const attrs = toAttrs(pickSvgProps(textProps))
  attrs.x = String(x)
  attrs.y = String(y)
  attrs.class = clsx("recharts-text", className)
  attrs["text-anchor"] = String(textAnchor)
  attrs.fill = String(fill).includes("url") ? "#808080" : String(fill)
  if (props.style && typeof props.style === "object") {
    const text = styleText(props.style)
    if (text) attrs.style = text
  }
  return h.svgText.attrs(attrs).children(
    lines.map((line, index) =>
      h.tspan.attrs({ x: String(x), dy: index === 0 ? startDy : String(lineHeight) }).children(line.words.join(breakAll ? "" : " "))
    )
  )
}

export const curvePath = (h: Any, props: Any) => {
  const attrs = curveAttrs(props)
  return attrs ? h.path.attrs(attrs) : null
}

const rectPath = (h: Any, props: Any) => {
  const attrs = rectangleAttrs(props)
  return attrs ? h.path.attrs(attrs) : null
}

export const dotEl = (h: Any, props: Any) => {
  const attrs = dotAttrs(props)
  return attrs ? h.circle.attrs(attrs) : null
}

export const sectorEl = (h: Any, props: Any) => {
  const attrs = sectorAttrs(props)
  return attrs ? h.path.attrs(attrs) : null
}

/** recharts' `<Polygon>`. */
export const polygonEl = (h: Any, rawProps: Any) => {
  const { points, className, baseLinePoints, connectNulls, ...others } = rawProps
  if (!points || !points.length) return null
  const layerClass = clsx("recharts-polygon", className)
  const base = pickSvgProps(others)
  if (baseLinePoints && baseLinePoints.length) {
    const hasStroke = others.stroke && others.stroke !== "none"
    const reversed = [...baseLinePoints]
    const rangePath = getRangePath(points, reversed, connectNulls)
    return h.g.attrs({ class: layerClass }).children(
      h.path.attrs({ ...toAttrs({ ...base, fill: rangePath.slice(-1) === "Z" ? others.fill : "none", stroke: "none" }), d: rangePath }),
      hasStroke && h.path.attrs({ ...toAttrs({ ...base, fill: "none" }), d: getSinglePolygonPath(points, connectNulls) }),
      hasStroke && h.path.attrs({ ...toAttrs({ ...base, fill: "none" }), d: getSinglePolygonPath(reversed, connectNulls) })
    )
  }
  const singlePath = getSinglePolygonPath(points, connectNulls)
  return h.path.attrs({
    ...toAttrs({ ...base, fill: singlePath.slice(-1) === "Z" ? others.fill : "none" }),
    class: layerClass,
    d: singlePath
  })
}

/** Turns what a user callback returns (a spec element or a builder) into a builder. */
export const resolveElement = (h: Any, value: Any): Any => {
  if (value && typeof value === "object" && typeof value.$ === "string" && "props" in value) {
    switch (value.$) {
      case "Rectangle":
        return rectPath(h, value.props)
      case "Curve":
        return curvePath(h, value.props)
      case "Dot":
        return dotEl(h, value.props)
      case "Sector":
        return sectorEl(h, value.props)
      case "Polygon":
        return polygonEl(h, value.props)
      case "Label":
        return renderLabel(h, value.props)
      case "Text":
        return renderText(h, value.props, value.children?.[0])
      case "Svg":
        return value.props.render(h)
      case "Layer":
        return layer(h, value.props.className, filterProps(value.props)).children(flat(value.children.map((c: Any) => resolveElement(h, c))))
      default:
        return null
    }
  }
  return value
}

// -----------------------------------------------------------------------------
// CartesianGrid
// -----------------------------------------------------------------------------

const getCoordinatesOfGrid = (ticks: ReadonlyArray<Any>, minValue: number, maxValue: number, syncWithTicks?: boolean) => {
  if (syncWithTicks) return ticks.map((entry) => entry.coordinate)
  let hasMin = false
  let hasMax = false
  const values = ticks.map((entry) => {
    if (entry.coordinate === minValue) hasMin = true
    if (entry.coordinate === maxValue) hasMax = true
    return entry.coordinate
  })
  if (!hasMin) values.push(minValue)
  if (!hasMax) values.push(maxValue)
  return values
}

export const firstOf = (map: Record<string, Any>) => map[Object.keys(map)[0] ?? ""]

const renderGrid = (input: RenderInput, el: ChartElement) => {
  const { h, state } = input
  const { offset, width: chartWidth, height: chartHeight } = state
  const props: Any = {
    ...strip(el.props),
    stroke: el.props.stroke ?? "#ccc",
    fill: el.props.fill ?? "none",
    horizontal: el.props.horizontal ?? true,
    horizontalFill: el.props.horizontalFill ?? [],
    vertical: el.props.vertical ?? true,
    verticalFill: el.props.verticalFill ?? [],
    x: isNumber(el.props.x) ? el.props.x : offset.left,
    y: isNumber(el.props.y) ? el.props.y : offset.top,
    width: isNumber(el.props.width) ? el.props.width : offset.width,
    height: isNumber(el.props.height) ? el.props.height : offset.height
  }
  const { x, y, width, height } = props
  if (!isNumber(width) || width <= 0 || !isNumber(height) || height <= 0 || !isNumber(x) || !isNumber(y)) return null
  const xAxis = firstOf(state.xAxisMap)
  const yAxisMap = state.yAxisMap
  const yAxis =
    Object.values(yAxisMap).find((axis: Any) => Array.isArray(axis.domain) && axis.domain.every((v: Any) => Number.isFinite(v))) ??
    firstOf(yAxisMap)
  const viewBox = { x: 0, y: 0, width: chartWidth, height: chartHeight }
  let horizontalPoints: ReadonlyArray<number> = props.horizontalPoints ?? []
  let verticalPoints: ReadonlyArray<number> = props.verticalPoints ?? []
  const gridTicks = (axis: Any, values: ReadonlyArray<Any> | undefined): Array<Any> =>
    getTicks(
      { ...CARTESIAN_AXIS_DEFAULTS, ...axis, ticks: getTicksOfAxis(values && values.length ? { ...axis, ticks: values } : axis, true), viewBox } as Any,
      undefined,
      undefined
    )
  if (!horizontalPoints.length && yAxis) {
    horizontalPoints = getCoordinatesOfGrid(
      gridTicks(yAxis, props.horizontalValues),
      offset.top,
      offset.top + offset.height,
      props.horizontalValues && props.horizontalValues.length ? true : props.syncWithTicks
    )
  }
  if (!verticalPoints.length && xAxis) {
    verticalPoints = getCoordinatesOfGrid(
      gridTicks(xAxis, props.verticalValues),
      offset.left,
      offset.left + offset.width,
      props.verticalValues && props.verticalValues.length ? true : props.syncWithTicks
    )
  }
  const base = pickSvgProps(props)
  delete base.offset
  const line = (x1: number, y1: number, x2: number, y2: number, option: Any, lineProps: Any) => {
    if (typeof option === "function") return resolveElement(h, option(lineProps))
    return h.line.attrs({
      ...toAttrs(base),
      x1: String(x1),
      y1: String(y1),
      x2: String(x2),
      y2: String(y2),
      fill: "none"
    })
  }
  const background =
    props.fill && props.fill !== "none"
      ? h.rect.attrs({
        ...(props.ry === undefined ? {} : { ry: String(props.ry) }),
        x: String(x),
        y: String(y),
        width: String(width),
        height: String(height),
        stroke: "none",
        fill: String(props.fill),
        ...(props.fillOpacity === undefined ? {} : { "fill-opacity": String(props.fillOpacity) }),
        class: "recharts-cartesian-grid-bg"
      })
      : null
  const horizontalLines =
    props.horizontal && horizontalPoints.length
      ? h.g.attrs({ class: "recharts-cartesian-grid-horizontal" }).children(
        flat(horizontalPoints.map((entry, i) => line(x, entry, x + width, entry, props.horizontal, { ...props, x1: x, y1: entry, x2: x + width, y2: entry, index: i })))
      )
      : null
  const verticalLines =
    props.vertical && verticalPoints.length
      ? h.g.attrs({ class: "recharts-cartesian-grid-vertical" }).children(
        flat(verticalPoints.map((entry, i) => line(entry, y, entry, y + height, props.vertical, { ...props, x1: entry, y1: y, x2: entry, y2: y + height, index: i })))
      )
      : null
  const horizontalStripes = renderStripes(h, props, horizontalPoints, "horizontal")
  const verticalStripes = renderStripes(h, props, verticalPoints, "vertical")
  return h.g.attrs({ class: "recharts-cartesian-grid" }).children(background, horizontalLines, verticalLines, horizontalStripes, verticalStripes)
}

const renderStripes = (h: Any, props: Any, points: ReadonlyArray<number>, dir: "horizontal" | "vertical") => {
  const fills: ReadonlyArray<string> = dir === "horizontal" ? props.horizontalFill : props.verticalFill
  if (!props[dir] || !fills || !fills.length) return null
  const { x, y, width, height, fillOpacity } = props
  const origin = dir === "horizontal" ? y : x
  const sorted = points.map((e) => Math.round(e)).sort((a, b) => a - b)
  if (origin !== sorted[0]) sorted.unshift(0)
  const items = sorted.map((entry, i) => {
    const last = !sorted[i + 1]
    const size = dir === "horizontal"
      ? last ? y + height - entry : sorted[i + 1]! - entry
      : last ? x + width - entry : sorted[i + 1]! - entry
    if (size <= 0) return null
    const fill = fills[i % fills.length]!
    return h.rect.attrs({
      ...(dir === "horizontal"
        ? { y: String(entry), x: String(x), height: String(size), width: String(width) }
        : { x: String(entry), y: String(y), width: String(size), height: String(height) }),
      stroke: "none",
      fill,
      ...(fillOpacity === undefined ? {} : { "fill-opacity": String(fillOpacity) }),
      class: "recharts-cartesian-grid-bg"
    })
  })
  return h.g.attrs({ class: `recharts-cartesian-gridstripes-${dir}` }).children(flat(items))
}

// -----------------------------------------------------------------------------
// Axes
// -----------------------------------------------------------------------------

const getTickLineCoord = (props: Any, data: TickCoord) => {
  const { x, y, width, height, orientation, tickSize, mirror, tickMargin } = props
  let x1: number, x2: number, y1: number, y2: number, tx: number, ty: number
  const sign = mirror ? -1 : 1
  const finalTickSize = (data as Any).tickSize || tickSize
  const tickCoord = isNumber((data as Any).tickCoord) ? (data as Any).tickCoord : data.coordinate
  switch (orientation) {
    case "top":
      x1 = x2 = data.coordinate
      y2 = y + +!mirror * height
      y1 = y2 - sign * finalTickSize
      ty = y1 - sign * tickMargin
      tx = tickCoord
      break
    case "left":
      y1 = y2 = data.coordinate
      x2 = x + +!mirror * width
      x1 = x2 - sign * finalTickSize
      tx = x1 - sign * tickMargin
      ty = tickCoord
      break
    case "right":
      y1 = y2 = data.coordinate
      x2 = x + +mirror * width
      x1 = x2 + sign * finalTickSize
      tx = x1 + sign * tickMargin
      ty = tickCoord
      break
    default:
      x1 = x2 = data.coordinate
      y2 = y + +mirror * height
      y1 = y2 + sign * finalTickSize
      ty = y1 + sign * tickMargin
      tx = tickCoord
      break
  }
  return { line: { x1, y1, x2, y2 }, tick: { x: tx, y: ty } }
}

const renderAxis = (input: RenderInput, el: ChartElement, axisType: "xAxis" | "yAxis") => {
  const { h, state, font } = input
  const idKey = `${axisType}Id`
  const defaults = axisType === "xAxis" ? XAXIS_DEFAULTS : YAXIS_DEFAULTS
  const elProps: Any = { ...defaults, ...strip(el.props) }
  const axis = (axisType === "xAxis" ? state.xAxisMap : state.yAxisMap)[String(elProps[idKey])]
  if (!axis) return null
  const props: Any = {
    ...CARTESIAN_AXIS_DEFAULTS,
    ...strip(axis),
    className: clsx(`recharts-${axis.axisType} ${axis.axisType}`, axis.className),
    viewBox: { x: 0, y: 0, width: state.width, height: state.height }
  }
  if (props.hide) return null
  const ticks = getTicksOfAxis(axis, true)
  if (props.width <= 0 || props.height <= 0 || !ticks || !ticks.length) return null
  const { tickLine, stroke, tick, tickFormatter, unit, orientation, mirror, x, y, width, height, axisLine } = props
  const finalTicks = getTicks({ ...props, ticks } as Any, font.fontSize, font.letterSpacing)
  const textAnchor = orientation === "left" ? (mirror ? "start" : "end") : orientation === "right" ? (mirror ? "end" : "start") : "middle"
  const verticalAnchor =
    orientation === "left" || orientation === "right"
      ? "middle"
      : orientation === "top"
      ? (mirror ? "start" : "end")
      : (mirror ? "end" : "start")
  const axisProps = pickSvgProps(props)
  const customTickProps = pickSvgProps(tick)
  const tickLineProps = { ...axisProps, fill: "none", ...pickSvgProps(tickLine) }
  const { h: hh } = { h }
  const items = finalTicks.map((entry, i) => {
    const { line, tick: tickCoord } = getTickLineCoord(props, entry as Any)
    const textProps: Any = {
      textAnchor,
      verticalAnchor,
      ...axisProps,
      stroke: "none",
      fill: stroke,
      ...customTickProps,
      ...tickCoord,
      index: i,
      payload: entry,
      visibleTicksCount: finalTicks.length,
      tickFormatter
    }
    const content = `${typeof tickFormatter === "function" ? tickFormatter(entry.value, i) : entry.value}${unit || ""}`
    let tickItem: Any = null
    if (tick) {
      const combinedClassName = clsx(textProps.className, "recharts-cartesian-axis-tick-value")
      if (typeof tick === "function") {
        tickItem = resolveElement(hh, tick({ ...textProps, className: combinedClassName, h: hh, content }))
      } else {
        tickItem = renderText(hh, { ...textProps, className: "recharts-cartesian-axis-tick-value" }, content)
      }
    }
    const lineEl = tickLine
      ? hh.line.attrs({
        ...toAttrs(tickLineProps),
        x1: sizeOf(line.x1),
        y1: sizeOf(line.y1),
        x2: sizeOf(line.x2),
        y2: sizeOf(line.y2),
        class: clsx("recharts-cartesian-axis-tick-line", typeof tickLine === "object" ? tickLine.className : undefined)
      })
      : null
    return layer(hh, "recharts-cartesian-axis-tick").children(lineEl, tickItem)
  })
  let axisLineEl: Any = null
  if (axisLine) {
    let lp: Any = { ...axisProps, ...pickSvgProps(axisLine), fill: "none" }
    if (orientation === "top" || orientation === "bottom") {
      const needHeight = +((orientation === "top" && !mirror) || (orientation === "bottom" && mirror))
      lp = { ...lp, x1: x, y1: y + needHeight * height, x2: x + width, y2: y + needHeight * height }
    } else {
      const needWidth = +((orientation === "left" && !mirror) || (orientation === "right" && mirror))
      lp = { ...lp, x1: x + needWidth * width, y1: y, x2: x + needWidth * width, y2: y + height }
    }
    axisLineEl = hh.line.attrs({
      ...toAttrs(lp),
      class: clsx("recharts-cartesian-axis-line", typeof axisLine === "object" ? axisLine.className : undefined)
    })
  }
  return layer(hh, clsx("recharts-cartesian-axis", props.className)).children(
    axisLineEl,
    hh.g.attrs({ class: "recharts-cartesian-axis-ticks" }).children(items),
    ...renderLabelsByParent(hh, el, props, undefined)
  )
}

// -----------------------------------------------------------------------------
// Labels
// -----------------------------------------------------------------------------

const getAttrsOfCartesianLabel = (props: Any) => {
  const { viewBox, parentViewBox, offset, position } = props
  const { x, y, width, height } = viewBox
  const verticalSign = height >= 0 ? 1 : -1
  const verticalOffset = verticalSign * offset
  const verticalEnd = verticalSign > 0 ? "end" : "start"
  const verticalStart = verticalSign > 0 ? "start" : "end"
  const horizontalSign = width >= 0 ? 1 : -1
  const horizontalOffset = horizontalSign * offset
  const horizontalEnd = horizontalSign > 0 ? "end" : "start"
  const horizontalStart = horizontalSign > 0 ? "start" : "end"
  if (position === "top") {
    const attrs = { x: x + width / 2, y: y - verticalSign * offset, textAnchor: "middle", verticalAnchor: verticalEnd }
    return { ...attrs, ...(parentViewBox ? { height: Math.max(y - parentViewBox.y, 0), width } : {}) }
  }
  if (position === "bottom") {
    const attrs = { x: x + width / 2, y: y + height + verticalOffset, textAnchor: "middle", verticalAnchor: verticalStart }
    return {
      ...attrs,
      ...(parentViewBox ? { height: Math.max(parentViewBox.y + parentViewBox.height - (y + height), 0), width } : {})
    }
  }
  if (position === "left") {
    const attrs = { x: x - horizontalOffset, y: y + height / 2, textAnchor: horizontalEnd, verticalAnchor: "middle" }
    return { ...attrs, ...(parentViewBox ? { width: Math.max(attrs.x - parentViewBox.x, 0), height } : {}) }
  }
  if (position === "right") {
    const attrs = { x: x + width + horizontalOffset, y: y + height / 2, textAnchor: horizontalStart, verticalAnchor: "middle" }
    return {
      ...attrs,
      ...(parentViewBox ? { width: Math.max(parentViewBox.x + parentViewBox.width - attrs.x, 0), height } : {})
    }
  }
  const sizeAttrs = parentViewBox ? { width, height } : {}
  switch (position) {
    case "insideLeft":
      return { x: x + horizontalOffset, y: y + height / 2, textAnchor: horizontalStart, verticalAnchor: "middle", ...sizeAttrs }
    case "insideRight":
      return { x: x + width - horizontalOffset, y: y + height / 2, textAnchor: horizontalEnd, verticalAnchor: "middle", ...sizeAttrs }
    case "insideTop":
      return { x: x + width / 2, y: y + verticalOffset, textAnchor: "middle", verticalAnchor: verticalStart, ...sizeAttrs }
    case "insideBottom":
      return { x: x + width / 2, y: y + height - verticalOffset, textAnchor: "middle", verticalAnchor: verticalEnd, ...sizeAttrs }
    case "insideTopLeft":
      return { x: x + horizontalOffset, y: y + verticalOffset, textAnchor: horizontalStart, verticalAnchor: verticalStart, ...sizeAttrs }
    case "insideTopRight":
      return { x: x + width - horizontalOffset, y: y + verticalOffset, textAnchor: horizontalEnd, verticalAnchor: verticalStart, ...sizeAttrs }
    case "insideBottomLeft":
      return { x: x + horizontalOffset, y: y + height - verticalOffset, textAnchor: horizontalStart, verticalAnchor: verticalEnd, ...sizeAttrs }
    case "insideBottomRight":
      return { x: x + width - horizontalOffset, y: y + height - verticalOffset, textAnchor: horizontalEnd, verticalAnchor: verticalEnd, ...sizeAttrs }
  }
  if (
    position && typeof position === "object" && (isNumber(position.x) || isPercent(position.x)) &&
    (isNumber(position.y) || isPercent(position.y))
  ) {
    return {
      x: x + getPercentValue(position.x, width),
      y: y + getPercentValue(position.y, height),
      textAnchor: "end",
      verticalAnchor: "end",
      ...sizeAttrs
    }
  }
  return { x: x + width / 2, y: y + height / 2, textAnchor: "middle", verticalAnchor: "middle", ...sizeAttrs }
}

export const parseViewBox = (props: Any) => {
  const { x, y, top, left, width, height, labelViewBox, cx, cy, angle, startAngle, endAngle, r, radius, innerRadius, outerRadius, clockWise } = props
  if (labelViewBox) return labelViewBox
  if (isNumber(width) && isNumber(height)) {
    if (isNumber(x) && isNumber(y)) return { x, y, width, height }
    if (isNumber(top) && isNumber(left)) return { x: top, y: left, width, height }
  }
  if (isNumber(x) && isNumber(y)) return { x, y, width: 0, height: 0 }
  if (isNumber(cx) && isNumber(cy)) {
    return {
      cx,
      cy,
      startAngle: startAngle || angle || 0,
      endAngle: endAngle || angle || 0,
      innerRadius: innerRadius || 0,
      outerRadius: outerRadius || radius || r || 0,
      clockWise
    }
  }
  return props.viewBox ?? {}
}

const getDeltaAngle360 = (startAngle: number, endAngle: number) => {
  const sign = mathSign(endAngle - startAngle)
  return sign * Math.min(Math.abs(endAngle - startAngle), 360)
}

const renderRadialLabel = (h: Any, labelProps: Any, label: Any, attrs: Any) => {
  const { position, viewBox, offset, className } = labelProps
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, clockWise } = viewBox
  const radius = (innerRadius + outerRadius) / 2
  const deltaAngle = getDeltaAngle360(startAngle, endAngle)
  const sign = deltaAngle >= 0 ? 1 : -1
  let labelAngle: number | undefined
  let direction: Any
  if (position === "insideStart") {
    labelAngle = startAngle + sign * offset
    direction = clockWise
  } else if (position === "insideEnd") {
    labelAngle = endAngle - sign * offset
    direction = !clockWise
  } else if (position === "end") {
    labelAngle = endAngle + sign * offset
    direction = clockWise
  }
  direction = deltaAngle <= 0 ? direction : !direction
  const startPoint = polarToCartesian(cx, cy, radius, labelAngle as number)
  const endPoint = polarToCartesian(cx, cy, radius, (labelAngle as number) + (direction ? 1 : -1) * 359)
  const path = `M${startPoint.x},${startPoint.y}
    A${radius},${radius},0,1,${direction ? 0 : 1},
    ${endPoint.x},${endPoint.y}`
  const id = isNil(labelProps.id) ? `recharts-radial-line-${labelProps.uid ?? ""}-${labelProps.index ?? 0}` : labelProps.id
  return h.svgText
    .attrs({ ...toAttrs(attrs), "dominant-baseline": "central", class: clsx("recharts-radial-bar-label", className) })
    .children(h.defs.children(h.path.attrs({ id, d: path })), h.textPath.attrs({ href: `#${id}` }).children(label))
}

const getAttrsOfPolarLabel = (props: Any) => {
  const { viewBox, offset, position } = props
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle } = viewBox
  const midAngle = (startAngle + endAngle) / 2
  if (position === "outside") {
    const { x, y } = polarToCartesian(cx, cy, outerRadius + offset, midAngle)
    return { x, y, textAnchor: x >= cx ? "start" : "end", verticalAnchor: "middle" }
  }
  if (position === "center") return { x: cx, y: cy, textAnchor: "middle", verticalAnchor: "middle" }
  if (position === "centerTop") return { x: cx, y: cy, textAnchor: "middle", verticalAnchor: "start" }
  if (position === "centerBottom") return { x: cx, y: cy, textAnchor: "middle", verticalAnchor: "end" }
  const r = (innerRadius + outerRadius) / 2
  const { x, y } = polarToCartesian(cx, cy, r, midAngle)
  return { x, y, textAnchor: "middle", verticalAnchor: "middle" }
}

/** `<Label>` of one data entry. */
export const renderLabel = (h: Any, labelProps: Any) => {
  const { offset = 5, ...restProps } = labelProps
  const props: Any = { offset, ...restProps }
  const { viewBox, value, children, content, className = "", textBreakAll, position } = props
  if (!viewBox || (isNil(value) && isNil(children) && typeof content !== "function")) return null
  let label: Any
  if (typeof content === "function") {
    const rendered = content({ ...props, h })
    if (rendered !== undefined && rendered !== null && typeof rendered !== "string" && typeof rendered !== "number") {
      return resolveElement(h, rendered)
    }
    label = rendered
  } else {
    const raw = isNil(children) ? value : children
    label = typeof props.formatter === "function" ? props.formatter(raw) : raw
  }
  const polarLabel = "cx" in viewBox && isNumber(viewBox.cx)
  const attrs = pickSvgProps(props)
  if (polarLabel && (position === "insideStart" || position === "insideEnd" || position === "end")) {
    return renderRadialLabel(h, props, label, attrs)
  }
  const positionAttrs = polarLabel ? getAttrsOfPolarLabel(props) : getAttrsOfCartesianLabel(props)
  return renderText(h, { className: clsx("recharts-label", className), ...attrs, ...positionAttrs, breakAll: textBreakAll }, label)
}

/** `parseLabel` of recharts' `Label`. */
const parseLabel = (label: Any, viewBox: Any) => {
  if (!label) return null
  if (label === true) return { viewBox }
  if (isNumOrStr(label)) return { viewBox, value: label }
  if (typeof label === "function") return { content: label, viewBox }
  if (typeof label === "object") {
    if (typeof label.$ === "string" && "props" in label) return label.$ === "Label" ? { ...label.props, viewBox } : null
    return { viewBox, ...label }
  }
  return null
}

/** `Label.renderCallByParent`: the `Label` children of an element, and its `label` prop unless `checkPropsLabel` is off. */
export const renderLabelsByParent = (h: Any, el: ChartElement, props: Any, viewBox: Any, checkPropsLabel = true) => {
  if (checkPropsLabel && !el.children.length && !props.label) return []
  const parentViewBox = parseViewBox(props)
  const explicit = el.children.filter((c) => c.$ === "Label").map((c) => renderLabel(h, { ...c.props, viewBox: viewBox || parentViewBox }))
  if (!checkPropsLabel) return flat(explicit)
  const implicit = parseLabel(props.label, viewBox || parentViewBox)
  return flat([implicit ? renderLabel(h, implicit) : null, ...explicit])
}

const lastOf = (v: Any) => (Array.isArray(v) ? v[v.length - 1] : v)

/** `LabelList.renderCallByParent(item.props, data)`. */
export const renderLabelLists = (
  h: Any,
  itemEl: ChartElement,
  itemProps: Any,
  data: ReadonlyArray<Any>,
  opts: { readonly checkPropsLabel?: boolean; readonly uid?: string } = {}
) => {
  const lists: Array<Any> = []
  const label = opts.checkPropsLabel === false ? undefined : itemProps.label
  if (label) {
    if (label === true) lists.push({})
    else if (typeof label === "function") lists.push({ content: label })
    else if (typeof label === "object") lists.push({ ...label })
  }
  for (const child of itemEl.children) if (child.$ === "LabelList") lists.push(child.props)
  return flat(lists.map((list) => {
    const { valueAccessor = (entry: Any) => lastOf(entry.value), ...restProps } = list
    const { dataKey, clockWise: _c, id, textBreakAll, data: _d, ...others } = restProps
    void _c
    void _d
    if (!data || !data.length) return null
    return layer(h, "recharts-label-list").children(
      flat(data.map((entry, index) => {
        const value = isNil(dataKey) ? valueAccessor(entry, index) : getValueByDataKey(entry && entry.payload, dataKey)
        return renderLabel(h, {
          ...pickSvgProps(entry),
          ...others,
          ...(isNil(id) ? {} : { id: `${id}-${index}` }),
          parentViewBox: entry.parentViewBox,
          value,
          textBreakAll,
          viewBox: parseViewBox(entry),
          index,
          uid: opts.uid,
          h
        })
      }))
    )
  }))
}

// -----------------------------------------------------------------------------
// Animation helpers
// -----------------------------------------------------------------------------

const easings = new Map<string, (t: number) => number>()
const easeOf = (name: string) => {
  let f = easings.get(name)
  if (!f) {
    f = easing(name)
    easings.set(name, f)
  }
  return f
}

export const progress = (input: RenderInput, props: Any): { t: number; ended: boolean; started: boolean } => {
  const { elapsed } = input
  if (elapsed === null) return { t: 0, ended: false, started: false }
  const begin = props.animationBegin ?? 0
  const duration = props.animationDuration
  const raw = duration > 0 ? (elapsed - begin) / duration : 1
  const clamped = Math.min(Math.max(raw, 0), 1)
  return { t: clamped >= 1 ? 1 : easeOf(props.animationEasing)(clamped), ended: raw >= 1, started: true }
}

// -----------------------------------------------------------------------------
// Area
// -----------------------------------------------------------------------------

const hasClipDot = (dot: Any) => dot && typeof dot === "object" && "clipDot" in dot

const renderArea = (input: RenderInput, fi: FormattedItem): Any => {
  const { h, uid, store } = input
  const props: Any = { ...fi.item.props, ...fi.props, key: fi.key, animationId: input.animationId }
  const { hide, dot, points, className, top, left, xAxis, yAxis, width, height, isAnimationActive, id } = props
  if (hide || !points || !points.length) return null
  const s = itemStore(store, `area-${fi.item.index}`, true)
  if (props.animationId !== s.animationId) {
    s.animationId = props.animationId
    s.prevPoints = s.curPoints
    s.prevBaseLine = s.curBaseLine
    s.curPoints = points
    s.curBaseLine = props.baseLine
  } else if (points !== s.curPoints || props.baseLine !== s.curBaseLine) {
    s.curPoints = points
    s.curBaseLine = props.baseLine
  }
  const { baseLine } = props
  const { prevPoints, prevBaseLine } = s
  const animating =
    isAnimationActive && points.length && (!prevPoints || !isEqual(prevPoints, points) || !isEqual(prevBaseLine, baseLine))
  const prog = progress(input, props)
  if (animating && prog.started) s.finished = prog.ended
  const finished = s.finished !== false
  const hasSinglePoint = points.length === 1
  const layerClass = clsx("recharts-area", className)
  const needClipX = xAxis && xAxis.allowDataOverflow
  const needClipY = yAxis && yAxis.allowDataOverflow
  const needClip = needClipX || needClipY
  const clipPathId = isNil(id) ? `${uid}-area-${fi.item.index}` : id
  const dotProps = (dot && typeof dot === "object" ? pickSvgProps(dot) : null) ?? { r: 3, strokeWidth: 2 }
  const r = dotProps.r ?? 3
  const strokeWidth = dotProps.strokeWidth ?? 2
  const { clipDot = true } = hasClipDot(dot) ? dot : {}
  const dotSize = r * 2 + strokeWidth

  const areaStatically = (pts: Any, base: Any) => {
    const { layout, type, stroke, connectNulls, isRange } = props
    const others = { ...props }
    for (const k of ["layout", "type", "stroke", "connectNulls", "isRange", "ref"]) delete others[k]
    return layer(h, undefined, needClip ? { "clip-path": `url(#clipPath-${clipPathId})` } : undefined).children(
      curvePath(h, { ...pickSvgProps(others), points: pts, connectNulls, type, baseLine: base, layout, stroke: "none", className: "recharts-area-area" }),
      stroke !== "none" &&
        curvePath(h, { ...pickSvgProps(props), className: "recharts-area-curve", layout, type, connectNulls, fill: "none", points: pts }),
      stroke !== "none" && isRange &&
        curvePath(h, { ...pickSvgProps(props), className: "recharts-area-curve", layout, type, connectNulls, fill: "none", points: base })
    )
  }

  const clipRect = (alpha: number) => {
    const { strokeWidth: sw } = props
    const sw1 = sw ? parseInt(`${sw}`, 10) : 1
    const maxOf = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => (b > a ? b : a), -Infinity)
    if (props.layout === "vertical") {
      const startY = points[0].y
      const endY = points[points.length - 1].y
      const hh = alpha * Math.abs(startY - endY)
      let maxX = maxOf(points.map((e: Any) => e.x || 0))
      if (isNumber(baseLine) && typeof baseLine === "number") maxX = Math.max(baseLine, maxX)
      else if (baseLine && Array.isArray(baseLine) && baseLine.length) {
        maxX = Math.max(maxOf(baseLine.map((e: Any) => e.x || 0)), maxX)
      }
      if (isNumber(maxX)) {
        return h.rect.attrs({
          x: "0",
          y: String(startY < endY ? startY : startY - hh),
          width: String(maxX + sw1),
          height: String(Math.floor(hh))
        })
      }
      return null
    }
    const startX = points[0].x
    const endX = points[points.length - 1].x
    const ww = alpha * Math.abs(startX - endX)
    let maxY = maxOf(points.map((e: Any) => e.y || 0))
    if (isNumber(baseLine) && typeof baseLine === "number") maxY = Math.max(baseLine, maxY)
    else if (baseLine && Array.isArray(baseLine) && baseLine.length) {
      maxY = Math.max(maxOf(baseLine.map((e: Any) => e.y || 0)), maxY)
    }
    if (isNumber(maxY)) {
      return h.rect.attrs({
        x: String(startX < endX ? startX : startX - ww),
        y: "0",
        width: String(ww),
        height: String(Math.floor(maxY + sw1))
      })
    }
    return null
  }

  let body: Any = null
  if (!hasSinglePoint) {
    if (animating) {
      const t = prog.t
      if (prevPoints) {
        const factor = prevPoints.length / points.length
        const step = points.map((entry: Any, index: number) => {
          const prev = prevPoints[Math.floor(index * factor)]
          if (prev) return { ...entry, x: interpolateNumber(prev.x, entry.x)(t), y: interpolateNumber(prev.y, entry.y)(t) }
          return entry
        })
        let stepBase: Any
        if (isNumber(baseLine) && typeof baseLine === "number") {
          stepBase = interpolateNumber(prevBaseLine, baseLine)(t)
        } else if (isNil(baseLine) || Number.isNaN(baseLine)) {
          stepBase = interpolateNumber(prevBaseLine, 0)(t)
        } else {
          stepBase = baseLine.map((entry: Any, index: number) => {
            const prev = prevBaseLine[Math.floor(index * factor)]
            if (prev) return { ...entry, x: interpolateNumber(prev.x, entry.x)(t), y: interpolateNumber(prev.y, entry.y)(t) }
            return entry
          })
        }
        body = areaStatically(step, stepBase)
      } else {
        const animationClipId = `animationClipPath-${clipPathId}`
        body = layer(h, undefined).children(
          h.defs.children(h.clipPath.attrs({ id: animationClipId }).children(clipRect(t))),
          layer(h, undefined, { "clip-path": `url(#${animationClipId})` }).children(areaStatically(points, baseLine))
        )
      }
    } else {
      body = areaStatically(points, baseLine)
    }
  }

  const renderDots = () => {
    if (isAnimationActive && !finished) return null
    const areaProps = pickSvgProps(props)
    const custom = pickSvgProps(dot)
    const dots = points.map((entry: Any, i: number) => {
      const p = {
        r: 3,
        ...areaProps,
        ...custom,
        index: i,
        cx: entry.x,
        cy: entry.y,
        dataKey: props.dataKey,
        value: entry.value,
        payload: entry.payload,
        points
      }
      if (typeof dot === "function") return resolveElement(h, dot({ ...p, h }))
      return dotEl(h, p)
    })
    return layer(h, "recharts-area-dots", needClip ? { "clip-path": `url(#clipPath-${clipDot ? "" : "dots-"}${clipPathId})` } : undefined).children(flat(dots))
  }

  const defs =
    needClipX || needClipY
      ? h.defs.children(
        h.clipPath.attrs({ id: `clipPath-${clipPathId}` }).children(
          h.rect.attrs({
            x: String(needClipX ? left : left - width / 2),
            y: String(needClipY ? top : top - height / 2),
            width: String(needClipX ? width : width * 2),
            height: String(needClipY ? height : height * 2)
          })
        ),
        !clipDot &&
          h.clipPath.attrs({ id: `clipPath-dots-${clipPathId}` }).children(
            h.rect.attrs({
              x: String(left - dotSize / 2),
              y: String(top - dotSize / 2),
              width: String(width + dotSize),
              height: String(height + dotSize)
            })
          )
      )
      : null

  return layer(h, layerClass).children(
    defs,
    body,
    (dot || hasSinglePoint) && renderDots(),
    (!isAnimationActive || finished) && renderLabelLists(h, fi.item.el, props, points)
  )
}

// -----------------------------------------------------------------------------
// Line
// -----------------------------------------------------------------------------

const pathLengths = new Map<string, number>()
let measuringPath: SVGPathElement | undefined

/** `path.getTotalLength()` of a curve, measured on an off-screen path. */
const totalLengthOf = (d: string | null | undefined): number => {
  if (!d) return 0
  const cached = pathLengths.get(d)
  if (cached !== undefined) return cached
  let length = 0
  try {
    measuringPath ??= document.createElementNS("http://www.w3.org/2000/svg", "path")
    measuringPath.setAttribute("d", d)
    length = measuringPath.getTotalLength() || 0
  } catch {
    length = 0
  }
  if (pathLengths.size > 200) pathLengths.clear()
  pathLengths.set(d, length)
  return length
}

const simpleDasharray = (totalLength: number, length: number) => `${length}px ${totalLength - length}px`

const repeatLines = (lines: ReadonlyArray<number>, count: number) => {
  const unit = lines.length % 2 !== 0 ? [...lines, 0] : lines
  let result: Array<number> = []
  for (let i = 0; i < count; ++i) result = [...result, ...unit]
  return result
}

const strokeDasharrayOf = (length: number, totalLength: number, lines: ReadonlyArray<number>) => {
  const lineLength = lines.reduce((pre, next) => pre + next)
  if (!lineLength) return simpleDasharray(totalLength, length)
  const count = Math.floor(length / lineLength)
  const remainLength = length % lineLength
  const restLength = totalLength - length
  let remainLines: Array<number> = []
  for (let i = 0, sum = 0; i < lines.length; sum += lines[i]!, ++i) {
    if (sum + lines[i]! > remainLength) {
      remainLines = [...lines.slice(0, i), remainLength - sum]
      break
    }
  }
  const emptyLines = remainLines.length % 2 === 0 ? [0, restLength] : [restLength]
  return [...repeatLines(lines, count), ...remainLines, ...emptyLines].map((line) => `${line}px`).join(", ")
}

const renderLine = (input: RenderInput, fi: FormattedItem): Any => {
  const { h, uid, store } = input
  const props: Any = { ...fi.item.props, ...fi.props, key: fi.key, animationId: input.animationId }
  const { hide, dot, points, className, top, left, xAxis, yAxis, width, height, isAnimationActive, id } = props
  if (hide || !points || !points.length) return null
  const s = itemStore(store, `line-${fi.item.index}`, true)
  if (props.animationId !== s.animationId) {
    s.animationId = props.animationId
    s.prevPoints = s.curPoints
    s.curPoints = points
  } else if (points !== s.curPoints) {
    s.curPoints = points
  }
  const { prevPoints } = s
  const { type, layout, connectNulls, strokeDasharray, animateNewValues } = props
  const hasSinglePoint = points.length === 1
  const needClipX = xAxis && xAxis.allowDataOverflow
  const needClipY = yAxis && yAxis.allowDataOverflow
  const needClip = needClipX || needClipY
  const clipPathId = isNil(id) ? `${uid}-line-${fi.item.index}` : id
  const totalLength = isAnimationActive && !hasSinglePoint ? totalLengthOf(getCurvePath({ type, points, layout, connectNulls })) : 0
  const animating =
    isAnimationActive && points.length && ((!prevPoints && totalLength > 0) || !isEqual(prevPoints, points))
  const prog = progress(input, props)
  if (animating) s.finished = prog.started ? prog.ended : false
  const finished = s.finished !== false
  const dotProps0 = (dot && typeof dot === "object" ? pickSvgProps(dot) : null) ?? { r: 3, strokeWidth: 2 }
  const r = dotProps0.r ?? 3
  const strokeWidth = dotProps0.strokeWidth ?? 2
  const { clipDot = true } = hasClipDot(dot) ? dot : {}
  const dotSize = r * 2 + strokeWidth

  const curveStatically = (pts: Any, extra?: Any) => {
    const others = { ...props }
    for (const k of ["type", "layout", "connectNulls", "ref"]) delete others[k]
    return curvePath(h, {
      ...pickSvgProps(others),
      fill: "none",
      className: "recharts-line-curve",
      clipPath: needClip ? `url(#clipPath-${clipPathId})` : null,
      points: pts,
      ...extra,
      type,
      layout,
      connectNulls
    })
  }

  const renderCurve = () => {
    if (!animating) return curveStatically(points)
    const t = prog.t
    if (prevPoints) {
      const factor = prevPoints.length / points.length
      const step = points.map((entry: Any, index: number) => {
        const prev = prevPoints[Math.floor(index * factor)]
        if (prev) return { ...entry, x: interpolateNumber(prev.x, entry.x)(t), y: interpolateNumber(prev.y, entry.y)(t) }
        if (animateNewValues) {
          return { ...entry, x: interpolateNumber(width * 2, entry.x)(t), y: interpolateNumber(height / 2, entry.y)(t) }
        }
        return { ...entry, x: entry.x, y: entry.y }
      })
      return curveStatically(step)
    }
    const curLength = interpolateNumber(0, totalLength)(t)
    const dash = strokeDasharray
      ? strokeDasharrayOf(curLength, totalLength, `${strokeDasharray}`.split(/[,\s]+/gim).map((num) => parseFloat(num)))
      : simpleDasharray(totalLength, curLength)
    return curveStatically(points, { strokeDasharray: dash })
  }

  const renderDots = () => {
    if (isAnimationActive && !finished) return null
    const lineProps = pickSvgProps(props)
    const custom = pickSvgProps(dot)
    const dots = points.map((entry: Any, i: number) => {
      const p = {
        r: 3,
        ...lineProps,
        ...custom,
        index: i,
        cx: entry.x,
        cy: entry.y,
        value: entry.value,
        dataKey: props.dataKey,
        payload: entry.payload,
        points
      }
      if (typeof dot === "function") return resolveElement(h, dot({ ...p, h }))
      return dotEl(h, { ...p, className: clsx("recharts-line-dot", typeof dot !== "boolean" ? dot?.className : "") })
    })
    return layer(h, "recharts-line-dots", needClip ? { "clip-path": `url(#clipPath-${clipDot ? "" : "dots-"}${clipPathId})` } : undefined).children(flat(dots))
  }

  const defs =
    needClipX || needClipY
      ? h.defs.children(
        h.clipPath.attrs({ id: `clipPath-${clipPathId}` }).children(
          h.rect.attrs({
            x: String(needClipX ? left : left - width / 2),
            y: String(needClipY ? top : top - height / 2),
            width: String(needClipX ? width : width * 2),
            height: String(needClipY ? height : height * 2)
          })
        ),
        !clipDot &&
          h.clipPath.attrs({ id: `clipPath-dots-${clipPathId}` }).children(
            h.rect.attrs({
              x: String(left - dotSize / 2),
              y: String(top - dotSize / 2),
              width: String(width + dotSize),
              height: String(height + dotSize)
            })
          )
      )
      : null

  return layer(h, clsx("recharts-line", className)).children(
    defs,
    !hasSinglePoint && renderCurve(),
    (hasSinglePoint || dot) && renderDots(),
    (!isAnimationActive || finished) && renderLabelLists(h, fi.item.el, props, points)
  )
}

// -----------------------------------------------------------------------------
// Bar
// -----------------------------------------------------------------------------

const barRectangle = (h: Any, props: Any, option: Any, isActive: boolean) => {
  let shape: Any
  if (typeof option === "function") {
    shape = resolveElement(h, option({ ...props, h }))
  } else if (option && typeof option === "object" && option !== true) {
    const { x: xProp, y: yProp, ...rest } = option
    const x = parseInt(`${xProp}`, 10)
    const y = parseInt(`${yProp}`, 10)
    const height = parseInt(`${props.height || rest.height}`, 10)
    const width = parseInt(`${props.width || rest.width}`, 10)
    shape = rectPath(h, { ...props, ...rest, ...(x ? { x } : {}), ...(y ? { y } : {}), height, width, name: props.name, radius: props.radius })
  } else {
    shape = rectPath(h, props)
  }
  return isActive ? layer(h, "recharts-active-bar").children(shape) : shape
}

const renderBar = (input: RenderInput, fi: FormattedItem): Any => {
  const { h, uid, store, tooltip } = input
  const props: Any = { ...fi.item.props, ...fi.props, key: fi.key, animationId: input.animationId }
  const { hide, data, className, xAxis, yAxis, left, top, width, height, isAnimationActive, background, id, layout } = props
  if (hide || !data || !data.length) return null
  const s = itemStore(store, `bar-${fi.item.index}`, false)
  if (props.animationId !== s.animationId) {
    s.animationId = props.animationId
    s.prevData = s.curData
    s.curData = data
  } else if (data !== s.curData) {
    s.curData = data
  }
  const { prevData } = s
  const animating = isAnimationActive && data && data.length && (!prevData || !isEqual(prevData, data))
  const prog = progress(input, props)
  if (animating && prog.started) s.finished = prog.ended
  const finished = s.finished === true
  const needClipX = xAxis && xAxis.allowDataOverflow
  const needClipY = yAxis && yAxis.allowDataOverflow
  const needClip = needClipX || needClipY
  const clipPathId = isNil(id) ? `${uid}-bar-${fi.item.index}` : id
  const activeIndex: number | undefined = props.activeIndex !== undefined
    ? props.activeIndex
    : props.activeBar && tooltip.active && tooltip.data && tooltip.data.activeTooltipIndex >= 0
    ? tooltip.data.activeTooltipIndex
    : undefined
  const baseProps = pickSvgProps(props)

  const rectangles = (rows: ReadonlyArray<Any>) =>
    rows.map((entry, i) => {
      const isActive = i === activeIndex
      const option = isActive ? props.activeBar : props.shape
      const rectProps = { ...baseProps, ...entry, isActive, index: i, dataKey: props.dataKey }
      return layer(h, "recharts-bar-rectangle").children(barRectangle(h, rectProps, option, isActive))
    })

  let rects: Any
  if (animating) {
    const t = prog.t
    const step = data.map((entry: Any, index: number) => {
      const prev = prevData && prevData[index]
      if (prev) {
        return {
          ...entry,
          x: interpolateNumber(prev.x, entry.x)(t),
          y: interpolateNumber(prev.y, entry.y)(t),
          width: interpolateNumber(prev.width, entry.width)(t),
          height: interpolateNumber(prev.height, entry.height)(t)
        }
      }
      if (layout === "horizontal") {
        const hh = interpolateNumber(0, entry.height)(t)
        return { ...entry, y: entry.y + entry.height - hh, height: hh }
      }
      return { ...entry, width: interpolateNumber(0, entry.width)(t) }
    })
    rects = layer(h, undefined).children(rectangles(step))
  } else {
    rects = rectangles(data)
  }

  const backgroundEls = background
    ? flat(data.map((entry: Any, i: number) => {
      const { value: _v, background: bg, ...rest } = entry
      void _v
      if (!bg) return null
      const bp = {
        ...pickSvgProps(rest),
        fill: "#eee",
        ...bg,
        ...pickSvgProps(background),
        dataKey: props.dataKey,
        index: i,
        className: "recharts-bar-background-rectangle"
      }
      return barRectangle(h, bp, background, i === activeIndex)
    }))
    : null

  const defs =
    needClipX || needClipY
      ? h.defs.children(
        h.clipPath.attrs({ id: `clipPath-${clipPathId}` }).children(
          h.rect.attrs({
            x: String(needClipX ? left : left - width / 2),
            y: String(needClipY ? top : top - height / 2),
            width: String(needClipX ? width : width * 2),
            height: String(needClipY ? height : height * 2)
          })
        )
      )
      : null

  return layer(h, clsx("recharts-bar", className)).children(
    defs,
    layer(h, "recharts-bar-rectangles", needClip ? { "clip-path": `url(#clipPath-${clipPathId})` } : undefined).children(
      backgroundEls,
      rects
    ),
    (!isAnimationActive || finished) && renderLabelLists(h, fi.item.el, props, data)
  )
}

// -----------------------------------------------------------------------------
// Tooltip: cursor, active dots, wrapper
// -----------------------------------------------------------------------------

const renderCursor = (input: RenderInput, tooltipEl: ChartElement) => {
  const { h, state, tooltip } = input
  const { offset } = state
  const cursor = tooltipEl.props.cursor ?? true
  const data = tooltip.data
  const isActive = tooltipEl.props.active ?? tooltip.active
  if (!cursor || !isActive || !data || !data.activeCoordinate) return null
  const layout = state.props.layout
  const coordinate = data.activeCoordinate
  const base = { stroke: "#ccc", pointerEvents: "none", ...offset }
  const cursorProps = typeof cursor === "object" ? cursor : {}
  const className = clsx("recharts-tooltip-cursor", (cursorProps as Any).className)
  if (state.polar) {
    // The cursor of a polar chart exists for axis tooltips only.
    if (state.polar.tooltipEventType !== "axis") return null
    if (layout === "radial") {
      const { cx, cy, radius, startAngle, endAngle } = coordinate
      return sectorEl(h, {
        ...base,
        cx,
        cy,
        startAngle,
        endAngle,
        innerRadius: radius,
        outerRadius: radius,
        ...pickSvgProps(cursorProps),
        className
      })
    }
    if (coordinate.cx == null || coordinate.cy == null) return null
    const innerPoint = polarToCartesian(coordinate.cx, coordinate.cy, coordinate.innerRadius, coordinate.angle)
    const outerPoint = polarToCartesian(coordinate.cx, coordinate.cy, coordinate.outerRadius, coordinate.angle)
    return curvePath(h, { ...base, points: [innerPoint, outerPoint], ...pickSvgProps(cursorProps), className })
  }
  if (state.chartName === "BarChart") {
    const half = (state.tooltipAxisBandSize ?? 0) / 2
    const rect = {
      stroke: "none",
      fill: "#ccc",
      x: layout === "horizontal" ? coordinate.x - half : offset.left + 0.5,
      y: layout === "horizontal" ? offset.top + 0.5 : coordinate.y - half,
      width: layout === "horizontal" ? state.tooltipAxisBandSize : offset.width - 1,
      height: layout === "horizontal" ? offset.height - 1 : state.tooltipAxisBandSize
    }
    return rectPath(h, { ...base, ...rect, ...pickSvgProps(cursorProps), className })
  }
  let x1: number, y1: number, x2: number, y2: number
  if (layout === "horizontal") {
    x1 = x2 = coordinate.x
    y1 = offset.top
    y2 = offset.top + offset.height
  } else {
    y1 = y2 = coordinate.y
    x1 = offset.left
    x2 = offset.left + offset.width
  }
  return curvePath(h, {
    ...base,
    points: [{ x: x1, y: y1 }, { x: x2, y: y2 }],
    ...pickSvgProps(cursorProps),
    className
  })
}

const renderActiveDots = (input: RenderInput, fi: FormattedItem) => {
  const { h, tooltip } = input
  const data = tooltip.data
  if (!tooltip.active || !data || data.activeTooltipIndex < 0) return null
  const props: Any = { ...fi.item.props, ...fi.props }
  const { activeDot, hide, activeBar } = props
  if (hide || !(activeDot || activeBar)) return null
  if (activeBar) return null
  const { points, isRange, baseLine } = props
  const tooltipAxis = input.state.tooltipAxis
  let activePoint: Any
  let basePoint: Any
  if (tooltipAxis.dataKey && !tooltipAxis.allowDuplicatedCategory) {
    const find = (list: Any) =>
      list && list.find((p: Any) => getValueByDataKey(p.payload, tooltipAxis.dataKey) === data.activeLabel)
    activePoint = find(points)
    basePoint = isRange && baseLine && find(baseLine)
  } else {
    activePoint = points?.[data.activeTooltipIndex]
    basePoint = isRange && baseLine && baseLine[data.activeTooltipIndex]
  }
  if (isNil(activePoint)) return null
  const dotProps: Any = {
    index: fi.item.index,
    dataKey: props.dataKey,
    cx: activePoint.x,
    cy: activePoint.y,
    r: 4,
    fill: getMainColorOfGraphicItem(fi.item),
    strokeWidth: 2,
    stroke: "#fff",
    payload: activePoint.payload,
    value: activePoint.value,
    ...pickSvgProps(activeDot)
  }
  const one = (p: Any) => {
    const dotEl_ = typeof activeDot === "function" ? resolveElement(h, activeDot({ ...p, h })) : dotEl(h, p)
    return layer(h, "recharts-active-dot").children(dotEl_)
  }
  return [one(dotProps), basePoint ? one({ ...dotProps, cx: basePoint.x, cy: basePoint.y }) : null]
}

const TOOLTIP_PREFIX = "recharts-tooltip-wrapper"

const getTooltipTranslateXY = (
  key: "x" | "y",
  coordinate: Any,
  tooltipDimension: number,
  offsetTopLeft: number,
  position: Any,
  allowEscapeViewBox: Any,
  reverseDirection: Any,
  viewBox: Any,
  viewBoxDimension: number
) => {
  if (position && isNumber(position[key])) return position[key] as number
  const negative = coordinate[key] - tooltipDimension - offsetTopLeft
  const positive = coordinate[key] + offsetTopLeft
  if (allowEscapeViewBox[key]) return reverseDirection[key] ? negative : positive
  if (reverseDirection[key]) {
    if (negative < viewBox[key]) return Math.max(positive, viewBox[key])
    return Math.max(negative, viewBox[key])
  }
  const tooltipBoundary = positive + tooltipDimension
  const viewBoxBoundary = viewBox[key] + viewBoxDimension
  if (tooltipBoundary > viewBoxBoundary) return Math.max(negative, viewBox[key])
  return Math.max(positive, viewBox[key])
}

const renderTooltipWrapper = (input: RenderInput, tooltipEl: ChartElement) => {
  const { h, state, tooltip, config } = input
  const props: Any = {
    cursor: true,
    offset: 10,
    animationDuration: 400,
    animationEasing: "ease",
    isAnimationActive: true,
    filterNull: true,
    allowEscapeViewBox: { x: false, y: false },
    reverseDirection: { x: false, y: false },
    useTranslate3d: false,
    wrapperStyle: {},
    ...strip(tooltipEl.props)
  }
  const active: boolean = props.active ?? tooltip.active
  const data = tooltip.data
  const coordinate = data ? data.activeCoordinate : { x: 0, y: 0 }
  const label = data ? data.activeLabel : undefined
  const rawPayload: Array<Any> = active && data && data.activePayload ? data.activePayload : []
  let payload = rawPayload
  if (props.filterNull && payload.length) {
    payload = payload.filter((entry) => entry.value != null && (entry.hide !== true || props.includeHidden))
  }
  const hasPayload = payload.length > 0
  const { offset } = state
  const viewBox = { ...offset, x: offset.left, y: offset.top }
  const box = tooltip.box
  let cssProperties: Record<string, string>
  let translateX: number | undefined
  let translateY: number | undefined
  if (box.height > 0 && box.width > 0 && coordinate) {
    translateX = getTooltipTranslateXY("x", coordinate, box.width, props.offset, props.position, props.allowEscapeViewBox, props.reverseDirection, viewBox, viewBox.width)
    translateY = getTooltipTranslateXY("y", coordinate, box.height, props.offset, props.position, props.allowEscapeViewBox, props.reverseDirection, viewBox, viewBox.height)
    cssProperties = {
      transform: props.useTranslate3d ? `translate3d(${translateX}px, ${translateY}px, 0)` : `translate(${translateX}px, ${translateY}px)`
    }
  } else {
    cssProperties = { visibility: "hidden" }
  }
  const classes = clsx(
    TOOLTIP_PREFIX,
    isNumber(translateX) && coordinate && isNumber(coordinate.x) && translateX >= coordinate.x && `${TOOLTIP_PREFIX}-right`,
    isNumber(translateX) && coordinate && isNumber(coordinate.x) && translateX < coordinate.x && `${TOOLTIP_PREFIX}-left`,
    isNumber(translateY) && coordinate && isNumber(coordinate.y) && translateY >= coordinate.y && `${TOOLTIP_PREFIX}-bottom`,
    isNumber(translateY) && coordinate && isNumber(coordinate.y) && translateY < coordinate.y && `${TOOLTIP_PREFIX}-top`
  )
  // The order the browser serializes what React sets: the first render's `visibility`, the rest, then the
  // transform that the measured box adds and the transition of an active tooltip.
  const style: Record<string, string | number> = {
    visibility: !tooltip.dismissed && active && hasPayload ? "visible" : "hidden",
    pointerEvents: "none",
    position: "absolute",
    top: 0,
    left: 0,
    ...(cssProperties.transform === undefined ? {} : { transform: cssProperties.transform }),
    ...(props.isAnimationActive && active ? { transition: props.animationEasing === "ease" ? `transform ${props.animationDuration}ms` : `transform ${props.animationDuration}ms ${props.animationEasing}` } : {}),
    ...props.wrapperStyle
  }
  // recharts' `getUniqPayload` (`payloadUniqBy`), applied after the null filter.
  if (props.filterNull && payload.length) payload = [...uniqPayload(payload, props.payloadUniqBy, (entry) => entry.dataKey)]
  const content =
    typeof props.content === "function"
      ? resolveElement(h, props.content({ h, ...props, active, payload, label, coordinate, config, props }))
      : renderDefaultTooltipContent(h, {
        separator: " : ",
        contentStyle: {},
        itemStyle: {},
        labelStyle: {},
        ...props,
        active,
        payload,
        label,
        coordinate,
        accessibilityLayer: state.props.accessibilityLayer ?? false
      })
  return input.hooks.tooltip(
    h.div.attrs({ tabindex: "-1", class: classes }).attr("style", styleText(style)).children(content),
    active
  )
}

// -----------------------------------------------------------------------------
// Legend
// -----------------------------------------------------------------------------

/** The entries the legend lists (its payload after `payloadUniqBy`), as its events index them. */
export const getLegendEntries = (state: ChartState): ReadonlyArray<Any> => {
  const legendEl = state.children.find((c) => c.$ === "Legend")
  if (!legendEl) return []
  return uniqPayload(getLegendPayload(state), legendEl.props.payloadUniqBy, (entry) => entry.value)
}

const renderLegend = (input: RenderInput, legendEl: ChartElement) => {
  const { h, state, legendBox, config } = input
  const margin = state.props.margin || {}
  const chartWidth = state.width
  const chartHeight = state.height
  const legendWidth = chartWidth - (margin.left || 0) - (margin.right || 0)
  const legendProps: Any = { ...LEGEND_DEFAULTS, ...strip(legendEl.props) }
  const payload = getLegendPayload(state)
  const withSize =
    legendProps.layout === "vertical" && isNumber(legendEl.props.height)
      ? { height: legendEl.props.height }
      : legendProps.layout === "horizontal"
      ? { width: legendEl.props.width || legendWidth }
      : {}
  const props: Any = { ...legendProps, ...withSize, payload, chartWidth, chartHeight, margin }
  const { width, height, wrapperStyle, align, verticalAlign, layout } = props
  const box = legendBox && legendBox.width >= 0 && legendBox.height >= 0 ? legendBox : { width: 0, height: 0 }
  const position: Record<string, number> = {}
  if (!wrapperStyle || ((wrapperStyle.left === undefined || wrapperStyle.left === null) && (wrapperStyle.right === undefined || wrapperStyle.right === null))) {
    if (align === "center" && layout === "vertical") position.left = ((chartWidth || 0) - box.width) / 2
    else if (align === "right") position.right = (margin && margin.right) || 0
    else position.left = (margin && margin.left) || 0
  }
  if (!wrapperStyle || ((wrapperStyle.top === undefined || wrapperStyle.top === null) && (wrapperStyle.bottom === undefined || wrapperStyle.bottom === null))) {
    if (verticalAlign === "middle") position.top = ((chartHeight || 0) - box.height) / 2
    else if (verticalAlign === "bottom") position.bottom = (margin && margin.bottom) || 0
    else position.top = (margin && margin.top) || 0
  }
  const outer: Record<string, string | number> = {
    position: "absolute",
    width: width ? `${width}px` : "auto",
    height: height ? `${height}px` : "auto",
    ...Object.fromEntries(Object.entries(position).map(([k, v]) => [k, `${v}px`])),
    ...wrapperStyle
  }
  const uniq = uniqPayload(payload, props.payloadUniqBy, (entry) => entry.value)
  const content = typeof props.content === "function"
    ? resolveElement(h, props.content({ h, ...props, payload: uniq, config, props }))
    : renderDefaultLegendContent(h, { ...props, payload: uniq }, { symbolPath, resolve: resolveElement, event: input.legendEvent })
  return input.hooks.legend(
    h.div.attrs({ class: "recharts-legend-wrapper" }).attr("style", styleText(outer)).children(content)
  )
}

// -----------------------------------------------------------------------------
// Surface
// -----------------------------------------------------------------------------

const surface = (input: RenderInput) => {
  const { h, state, uid } = input
  const { offset } = state
  const clipPathId = `${uid}-clip`
  const out: Array<Any> = [
    h.defs.children(
      h.clipPath.attrs({ id: clipPathId }).children(
        h.rect.attrs({
          x: String(offset.left),
          y: String(offset.top),
          height: String(offset.height),
          width: String(offset.width)
        })
      )
    )
  ]
  const seen = new Set<string>()
  const byChild = new Map<ChartElement, FormattedItem>()
  for (const fi of state.formattedItems) byChild.set(fi.item.el, fi)
  for (const child of state.children) {
    switch (child.$) {
      case "CartesianGrid":
        if (!seen.has("CartesianGrid")) {
          seen.add("CartesianGrid")
          out.push(renderGrid(input, child))
        }
        break
      case "XAxis":
        out.push(renderAxis(input, child, "xAxis"))
        break
      case "YAxis":
        out.push(renderAxis(input, child, "yAxis"))
        break
      case "Area":
      case "Line":
      case "Bar": {
        const fi = byChild.get(child)
        if (!fi) break
        out.push(child.$ === "Area" ? renderArea(input, fi) : child.$ === "Line" ? renderLine(input, fi) : renderBar(input, fi))
        out.push(renderActiveDots(input, fi))
        break
      }
      case "Pie":
      case "Radar":
      case "RadialBar": {
        const fi = byChild.get(child)
        if (!fi) break
        out.push(child.$ === "Pie" ? renderPie(input, fi) : child.$ === "Radar" ? renderRadar(input, fi) : renderRadialBar(input, fi))
        out.push(renderActiveDots(input, fi))
        break
      }
      case "PolarGrid":
        if (!seen.has("PolarGrid")) {
          seen.add("PolarGrid")
          out.push(renderPolarGrid(input, child))
        }
        break
      case "PolarAngleAxis":
        out.push(renderPolarAngleAxis(input, child))
        break
      case "PolarRadiusAxis":
        out.push(renderPolarRadiusAxis(input, child))
        break
      case "Tooltip":
        if (!seen.has("Tooltip")) {
          seen.add("Tooltip")
          out.push(renderCursor(input, child))
        }
        break
      case "Svg":
        out.push(child.props.render(h))
        break
      default:
        break
    }
  }
  return out.flat(Infinity).filter(Boolean)
}

export interface Rendered {
  readonly svg: Any
  readonly legend: Any
  readonly tooltip: Any
}

/** A `<title>` / `<desc>` child list: the text, or nothing (an empty string makes no node). */
const textOf = (value: unknown): Array<string> => (value === undefined || value === null || value === "" ? [] : [String(value)])

export const renderChart = (input: RenderInput): Rendered => {
  const { h, state } = input
  const { width, height } = state
  const accessibility = state.props.accessibilityLayer
  const svg = h.svg
    .attrs({
      class: "recharts-surface",
      width: String(width),
      height: String(height),
      viewBox: `0 0 ${width} ${height}`,
      style: "width: 100%; height: 100%;",
      ...(accessibility ? { tabindex: String(state.props.tabIndex ?? 0), role: String(state.props.role ?? "application") } : {})
    })
    .children(
      h.el("title").children(...textOf(state.props.title)),
      h.el("desc").children(...textOf(state.props.desc)),
      surface(input)
    )
  const legendEl = state.children.find((c) => c.$ === "Legend")
  const tooltipEl = state.children.find((c) => c.$ === "Tooltip")
  return {
    svg,
    legend: legendEl ? renderLegend(input, legendEl) : null,
    tooltip: tooltipEl ? renderTooltipWrapper(input, tooltipEl) : null
  }
}


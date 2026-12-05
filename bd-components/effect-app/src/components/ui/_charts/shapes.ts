/**
 * Pure shape helpers: recharts' `filterProps`, `Rectangle` path, `Curve`
 * path (d3-shape) and `Dot`. Each returns an attribute record that the
 * renderer puts on an SVG element.
 */
import {
  area as shapeArea,
  curveBasis,
  curveBasisClosed,
  curveBasisOpen,
  curveBumpX,
  curveBumpY,
  curveLinear,
  curveLinearClosed,
  curveMonotoneX,
  curveMonotoneY,
  curveNatural,
  curveStep,
  curveStepAfter,
  curveStepBefore,
  line as shapeLine,
  symbol as shapeSymbol,
  symbolCircle,
  symbolCross,
  symbolDiamond,
  symbolSquare,
  symbolStar,
  symbolTriangle,
  symbolWye
} from "d3-shape"
import { getPercentValue, isNumber, mathSign } from "./numeric.ts"
import { polarToCartesian, RADIAN } from "./polar.ts"

export type Attrs = Record<string, string>

// -----------------------------------------------------------------------------
// filterProps
// -----------------------------------------------------------------------------

const ARIA = [
  "activedescendant", "atomic", "autocomplete", "busy", "checked", "colcount", "colindex", "colspan", "controls",
  "current", "describedby", "details", "disabled", "errormessage", "expanded", "flowto", "haspopup", "hidden",
  "invalid", "keyshortcuts", "label", "labelledby", "level", "live", "modal", "multiline", "multiselectable",
  "orientation", "owns", "placeholder", "posinset", "pressed", "readonly", "relevant", "required", "roledescription",
  "rowcount", "rowindex", "rowspan", "selected", "setsize", "sort", "valuemax", "valuemin", "valuenow", "valuetext"
].map((a) => `aria-${a}`)

const SVG_KEYS = new Set<string>([
  ...ARIA, "className", "color", "height", "id", "lang", "max", "media", "method", "min", "name", "style", "target",
  "width", "role", "tabIndex", "accentHeight", "accumulate", "additive", "alignmentBaseline", "allowReorder",
  "alphabetic", "amplitude", "arabicForm", "ascent", "attributeName", "attributeType", "autoReverse", "azimuth",
  "baseFrequency", "baselineShift", "baseProfile", "bbox", "begin", "bias", "by", "calcMode", "capHeight", "clip",
  "clipPath", "clipPathUnits", "clipRule", "colorInterpolation", "colorInterpolationFilters", "colorProfile",
  "colorRendering", "contentScriptType", "contentStyleType", "cursor", "cx", "cy", "d", "decelerate", "descent",
  "diffuseConstant", "direction", "display", "divisor", "dominantBaseline", "dur", "dx", "dy", "edgeMode",
  "elevation", "enableBackground", "end", "exponent", "externalResourcesRequired", "fill", "fillOpacity", "fillRule",
  "filter", "filterRes", "filterUnits", "floodColor", "floodOpacity", "focusable", "fontFamily", "fontSize",
  "fontSizeAdjust", "fontStretch", "fontStyle", "fontVariant", "fontWeight", "format", "from", "fx", "fy", "g1", "g2",
  "glyphName", "glyphOrientationHorizontal", "glyphOrientationVertical", "glyphRef", "gradientTransform",
  "gradientUnits", "hanging", "horizAdvX", "horizOriginX", "href", "ideographic", "imageRendering", "in2", "in",
  "intercept", "k1", "k2", "k3", "k4", "k", "kernelMatrix", "kernelUnitLength", "kerning", "keyPoints", "keySplines",
  "keyTimes", "lengthAdjust", "letterSpacing", "lightingColor", "limitingConeAngle", "local", "markerEnd",
  "markerHeight", "markerMid", "markerStart", "markerUnits", "markerWidth", "mask", "maskContentUnits", "maskUnits",
  "mathematical", "mode", "numOctaves", "offset", "opacity", "operator", "order", "orient", "orientation", "origin",
  "overflow", "overlinePosition", "overlineThickness", "paintOrder", "panose1", "pathLength", "patternContentUnits",
  "patternTransform", "patternUnits", "pointerEvents", "pointsAtX", "pointsAtY", "pointsAtZ", "preserveAlpha",
  "preserveAspectRatio", "primitiveUnits", "r", "radius", "refX", "refY", "renderingIntent", "repeatCount",
  "repeatDur", "requiredExtensions", "requiredFeatures", "restart", "result", "rotate", "rx", "ry", "seed",
  "shapeRendering", "slope", "spacing", "specularConstant", "specularExponent", "speed", "spreadMethod",
  "startOffset", "stdDeviation", "stemh", "stemv", "stitchTiles", "stopColor", "stopOpacity",
  "strikethroughPosition", "strikethroughThickness", "string", "stroke", "strokeDasharray", "strokeDashoffset",
  "strokeLinecap", "strokeLinejoin", "strokeMiterlimit", "strokeOpacity", "strokeWidth", "surfaceScale",
  "systemLanguage", "tableValues", "targetX", "targetY", "textAnchor", "textDecoration", "textLength",
  "textRendering", "to", "transform", "u1", "u2", "underlinePosition", "underlineThickness", "unicode", "unicodeBidi",
  "unicodeRange", "unitsPerEm", "vAlphabetic", "values", "vectorEffect", "version", "vertAdvY", "vertOriginX",
  "vertOriginY", "vHanging", "vIdeographic", "viewTarget", "visibility", "vMathematical", "widths", "wordSpacing",
  "writingMode", "x1", "x2", "x", "xChannelSelector", "xHeight", "xlinkActuate", "xlinkArcrole", "xlinkHref",
  "xlinkRole", "xlinkShow", "xlinkTitle", "xlinkType", "xmlBase", "xmlLang", "xmlns", "xmlnsXlink", "xmlSpace", "y1",
  "y2", "y", "yChannelSelector", "z", "zoomAndPan", "angle"
])

/** React turns these camelCase props into dashed attributes. */
const DASHED = new Set<string>([
  "accentHeight", "alignmentBaseline", "arabicForm", "baselineShift", "capHeight", "clipPath", "clipRule",
  "colorInterpolation", "colorInterpolationFilters", "colorProfile", "colorRendering", "dominantBaseline",
  "enableBackground", "fillOpacity", "fillRule", "floodColor", "floodOpacity", "fontFamily", "fontSize",
  "fontSizeAdjust", "fontStretch", "fontStyle", "fontVariant", "fontWeight", "glyphName",
  "glyphOrientationHorizontal", "glyphOrientationVertical", "horizAdvX", "horizOriginX", "imageRendering",
  "letterSpacing", "lightingColor", "markerEnd", "markerMid", "markerStart", "overlinePosition", "overlineThickness",
  "paintOrder", "panose1", "pointerEvents", "renderingIntent", "shapeRendering", "stopColor", "stopOpacity",
  "strikethroughPosition", "strikethroughThickness", "strokeDasharray", "strokeDashoffset", "strokeLinecap",
  "strokeLinejoin", "strokeMiterlimit", "strokeOpacity", "strokeWidth", "textAnchor", "textDecoration",
  "textRendering", "underlinePosition", "underlineThickness", "unicodeBidi", "unicodeRange", "unitsPerEm",
  "vAlphabetic", "vHanging", "vIdeographic", "vMathematical", "vectorEffect", "vertAdvY", "vertOriginX",
  "vertOriginY", "wordSpacing", "writingMode", "xHeight"
])

const attrName = (key: string): string => {
  if (key === "className") return "class"
  if (key === "tabIndex") return "tabindex"
  if (key === "xlinkHref") return "xlink:href"
  if (DASHED.has(key)) return key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
  return key
}

const valueOf = (v: unknown): string | undefined => {
  if (v === undefined || v === null || v === false || typeof v === "function") return undefined
  if (typeof v === "object") {
    if (Array.isArray(v)) return v.join(" ")
    return undefined
  }
  return String(v)
}

export const isSvgKey = (key: string) => key.startsWith("data-") || SVG_KEYS.has(key)

/** recharts `filterProps(props, false)` as DOM attributes (functions and non-SVG keys are dropped). */
export const filterProps = (props: unknown): Attrs => {
  const out: Attrs = {}
  if (!props || typeof props !== "object" || Array.isArray(props)) return out
  for (const key of Object.keys(props as any)) {
    if (!isSvgKey(key)) continue
    const v = valueOf((props as any)[key])
    if (v !== undefined && key !== "style") out[attrName(key)] = v
  }
  return out
}

/** Like `filterProps`, but keeps keys by their prop name (to merge props before they become attributes). */
export const pickSvgProps = (props: unknown): Record<string, any> => {
  const out: Record<string, any> = {}
  if (!props || typeof props !== "object" || Array.isArray(props)) return out
  for (const key of Object.keys(props as any)) {
    if (isSvgKey(key) && typeof (props as any)[key] !== "function") out[key] = (props as any)[key]
  }
  return out
}

/** Converts merged props (camelCase keys) into DOM attributes. */
export const toAttrs = (props: Record<string, any>): Attrs => {
  const out: Attrs = {}
  for (const key of Object.keys(props)) {
    if (key === "style") continue
    const v = valueOf(props[key])
    if (v !== undefined) out[attrName(key)] = v
  }
  return out
}

// -----------------------------------------------------------------------------
// Rectangle
// -----------------------------------------------------------------------------

export const getRectanglePath = (x: number, y: number, width: number, height: number, radius: number | ReadonlyArray<number>): string => {
  const maxRadius = Math.min(Math.abs(width) / 2, Math.abs(height) / 2)
  const ySign = height >= 0 ? 1 : -1
  const xSign = width >= 0 ? 1 : -1
  const clockWise = (height >= 0 && width >= 0) || (height < 0 && width < 0) ? 1 : 0
  let path: string
  if (maxRadius > 0 && Array.isArray(radius)) {
    const r = [0, 0, 0, 0]
    for (let i = 0; i < 4; i++) r[i] = radius[i]! > maxRadius ? maxRadius : radius[i]!
    path = `M${x},${y + ySign * r[0]!}`
    if (r[0]! > 0) path += `A ${r[0]},${r[0]},0,0,${clockWise},${x + xSign * r[0]!},${y}`
    path += `L ${x + width - xSign * r[1]!},${y}`
    if (r[1]! > 0) path += `A ${r[1]},${r[1]},0,0,${clockWise},\n        ${x + width},${y + ySign * r[1]!}`
    path += `L ${x + width},${y + height - ySign * r[2]!}`
    if (r[2]! > 0) path += `A ${r[2]},${r[2]},0,0,${clockWise},\n        ${x + width - xSign * r[2]!},${y + height}`
    path += `L ${x + xSign * r[3]!},${y + height}`
    if (r[3]! > 0) path += `A ${r[3]},${r[3]},0,0,${clockWise},\n        ${x},${y + height - ySign * r[3]!}`
    path += "Z"
  } else if (maxRadius > 0 && typeof radius === "number" && radius === +radius && radius > 0) {
    const r = Math.min(maxRadius, radius)
    path = `M ${x},${y + ySign * r}\n            A ${r},${r},0,0,${clockWise},${x + xSign * r},${y}\n            L ${x + width - xSign * r},${y}\n            A ${r},${r},0,0,${clockWise},${x + width},${y + ySign * r}\n            L ${x + width},${y + height - ySign * r}\n            A ${r},${r},0,0,${clockWise},${x + width - xSign * r},${y + height}\n            L ${x + xSign * r},${y + height}\n            A ${r},${r},0,0,${clockWise},${x},${y + height - ySign * r} Z`
  } else {
    path = `M ${x},${y} h ${width} v ${height} h ${-width} Z`
  }
  return path
}

/**
 * The attributes of recharts' `<Rectangle>`: `filterProps(props, true)` plus
 * the class and the path. Returns `null` for a rectangle that draws nothing.
 */
export const rectangleAttrs = (rectangleProps: Record<string, any>): Attrs | null => {
  const props = { x: 0, y: 0, width: 0, height: 0, radius: 0, ...rectangleProps }
  const { x, y, width, height, radius } = props
  const className = (rectangleProps as any).className
  if (x !== +x || y !== +y || width !== +width || height !== +height || width === 0 || height === 0) return null
  const attrs = toAttrs(pickSvgProps(props))
  attrs.class = ["recharts-rectangle", className].filter(Boolean).join(" ")
  attrs.d = getRectanglePath(x, y, width, height, radius)
  return attrs
}

// -----------------------------------------------------------------------------
// Curve
// -----------------------------------------------------------------------------

const CURVE_FACTORIES: Record<string, any> = {
  curveBasisClosed, curveBasisOpen, curveBasis, curveBumpX, curveBumpY, curveLinearClosed, curveLinear,
  curveMonotoneX, curveMonotoneY, curveNatural, curveStep, curveStepAfter, curveStepBefore
}

const defined = (p: any) => p.x === +p.x && p.y === +p.y
const getX = (p: any) => p.x
const getY = (p: any) => p.y

const getCurveFactory = (type: unknown, layout?: string) => {
  if (typeof type === "function") return type
  const name = `curve${String(type).charAt(0).toUpperCase()}${String(type).slice(1)}`
  if ((name === "curveMonotone" || name === "curveBump") && layout) {
    return CURVE_FACTORIES[`${name}${layout === "vertical" ? "Y" : "X"}`]
  }
  return CURVE_FACTORIES[name] || curveLinear
}

export interface CurvePathInput {
  type?: unknown
  points?: ReadonlyArray<any>
  baseLine?: any
  layout?: string | undefined
  connectNulls?: boolean | undefined
}

/** recharts `getPath` of `shape/Curve`. */
export const getCurvePath = ({ type = "linear", points = [], baseLine, layout, connectNulls = false }: CurvePathInput): string | null => {
  const curveFactory = getCurveFactory(type, layout)
  const formatPoints = connectNulls ? points.filter((e) => defined(e)) : points
  let lineFunction: any
  if (Array.isArray(baseLine)) {
    const formatBaseLine = connectNulls ? baseLine.filter((b) => defined(b)) : baseLine
    const areaPoints = formatPoints.map((entry, index) => ({ ...entry, base: formatBaseLine[index] }))
    lineFunction =
      layout === "vertical"
        ? shapeArea<any>().y(getY).x1(getX).x0((d) => d.base.x)
        : shapeArea<any>().x(getX).y1(getY).y0((d) => d.base.y)
    lineFunction.defined(defined).curve(curveFactory)
    return lineFunction(areaPoints)
  }
  if (layout === "vertical" && isNumber(baseLine)) {
    lineFunction = shapeArea<any>().y(getY).x1(getX).x0(baseLine)
  } else if (isNumber(baseLine)) {
    lineFunction = shapeArea<any>().x(getX).y1(getY).y0(baseLine)
  } else {
    lineFunction = shapeLine<any>().x(getX).y(getY)
  }
  lineFunction.defined(defined).curve(curveFactory)
  return lineFunction(formatPoints)
}

/** The attributes of recharts' `<Curve>`; `null` when there is nothing to draw. */
export const curveAttrs = (props: Record<string, any>): Attrs | null => {
  const { className, points, path } = props
  if ((!points || !points.length) && !path) return null
  const realPath = points && points.length ? getCurvePath(props) : path
  const attrs = toAttrs(pickSvgProps(props))
  attrs.class = ["recharts-curve", className].filter(Boolean).join(" ")
  if (realPath !== null && realPath !== undefined) attrs.d = realPath
  return attrs
}

// -----------------------------------------------------------------------------
// Dot
// -----------------------------------------------------------------------------

export const dotAttrs = (props: Record<string, any>): Attrs | null => {
  const { cx, cy, r, className } = props
  if (cx === +cx && cy === +cy && r === +r) {
    const attrs = toAttrs(pickSvgProps(props))
    attrs.class = ["recharts-dot", className].filter(Boolean).join(" ")
    return attrs
  }
  return null
}

// -----------------------------------------------------------------------------
// Sector
// -----------------------------------------------------------------------------

const getDeltaAngle = (startAngle: number, endAngle: number) => {
  const sign = mathSign(endAngle - startAngle)
  const deltaAngle = Math.min(Math.abs(endAngle - startAngle), 359.999)
  return sign * deltaAngle
}

const getTangentCircle = ({ cx, cy, radius, angle, sign, isExternal, cornerRadius, cornerIsExternal }: Record<string, any>) => {
  const centerRadius = cornerRadius * (isExternal ? 1 : -1) + radius
  const theta = Math.asin(cornerRadius / centerRadius) / RADIAN
  const centerAngle = cornerIsExternal ? angle : angle + sign * theta
  const center = polarToCartesian(cx, cy, centerRadius, centerAngle)
  // The coordinate of the point that is tangent to the circle
  const circleTangency = polarToCartesian(cx, cy, radius, centerAngle)
  // The coordinate of the point that is tangent to the radius line
  const lineTangencyAngle = cornerIsExternal ? angle - sign * theta : angle
  const lineTangency = polarToCartesian(cx, cy, centerRadius * Math.cos(theta * RADIAN), lineTangencyAngle)
  return { center, circleTangency, lineTangency, theta }
}

export const getSectorPath = ({ cx, cy, innerRadius, outerRadius, startAngle, endAngle }: Record<string, number>): string => {
  const angle = getDeltaAngle(startAngle!, endAngle!)
  // When the angle of the sector equals 360, the start point and the end point coincide
  const tempEndAngle = startAngle! + angle
  const outerStartPoint = polarToCartesian(cx!, cy!, outerRadius!, startAngle!)
  const outerEndPoint = polarToCartesian(cx!, cy!, outerRadius!, tempEndAngle)
  let path = `M ${outerStartPoint.x},${outerStartPoint.y}
    A ${outerRadius},${outerRadius},0,
    ${+(Math.abs(angle) > 180)},${+(startAngle! > tempEndAngle)},
    ${outerEndPoint.x},${outerEndPoint.y}
  `
  if (innerRadius! > 0) {
    const innerStartPoint = polarToCartesian(cx!, cy!, innerRadius!, startAngle!)
    const innerEndPoint = polarToCartesian(cx!, cy!, innerRadius!, tempEndAngle)
    path += `L ${innerEndPoint.x},${innerEndPoint.y}
            A ${innerRadius},${innerRadius},0,
            ${+(Math.abs(angle) > 180)},${+(startAngle! <= tempEndAngle)},
            ${innerStartPoint.x},${innerStartPoint.y} Z`
  } else {
    path += `L ${cx},${cy} Z`
  }
  return path
}

const getSectorWithCorner = ({
  cx, cy, innerRadius, outerRadius, cornerRadius, forceCornerRadius, cornerIsExternal, startAngle, endAngle
}: Record<string, any>): string => {
  const sign = mathSign(endAngle - startAngle)
  const { circleTangency: soct, lineTangency: solt, theta: sot } = getTangentCircle({
    cx, cy, radius: outerRadius, angle: startAngle, sign, cornerRadius, cornerIsExternal
  })
  const { circleTangency: eoct, lineTangency: eolt, theta: eot } = getTangentCircle({
    cx, cy, radius: outerRadius, angle: endAngle, sign: -sign, cornerRadius, cornerIsExternal
  })
  const outerArcAngle = cornerIsExternal ? Math.abs(startAngle - endAngle) : Math.abs(startAngle - endAngle) - sot - eot
  if (outerArcAngle < 0) {
    if (forceCornerRadius) {
      return `M ${solt.x},${solt.y}
        a${cornerRadius},${cornerRadius},0,0,1,${cornerRadius * 2},0
        a${cornerRadius},${cornerRadius},0,0,1,${-cornerRadius * 2},0
      `
    }
    return getSectorPath({ cx, cy, innerRadius, outerRadius, startAngle, endAngle })
  }
  let path = `M ${solt.x},${solt.y}
    A${cornerRadius},${cornerRadius},0,0,${+(sign < 0)},${soct.x},${soct.y}
    A${outerRadius},${outerRadius},0,${+(outerArcAngle > 180)},${+(sign < 0)},${eoct.x},${eoct.y}
    A${cornerRadius},${cornerRadius},0,0,${+(sign < 0)},${eolt.x},${eolt.y}
  `
  if (innerRadius > 0) {
    const { circleTangency: sict, lineTangency: silt, theta: sit } = getTangentCircle({
      cx, cy, radius: innerRadius, angle: startAngle, sign, isExternal: true, cornerRadius, cornerIsExternal
    })
    const { circleTangency: eict, lineTangency: eilt, theta: eit } = getTangentCircle({
      cx, cy, radius: innerRadius, angle: endAngle, sign: -sign, isExternal: true, cornerRadius, cornerIsExternal
    })
    const innerArcAngle = cornerIsExternal ? Math.abs(startAngle - endAngle) : Math.abs(startAngle - endAngle) - sit - eit
    if (innerArcAngle < 0 && cornerRadius === 0) return `${path}L${cx},${cy}Z`
    path += `L${eilt.x},${eilt.y}
      A${cornerRadius},${cornerRadius},0,0,${+(sign < 0)},${eict.x},${eict.y}
      A${innerRadius},${innerRadius},0,${+(innerArcAngle > 180)},${+(sign > 0)},${sict.x},${sict.y}
      A${cornerRadius},${cornerRadius},0,0,${+(sign < 0)},${silt.x},${silt.y}Z`
  } else {
    path += `L${cx},${cy}Z`
  }
  return path
}

const SECTOR_DEFAULTS = {
  cx: 0,
  cy: 0,
  innerRadius: 0,
  outerRadius: 0,
  startAngle: 0,
  endAngle: 0,
  cornerRadius: 0,
  forceCornerRadius: false,
  cornerIsExternal: false
}

/** The attributes of recharts' `<Sector>`; `null` when there is nothing to draw. */
export const sectorAttrs = (sectorProps: Record<string, any>): Attrs | null => {
  const props: Record<string, any> = { ...SECTOR_DEFAULTS, ...sectorProps }
  const { cx, cy, innerRadius, outerRadius, cornerRadius, forceCornerRadius, cornerIsExternal, startAngle, endAngle, className } = props
  if (outerRadius < innerRadius || startAngle === endAngle) return null
  const deltaRadius = outerRadius - innerRadius
  const cr = getPercentValue(cornerRadius, deltaRadius, 0, true)
  const path =
    cr > 0 && Math.abs(startAngle - endAngle) < 360
      ? getSectorWithCorner({
        cx, cy, innerRadius, outerRadius, cornerRadius: Math.min(cr, deltaRadius / 2), forceCornerRadius, cornerIsExternal, startAngle, endAngle
      })
      : getSectorPath({ cx, cy, innerRadius, outerRadius, startAngle, endAngle })
  const attrs = toAttrs(pickSvgProps(props))
  attrs.class = ["recharts-sector", className].filter(Boolean).join(" ")
  attrs.d = path
  attrs.role = "img"
  return attrs
}

// -----------------------------------------------------------------------------
// Polygon
// -----------------------------------------------------------------------------

const isValidatePoint = (point: any) => point && point.x === +point.x && point.y === +point.y

const getParsedPoints = (points: ReadonlyArray<any> = []): Array<Array<any>> => {
  let segmentPoints: Array<Array<any>> = [[]]
  points.forEach((entry) => {
    if (isValidatePoint(entry)) {
      segmentPoints[segmentPoints.length - 1]!.push(entry)
    } else if (segmentPoints[segmentPoints.length - 1]!.length > 0) {
      segmentPoints.push([])
    }
  })
  if (isValidatePoint(points[0])) segmentPoints[segmentPoints.length - 1]!.push(points[0])
  if (segmentPoints[segmentPoints.length - 1]!.length <= 0) segmentPoints = segmentPoints.slice(0, -1)
  return segmentPoints
}

export const getSinglePolygonPath = (points: ReadonlyArray<any>, connectNulls?: boolean): string => {
  let segmentPoints = getParsedPoints(points)
  if (connectNulls) segmentPoints = [segmentPoints.reduce((res, segPoints) => [...res, ...segPoints], [])]
  const polygonPath = segmentPoints
    .map((segPoints) => segPoints.reduce((path, point, index) => `${path}${index === 0 ? "M" : "L"}${point.x},${point.y}`, ""))
    .join("")
  return segmentPoints.length === 1 ? `${polygonPath}Z` : polygonPath
}

export const getRangePath = (points: ReadonlyArray<any>, baseLinePoints: Array<any>, connectNulls?: boolean): string => {
  const outerPath = getSinglePolygonPath(points, connectNulls)
  return `${outerPath.slice(-1) === "Z" ? outerPath.slice(0, -1) : outerPath}L${getSinglePolygonPath(baseLinePoints.reverse(), connectNulls).slice(1)}`
}

// -----------------------------------------------------------------------------
// Symbols
// -----------------------------------------------------------------------------

const SYMBOLS: Record<string, any> = {
  circle: symbolCircle,
  cross: symbolCross,
  diamond: symbolDiamond,
  square: symbolSquare,
  star: symbolStar,
  triangle: symbolTriangle,
  wye: symbolWye
}

/** The path of recharts' `Symbols` (d3 symbol of the given type and area); an unknown type is a circle. */
export const symbolPath = (type: string, area: number): string => shapeSymbol().type(SYMBOLS[type] ?? symbolCircle).size(area)() ?? ""

/**
 * Text measuring and tick selection, ported from recharts' DOMUtils,
 * `component/Text` and `cartesian/getTicks`.
 */
import { isNumber, mathSign } from "./numeric.ts"

export interface Size {
  readonly width: number
  readonly height: number
}

// -----------------------------------------------------------------------------
// getStringSize (a hidden span measured with getBoundingClientRect)
// -----------------------------------------------------------------------------

const SPAN_STYLE: Record<string, string | number> = {
  position: "absolute",
  top: "-20000px",
  left: 0,
  padding: 0,
  margin: 0,
  border: "none",
  whiteSpace: "pre"
}
const MEASUREMENT_SPAN_ID = "recharts_measurement_span"
const MAX_CACHE_NUM = 2000
let widthCache: Record<string, Size> = {}
let cacheCount = 0

export interface MeasureStyle {
  readonly fontSize?: string | undefined
  readonly letterSpacing?: string | undefined
  readonly [key: string]: unknown
}

export const getStringSize = (text: unknown, style: MeasureStyle = {}): Size => {
  if (text === undefined || text === null || typeof document === "undefined") return { width: 0, height: 0 }
  const copyStyle: Record<string, unknown> = {}
  for (const k of Object.keys(style)) if ((style as any)[k]) copyStyle[k] = (style as any)[k]
  const cacheKey = JSON.stringify({ text, copyStyle })
  const cached = widthCache[cacheKey]
  if (cached) return cached
  try {
    let span = document.getElementById(MEASUREMENT_SPAN_ID)
    if (!span) {
      span = document.createElement("span")
      span.setAttribute("id", MEASUREMENT_SPAN_ID)
      span.setAttribute("aria-hidden", "true")
      document.body.appendChild(span)
    }
    Object.assign(span.style, { ...SPAN_STYLE, ...copyStyle })
    span.textContent = `${text}`
    const rect = span.getBoundingClientRect()
    const result = { width: rect.width, height: rect.height }
    widthCache[cacheKey] = result
    if (++cacheCount > MAX_CACHE_NUM) {
      cacheCount = 0
      widthCache = {}
    }
    return result
  } catch {
    return { width: 0, height: 0 }
  }
}

// -----------------------------------------------------------------------------
// Text: words by lines (component/Text.js)
// -----------------------------------------------------------------------------

const BREAKING_SPACES = /[ \f\n\r\t\v\u2028\u2029]+/

interface Line {
  words: Array<string>
  width?: number
}

const calcWordWidths = (children: unknown, breakAll: boolean, style: MeasureStyle | undefined) => {
  let words: Array<string> = []
  if (children !== null && children !== undefined) {
    words = breakAll ? String(children).split("") : String(children).split(BREAKING_SPACES)
  }
  return {
    words: words.map((word) => ({ word, width: getStringSize(word, style).width })),
    spaceWidth: breakAll ? 0 : getStringSize("\u00A0", style).width
  }
}

const wordsToLines = (
  words: ReadonlyArray<{ word: string; width: number }>,
  spaceWidth: number,
  lineWidth: number | undefined,
  scaleToFit: boolean
): Array<Line> =>
  words.reduce<Array<Line>>((result, { word, width }) => {
    const current = result[result.length - 1]
    if (current && (lineWidth == null || scaleToFit || current.width! + width + spaceWidth < Number(lineWidth))) {
      current.words.push(word)
      current.width! += width + spaceWidth
    } else {
      result.push({ words: [word], width })
    }
    return result
  }, [])

export interface TextLayoutOptions {
  readonly width?: number | string | undefined
  readonly scaleToFit?: boolean | undefined
  readonly breakAll?: boolean | undefined
  readonly maxLines?: number | undefined
  readonly style?: MeasureStyle | undefined
}

export const getWordsByLines = (children: unknown, options: TextLayoutOptions): Array<Line> => {
  const { width, scaleToFit = false, breakAll = false, maxLines, style } = options
  const plain = (): Array<Line> => [
    { words: children !== null && children !== undefined ? String(children).split(BREAKING_SPACES) : [] }
  ]
  if (!(width || scaleToFit)) return plain()
  const { words, spaceWidth } = calcWordWidths(children, breakAll, style)
  const lineWidth = width === undefined ? undefined : Number(width)
  const original = wordsToLines(words, spaceWidth, lineWidth, scaleToFit)
  if (!(typeof maxLines === "number" && !Number.isNaN(maxLines))) return original
  const text = String(children)
  const suffix = "…"
  const check = (index: number): [boolean, Array<Line>] => {
    const tempText = text.slice(0, index)
    const w = calcWordWidths(tempText + suffix, breakAll, style)
    const result = wordsToLines(w.words, w.spaceWidth, lineWidth, scaleToFit)
    const longest = result.reduce((a, b) => (a.width! > b.width! ? a : b))
    return [result.length > maxLines || longest.width! > Number(lineWidth), result]
  }
  let start = 0
  let end = text.length - 1
  let iterations = 0
  let trimmed: Array<Line> | undefined
  while (start <= end && iterations <= text.length - 1) {
    const middle = Math.floor((start + end) / 2)
    const [prevOverflow, result] = check(middle - 1)
    const [middleOverflow] = check(middle)
    if (!prevOverflow && !middleOverflow) start = middle + 1
    if (prevOverflow && middleOverflow) end = middle - 1
    if (!prevOverflow && middleOverflow) {
      trimmed = result
      break
    }
    iterations++
  }
  return trimmed ?? original
}

const fmt = (n: number) => `${Number(n.toFixed(10))}`

/** `reduceCSSCalc` for the three `startDy` formulas of Text. */
export const startDyOf = (anchor: string, lines: number, lineHeight = "1em", capHeight = "0.71em"): string => {
  const em = (s: string) => parseFloat(s)
  if (anchor === "start") return `${fmt(em(capHeight))}em`
  if (anchor === "middle") return `${fmt(((lines - 1) / 2) * -em(lineHeight) + em(capHeight) / 2)}em`
  return `${fmt((lines - 1) * -em(lineHeight))}em`
}

// -----------------------------------------------------------------------------
// getTicks (cartesian/getTicks.js)
// -----------------------------------------------------------------------------

export interface TickEntry {
  coordinate: number
  value: any
  index?: number
  offset?: number
  tickCoord?: number
  isShow?: boolean
  [k: string]: any
}

interface Boundaries {
  start: number
  end: number
}

const isVisible = (sign: number, tickPosition: number, getSize: () => number, start: number, end: number) => {
  if (sign * tickPosition < sign * start || sign * tickPosition > sign * end) return false
  const size = getSize()
  return sign * (tickPosition - (sign * size) / 2 - start) >= 0 && sign * (tickPosition + (sign * size) / 2 - end) <= 0
}

const getTickBoundaries = (
  viewBox: { x: number; y: number; width: number; height: number },
  sign: number,
  sizeKey: "width" | "height"
): Boundaries => {
  const isWidth = sizeKey === "width"
  const { x, y, width, height } = viewBox
  if (sign === 1) return { start: isWidth ? x : y, end: isWidth ? x + width : y + height }
  return { start: isWidth ? x + width : y + height, end: isWidth ? x : y }
}

const normalizeAngle = (angle: number) => ((angle % 180) + 180) % 180

const getAngledRectangleWidth = ({ width, height }: Size, angle = 0) => {
  const radians = (normalizeAngle(angle) * Math.PI) / 180
  const threshold = Math.atan(height / width)
  const angled = radians > threshold && radians < Math.PI - threshold ? height / Math.sin(radians) : width / Math.cos(radians)
  return Math.abs(angled)
}

const getEveryNth = <T>(array: ReadonlyArray<T>, n: number): Array<T> => {
  if (n < 1) return []
  if (n === 1) return array.slice()
  const result: Array<T> = []
  for (let i = 0; i < array.length; i += n) result.push(array[i]!)
  return result
}

const getTicksEnd = (
  sign: number,
  boundaries: Boundaries,
  getTickSize: (e: TickEntry, i: number) => number,
  ticks: ReadonlyArray<TickEntry>,
  minTickGap: number
): Array<TickEntry> => {
  const result = ticks.slice()
  const len = result.length
  const start = boundaries.start
  let end = boundaries.end
  for (let i = len - 1; i >= 0; i--) {
    let entry = result[i]!
    let size: number | undefined
    const getSize = () => (size === undefined ? (size = getTickSize(entry, i)) : size)
    if (i === len - 1) {
      const gap = sign * (entry.coordinate + (sign * getSize()) / 2 - end)
      result[i] = entry = { ...entry, tickCoord: gap > 0 ? entry.coordinate - gap * sign : entry.coordinate }
    } else {
      result[i] = entry = { ...entry, tickCoord: entry.coordinate }
    }
    if (isVisible(sign, entry.tickCoord!, getSize, start, end)) {
      end = entry.tickCoord! - sign * (getSize() / 2 + minTickGap)
      result[i] = { ...entry, isShow: true }
    }
  }
  return result
}

const getTicksStart = (
  sign: number,
  boundaries: Boundaries,
  getTickSize: (e: TickEntry, i: number) => number,
  ticks: ReadonlyArray<TickEntry>,
  minTickGap: number,
  preserveEnd: boolean
): Array<TickEntry> => {
  const result = ticks.slice()
  const len = result.length
  let start = boundaries.start
  let end = boundaries.end
  if (preserveEnd) {
    let tail = ticks[len - 1]!
    const tailSize = getTickSize(tail, len - 1)
    const tailGap = sign * (tail.coordinate + (sign * tailSize) / 2 - end)
    result[len - 1] = tail = { ...tail, tickCoord: tailGap > 0 ? tail.coordinate - tailGap * sign : tail.coordinate }
    if (isVisible(sign, tail.tickCoord!, () => tailSize, start, end)) {
      end = tail.tickCoord! - sign * (tailSize / 2 + minTickGap)
      result[len - 1] = { ...tail, isShow: true }
    }
  }
  const count = preserveEnd ? len - 1 : len
  for (let i = 0; i < count; i++) {
    let entry = result[i]!
    let size: number | undefined
    const getSize = () => (size === undefined ? (size = getTickSize(entry, i)) : size)
    if (i === 0) {
      const gap = sign * (entry.coordinate - (sign * getSize()) / 2 - start)
      result[i] = entry = { ...entry, tickCoord: gap < 0 ? entry.coordinate - gap * sign : entry.coordinate }
    } else {
      result[i] = entry = { ...entry, tickCoord: entry.coordinate }
    }
    if (isVisible(sign, entry.tickCoord!, getSize, start, end)) {
      start = entry.tickCoord! + sign * (getSize() / 2 + minTickGap)
      result[i] = { ...entry, isShow: true }
    }
  }
  return result
}

const getEquidistantTicks = (
  sign: number,
  boundaries: Boundaries,
  getTickSize: (e: TickEntry, i: number) => number,
  ticks: ReadonlyArray<TickEntry>,
  minTickGap: number
): Array<TickEntry> => {
  const initialStart = boundaries.start
  const end = boundaries.end
  let index = 0
  let stepsize = 1
  let start = initialStart
  while (stepsize <= ticks.length) {
    const entry = ticks[index]
    if (entry === undefined) return getEveryNth(ticks, stepsize)
    const i = index
    let size: number | undefined
    const getSize = () => (size === undefined ? (size = getTickSize(entry, i)) : size)
    const tickCoord = entry.coordinate
    const isShow = index === 0 || isVisible(sign, tickCoord, getSize, start, end)
    if (!isShow) {
      index = 0
      start = initialStart
      stepsize += 1
    }
    if (isShow) {
      start = tickCoord + sign * (getSize() / 2 + minTickGap)
      index += stepsize
    }
  }
  return []
}

export interface GetTicksProps {
  tick: unknown
  ticks: ReadonlyArray<TickEntry>
  viewBox: { x: number; y: number; width: number; height: number }
  minTickGap: number
  orientation: string
  interval: number | string
  tickFormatter?: ((value: any, index: number) => any) | undefined
  unit?: string | undefined
  angle?: number | undefined
}

export const getTicks = (props: GetTicksProps, fontSize: string | undefined, letterSpacing: string | undefined): Array<TickEntry> => {
  const { tick, ticks, viewBox, minTickGap, orientation, interval, tickFormatter, unit, angle } = props
  if (!ticks || !ticks.length || !tick) return []
  if (isNumber(interval)) return getEveryNth(ticks, interval + 1)
  const sizeKey = orientation === "top" || orientation === "bottom" ? "width" : "height"
  const style = { fontSize, letterSpacing }
  const unitSize: Size = unit && sizeKey === "width" ? getStringSize(unit, style) : { width: 0, height: 0 }
  const getTickSize = (content: TickEntry, index: number) => {
    const value = typeof tickFormatter === "function" ? tickFormatter(content.value, index) : content.value
    if (sizeKey === "width") {
      const c = getStringSize(value, style)
      return getAngledRectangleWidth({ width: c.width + unitSize.width, height: c.height + unitSize.height }, angle)
    }
    return getStringSize(value, style)[sizeKey]
  }
  const sign = ticks.length >= 2 ? mathSign(ticks[1]!.coordinate - ticks[0]!.coordinate) : 1
  const boundaries = getTickBoundaries(viewBox, sign, sizeKey)
  if (interval === "equidistantPreserveStart") return getEquidistantTicks(sign, boundaries, getTickSize, ticks, minTickGap)
  const candidates =
    interval === "preserveStart" || interval === "preserveStartEnd"
      ? getTicksStart(sign, boundaries, getTickSize, ticks, minTickGap, interval === "preserveStartEnd")
      : getTicksEnd(sign, boundaries, getTickSize, ticks, minTickGap)
  return candidates.filter((entry) => entry.isShow)
}

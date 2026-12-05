/**
 * Numeric helpers ported from recharts-scale (nice ticks), react-smooth
 * (easing) and recharts' DataUtils. `decimal.js-light` is not installed, so
 * the arithmetic rounds to 14 significant digits after every operation, which
 * removes the same float noise Decimal does for the values charts use.
 */

const clean = (x: number): number => (x === 0 || !Number.isFinite(x) ? x : Number(x.toPrecision(14)))
const add = (a: number, b: number) => clean(a + b)
const sub = (a: number, b: number) => clean(a - b)
const mul = (a: number, b: number) => clean(a * b)
const div = (a: number, b: number) => clean(a / b)
const mod = (a: number, b: number) => {
  if (b === 0) return NaN
  const q = Math.trunc(clean(a / b))
  return clean(a - q * b)
}
const isInt = (x: number) => Number.isInteger(clean(x))
const pow10 = (n: number) => Number(`1e${n}`)

/** Digits before the decimal point: 0.1..1 gives 0, 1..10 gives 1, 10..100 gives 2. */
const digitCount = (value: number): number => {
  if (value === 0) return 1
  const exp = Number(Math.abs(value).toExponential().split("e")[1])
  return exp + 1
}

const getFormatStep = (roughStep: number, allowDecimals: boolean, correctionFactor: number): number => {
  if (roughStep <= 0) return 0
  const digits = digitCount(roughStep)
  const digitCountValue = pow10(digits)
  const stepRatio = div(roughStep, digitCountValue)
  const stepRatioScale = digits !== 1 ? 0.05 : 0.1
  const amend = mul(add(Math.ceil(div(stepRatio, stepRatioScale)), correctionFactor), stepRatioScale)
  const formatStep = mul(amend, digitCountValue)
  return allowDecimals ? formatStep : Math.ceil(formatStep)
}

const rangeStep = (start: number, end: number, step: number): Array<number> => {
  let num = start
  let i = 0
  const result: Array<number> = []
  while (num < end && i < 100000) {
    result.push(num)
    num = add(num, step)
    i++
  }
  return result
}

const getTickOfSingleValue = (value: number, tickCount: number, allowDecimals: boolean): Array<number> => {
  let step = 1
  let middle = value
  if (!isInt(value) && allowDecimals) {
    const absVal = Math.abs(value)
    if (absVal < 1) {
      step = pow10(digitCount(value) - 1)
      middle = mul(Math.floor(div(middle, step)), step)
    } else if (absVal > 1) {
      middle = Math.floor(value)
    }
  } else if (value === 0) {
    middle = Math.floor((tickCount - 1) / 2)
  } else if (!allowDecimals) {
    middle = Math.floor(value)
  }
  const middleIndex = Math.floor((tickCount - 1) / 2)
  const out: Array<number> = []
  for (let i = 0; i < tickCount; i++) out.push(add(middle, mul(i - middleIndex, step)))
  return out
}

const calculateStep = (
  min: number,
  max: number,
  tickCount: number,
  allowDecimals: boolean,
  correctionFactor = 0
): { step: number; tickMin: number; tickMax: number } => {
  if (!Number.isFinite((max - min) / (tickCount - 1))) return { step: 0, tickMin: 0, tickMax: 0 }
  const step = getFormatStep(div(sub(max, min), tickCount - 1), allowDecimals, correctionFactor)
  let middle: number
  if (min <= 0 && max >= 0) {
    middle = 0
  } else {
    middle = div(add(min, max), 2)
    middle = sub(middle, mod(middle, step))
  }
  let belowCount = Math.ceil(div(sub(middle, min), step))
  let upCount = Math.ceil(div(sub(max, middle), step))
  const scaleCount = belowCount + upCount + 1
  if (scaleCount > tickCount) return calculateStep(min, max, tickCount, allowDecimals, correctionFactor + 1)
  if (scaleCount < tickCount) {
    upCount = max > 0 ? upCount + (tickCount - scaleCount) : upCount
    belowCount = max > 0 ? belowCount : belowCount + (tickCount - scaleCount)
  }
  return { step, tickMin: sub(middle, mul(belowCount, step)), tickMax: add(middle, mul(upCount, step)) }
}

const validInterval = (min: number, max: number): [number, number] => (min > max ? [max, min] : [min, max])

/** recharts-scale `getNiceTickValues`: a guaranteed `tickCount` of friendly ticks covering the domain. */
export const getNiceTickValues = ([min, max]: ReadonlyArray<number>, tickCount = 6, allowDecimals = true): Array<number> => {
  const count = Math.max(tickCount, 2)
  const [cormin, cormax] = validInterval(min!, max!)
  if (cormin === -Infinity || cormax === Infinity) {
    const values = cormax === Infinity
      ? [cormin, ...Array.from({ length: tickCount - 1 }, () => Infinity)]
      : [...Array.from({ length: tickCount - 1 }, () => -Infinity), cormax]
    return min! > max! ? values.reverse() : values
  }
  if (cormin === cormax) return getTickOfSingleValue(cormin, tickCount, allowDecimals)
  const { step, tickMin, tickMax } = calculateStep(cormin, cormax, count, allowDecimals)
  const values = rangeStep(tickMin, tickMax + 0.1 * step, step)
  return min! > max! ? values.reverse() : values
}

/** recharts-scale `getTickValuesFixedDomain`: ticks that keep the domain as it is. */
export const getTickValuesFixedDomain = ([min, max]: ReadonlyArray<number>, tickCount: number, allowDecimals = true): Array<number> => {
  const [cormin, cormax] = validInterval(min!, max!)
  if (cormin === -Infinity || cormax === Infinity) return [min!, max!]
  if (cormin === cormax) return [cormin]
  const count = Math.max(tickCount, 2)
  const step = getFormatStep(div(sub(cormax, cormin), count - 1), allowDecimals, 0)
  const values = [...rangeStep(cormin, sub(cormax, mul(0.99, step)), step), cormax]
  return min! > max! ? values.reverse() : values
}

// -----------------------------------------------------------------------------
// Easing (react-smooth `configBezier`)
// -----------------------------------------------------------------------------

const ACCURACY = 1e-4
const cubicBezierFactor = (c1: number, c2: number) => [0, 3 * c1, 3 * c2 - 6 * c1, 3 * c1 - 3 * c2 + 1]
const multiTime = (params: ReadonlyArray<number>, t: number) =>
  params.map((param, i) => param * Math.pow(t, i)).reduce((pre, curr) => pre + curr)
const cubicBezier = (c1: number, c2: number) => (t: number) => multiTime(cubicBezierFactor(c1, c2), t)
const derivativeCubicBezier = (c1: number, c2: number) => (t: number) => {
  const params = cubicBezierFactor(c1, c2)
  return multiTime([...params.map((param, i) => param * i).slice(1), 0], t)
}

const EASINGS: Record<string, [number, number, number, number]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0.42, 0, 0.58, 1],
  "ease-in-out": [0, 0, 0.58, 1]
}

/** react-smooth's cubic-bezier easing (Newton's method, 8 iterations). */
export const easing = (name: string): (t: number) => number => {
  let spec = EASINGS[name]
  if (!spec) {
    const m = /^cubic-bezier\(([^)]*)\)$/.exec(name)
    const nums = m ? m[1]!.split(",").map((s) => parseFloat(s)) : []
    spec = nums.length === 4 ? (nums as [number, number, number, number]) : EASINGS.ease!
  }
  const [x1, y1, x2, y2] = spec
  const curveX = cubicBezier(x1, x2)
  const curveY = cubicBezier(y1, y2)
  const derCurveX = derivativeCubicBezier(x1, x2)
  const range = (v: number) => (v > 1 ? 1 : v < 0 ? 0 : v)
  return (_t: number) => {
    const t = _t > 1 ? 1 : _t
    let x = t
    for (let i = 0; i < 8; ++i) {
      const evalT = curveX(x) - t
      const derVal = derCurveX(x)
      if (Math.abs(evalT - t) < ACCURACY || derVal < ACCURACY) return curveY(x)
      x = range(x - evalT / derVal)
    }
    return curveY(x)
  }
}

// -----------------------------------------------------------------------------
// recharts DataUtils
// -----------------------------------------------------------------------------

export const isNumber = (v: unknown): v is number => typeof v === "number" && !Number.isNaN(v)
export const isStr = (v: unknown): v is string => typeof v === "string"
export const isNumOrStr = (v: unknown): v is number | string => isNumber(v) || isStr(v)
export const isNil = (v: unknown): v is null | undefined => v === null || v === undefined
export const mathSign = (v: number) => (v === 0 ? 0 : v > 0 ? 1 : -1)
export const isPercent = (v: unknown): v is string => isStr(v) && v.indexOf("%") === v.length - 1

export const getPercentValue = (percent: unknown, total: number, defaultValue = 0, validate = false): number => {
  if (!isNumber(percent) && !isStr(percent)) return defaultValue
  let value: number
  if (isPercent(percent)) {
    value = (total * parseFloat(percent.slice(0, percent.indexOf("%")))) / 100
  } else {
    value = +percent
  }
  if (Number.isNaN(value)) value = defaultValue
  if (validate && value > total) value = total
  return value
}

export const interpolateNumber = (a: unknown, b: unknown) =>
  isNumber(a) && isNumber(b) ? (t: number) => a + t * (b - a) : () => b as number

/** lodash `get` for dotted paths (`payload.month`). */
export const getPath = (obj: any, path: string): any => {
  if (obj == null) return undefined
  if (path in obj) return obj[path]
  let cur = obj
  for (const part of path.split(".")) {
    if (cur == null) return undefined
    cur = cur[part]
  }
  return cur
}

export const getValueByDataKey = (obj: any, dataKey: unknown, defaultValue?: any): any => {
  if (isNil(obj) || isNil(dataKey)) return defaultValue
  if (isNumOrStr(dataKey)) {
    const v = getPath(obj, String(dataKey))
    return v === undefined ? defaultValue : v
  }
  if (typeof dataKey === "function") return dataKey(obj)
  return defaultValue
}

export const findEntryInArray = (ary: ReadonlyArray<any> | null | undefined, key: string | ((e: any) => any), value: unknown) => {
  if (!ary || !ary.length) return null
  return ary.find((entry) => entry && (typeof key === "function" ? key(entry) : getPath(entry, key)) === value) ?? null
}

export const hasDuplicate = (ary: unknown): boolean => {
  if (!Array.isArray(ary)) return false
  const cache: Record<string, boolean> = {}
  for (const v of ary) {
    const k = String(v)
    if (!cache[k]) cache[k] = true
    else return true
  }
  return false
}

export const range = (begin: number, end: number): Array<number> => {
  const out: Array<number> = []
  for (let i = begin; i < end; ++i) out.push(i)
  return out
}

let idCounter = 0
export const uniqueId = (prefix = "") => `${prefix}${++idCounter}`

/** `a === b` on two values, treating NaN like recharts (never equal). */
export const sameNum = (a: unknown, b: unknown) => a === b

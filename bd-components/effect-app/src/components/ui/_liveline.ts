import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "./_ai-shared.ts"

/**
 * _liveline: the live canvas line chart the Beautiful UI components use,
 * ported from `liveline@0.0.8` (MIT, React) to Effect UI. The drawing code,
 * the easing, the timing constants and the frame loop are the library's own,
 * copied function for function: given the same data, size, theme and clock
 * the canvas is pixel for pixel the same. Private to the AI components and,
 * later, the charts; nothing outside `src/components/ui` imports it by name.
 *
 * Usage
 *
 *   Liveline(h, {
 *     key: "price",                      // tells two charts in one view apart
 *     data: points,                      // LivelinePoint[]: { time (unix s), value }
 *     value: points.at(-1)!.value,       // the live value (the dot, the badge)
 *     theme: "light" | "dark",           // default "dark"
 *     color: "#3b82f6",                  // the accent; any CSS color the canvas takes
 *     ...
 *   })
 *
 * Multi-series: pass `series: LivelineSeries[]` ({ id, data, value, color?,
 * label? }) instead of `data`/`value`. That mode forces the badge, the
 * momentum arrows and the fill off; with more than one series a row of toggle
 * buttons (a dot and the label, or the id) appears above the chart. A series
 * can be hidden unless it is the last one visible; the change is sent as the
 * `onSeriesToggle(id, visible)` callback.
 *
 * Props, with the defaults the library has
 *
 *   theme "dark", color "#3b82f6", window 30 (seconds on screen), grid true,
 *   badge true, momentum true (or "up" | "down" | "flat" to force it), fill true,
 *   scrub true (pointer scrubbing), loading false, paused false (freezes the
 *   clock and the data it was given at that moment), emptyText, exaggerate false,
 *   badgeTail true, badgeVariant "default" | "minimal", showValue false,
 *   valueMomentumColor false, tooltipY 14, tooltipOutline true,
 *   referenceLine { value, label? }, formatValue (v) => v.toFixed(2),
 *   formatTime (t) => "HH:MM:SS" local, lerpSpeed 0.08,
 *   padding { top 12, right (80 with the badge, 54 with the grid, else 12),
 *   bottom 28, left 12 }, onHover (point | null), cursor "crosshair" (only
 *   with scrub), pulse true, seriesToggleCompact false, lineWidth 2,
 *   className and style for the chart's box (width and height 100% of its
 *   parent, position relative).
 *
 * DOM, same as the React component: the toggle row (multi-series), then
 * `<div style="width:100%;height:100%;position:relative"><canvas></canvas></div>`
 * with the badge (an absolutely placed svg pill and a span) appended inside that
 * div by the engine. The three siblings sit in a `display: contents` wrapper,
 * because a view returns one element and the library returns a fragment.
 *
 * Time: the engine reads `Date.now()` for the data clock and `performance.now()`
 * for the animation clock, as the library does; a test that needs the same
 * pixels on every run fixes `Date.now`.
 *
 * Left out, because no consumer uses them: candlestick mode, the order book, the
 * degen particles and shake, the window selector bar, the line/candle mode
 * toggle, and `LivelineTransition`.
 */

export type LivelineThemeMode = "light" | "dark"
export type LivelineMomentum = "up" | "down" | "flat"
export type LivelineBadgeVariant = "default" | "minimal"

export interface LivelinePoint {
  readonly time: number
  readonly value: number
}

export interface LivelineSeries {
  readonly id: string
  readonly data: ReadonlyArray<LivelinePoint>
  readonly value: number
  readonly color?: string | undefined
  readonly label?: string | undefined
}

export interface LivelineReferenceLine {
  readonly value: number
  readonly label?: string | undefined
}

export interface LivelineHoverPoint {
  readonly time: number
  readonly value: number
  readonly x: number
  readonly y: number
}

export interface LivelinePadding {
  readonly top?: number | undefined
  readonly right?: number | undefined
  readonly bottom?: number | undefined
  readonly left?: number | undefined
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

/** Every color and font the drawing code uses, derived from one accent color. */
export interface LivelinePalette {
  line: string
  lineWidth: number
  fillTop: string
  fillBottom: string
  gridLine: string
  gridLabel: string
  dotUp: string
  dotDown: string
  dotFlat: string
  glowUp: string
  glowDown: string
  glowFlat: string
  badgeOuterBg: string
  badgeOuterShadow: string
  badgeBg: string
  badgeText: string
  dashLine: string
  refLine: string
  refLabel: string
  timeLabel: string
  crosshairLine: string
  tooltipBg: string
  tooltipText: string
  tooltipBorder: string
  bgRgb: [number, number, number]
  labelFont: string
  valueFont: string
  badgeFont: string
}

/**
 * `#rgb`, `#rrggbb` and `rgb()`/`rgba()` give their channels; any other color
 * string (`oklch(...)`, a named color) gives mid grey, as the original does. The
 * line itself is still stroked with the string as given.
 */
export function parseColorRgb(color: string): [number, number, number] {
  const hex = color.match(/^#([0-9a-f]{3,8})$/i)
  if (hex) {
    let h = hex[1]!
    if (h.length === 3) h = h[0]! + h[0]! + h[1]! + h[1]! + h[2]! + h[2]!
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (rgb) return [+rgb[1]!, +rgb[2]!, +rgb[3]!]
  return [128, 128, 128]
}

function rgba(r: number, g: number, b: number, a: number): string {
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

/** The palette for one accent color and color scheme. */
export function resolveTheme(color: string, mode: LivelineThemeMode): LivelinePalette {
  const [r, g, b] = parseColorRgb(color)
  const isDark = mode === "dark"
  return {
    // Line
    line: color,
    lineWidth: 2,
    // Fill gradient
    fillTop: rgba(r, g, b, isDark ? 0.12 : 0.08),
    fillBottom: rgba(r, g, b, 0),
    // Grid
    gridLine: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.06)",
    gridLabel: isDark ? "rgba(255, 255, 255, 0.4)" : "rgba(0, 0, 0, 0.35)",
    // Dot: always semantic
    dotUp: "#22c55e",
    dotDown: "#ef4444",
    dotFlat: color,
    glowUp: "rgba(34, 197, 94, 0.18)",
    glowDown: "rgba(239, 68, 68, 0.18)",
    glowFlat: rgba(r, g, b, 0.12),
    // Badge
    badgeOuterBg: isDark ? "rgba(40, 40, 40, 0.95)" : "rgba(255, 255, 255, 0.95)",
    badgeOuterShadow: isDark ? "rgba(0, 0, 0, 0.4)" : "rgba(0, 0, 0, 0.15)",
    badgeBg: color,
    badgeText: "#ffffff",
    // Dash line
    dashLine: rgba(r, g, b, 0.4),
    // Reference line
    refLine: isDark ? "rgba(255, 255, 255, 0.15)" : "rgba(0, 0, 0, 0.12)",
    refLabel: isDark ? "rgba(255, 255, 255, 0.45)" : "rgba(0, 0, 0, 0.4)",
    // Time axis
    timeLabel: isDark ? "rgba(255, 255, 255, 0.35)" : "rgba(0, 0, 0, 0.3)",
    // Crosshair
    crosshairLine: isDark ? "rgba(255, 255, 255, 0.2)" : "rgba(0, 0, 0, 0.12)",
    tooltipBg: isDark ? "rgba(30, 30, 30, 0.95)" : "rgba(255, 255, 255, 0.95)",
    tooltipText: isDark ? "#e5e5e5" : "#1a1a1a",
    tooltipBorder: isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.08)",
    // Background
    bgRgb: isDark ? [10, 10, 10] : [255, 255, 255],
    // Fonts
    labelFont: "11px \"SF Mono\", Menlo, Monaco, \"Cascadia Code\", monospace",
    valueFont: "600 11px \"SF Mono\", Menlo, monospace",
    badgeFont: "500 11px \"SF Mono\", Menlo, monospace"
  }
}

/** The colors a series gets when it names none, in order. */
export const SERIES_COLORS = [
  "#3b82f6", // blue
  "#ef4444", // red
  "#22c55e", // green
  "#f59e0b", // amber
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#f97316" // orange
]

export function resolveSeriesPalettes(
  series: ReadonlyArray<LivelineSeries>,
  mode: LivelineThemeMode
): Map<string, LivelinePalette> {
  const map = new Map<string, LivelinePalette>()
  for (let i = 0; i < series.length; i++) {
    const s = series[i]!
    const color = s.color || SERIES_COLORS[i % SERIES_COLORS.length]!
    map.set(s.id, resolveTheme(color, mode))
  }
  return map
}

// ---------------------------------------------------------------------------
// Math
// ---------------------------------------------------------------------------

/** Frame-rate independent ease: `speed` is the share of the gap closed per 16.67 ms. */
function lerp(current: number, target: number, speed: number, dt = 16.67): number {
  const factor = 1 - Math.pow(1 - speed, dt / 16.67)
  return current + (target - current) * factor
}

function computeRange(
  visible: ReadonlyArray<LivelinePoint>,
  currentValue: number,
  referenceValue: number | undefined,
  exaggerate: boolean | undefined
): { min: number; max: number } {
  let targetMin = Infinity
  let targetMax = -Infinity
  for (const p of visible) {
    if (p.value < targetMin) targetMin = p.value
    if (p.value > targetMax) targetMax = p.value
  }
  if (currentValue < targetMin) targetMin = currentValue
  if (currentValue > targetMax) targetMax = currentValue
  if (referenceValue !== undefined) {
    if (referenceValue < targetMin) targetMin = referenceValue
    if (referenceValue > targetMax) targetMax = referenceValue
  }
  const rawRange = targetMax - targetMin
  const marginFactor = exaggerate ? 0.01 : 0.12
  const minRange = rawRange * (exaggerate ? 0.02 : 0.1) || (exaggerate ? 0.04 : 0.4)
  if (rawRange < minRange) {
    const mid = (targetMin + targetMax) / 2
    targetMin = mid - minRange / 2
    targetMax = mid + minRange / 2
  } else {
    const margin = rawRange * marginFactor
    targetMin -= margin
    targetMax += margin
  }
  return { min: targetMin, max: targetMax }
}

function detectMomentum(points: ReadonlyArray<LivelinePoint>, lookback = 20): LivelineMomentum {
  if (points.length < 5) return "flat"
  const start = Math.max(0, points.length - lookback)
  let min = Infinity
  let max = -Infinity
  for (let i = start; i < points.length; i++) {
    const v = points[i]!.value
    if (v < min) min = v
    if (v > max) max = v
  }
  const range = max - min
  if (range === 0) return "flat"
  const tailStart = Math.max(start, points.length - 5)
  const first = points[tailStart]!.value
  const last = points[points.length - 1]!.value
  const delta = last - first
  const threshold = range * 0.12
  if (delta > threshold) return "up"
  if (delta < -threshold) return "down"
  return "flat"
}

function interpolateAtTime(points: ReadonlyArray<LivelinePoint>, time: number): number | null {
  if (points.length === 0) return null
  if (time <= points[0]!.time) return points[0]!.value
  if (time >= points[points.length - 1]!.time) return points[points.length - 1]!.value
  let lo = 0
  let hi = points.length - 1
  while (hi - lo > 1) {
    const mid = lo + hi >> 1
    if (points[mid]!.time <= time) lo = mid
    else hi = mid
  }
  const p1 = points[lo]!
  const p2 = points[hi]!
  const dt = p2.time - p1.time
  if (dt === 0) return p1.value
  const t = (time - p1.time) / dt
  return p1.value + (p2.value - p1.value) * t
}

function getDpr(): number {
  if (typeof window === "undefined") return 1
  return Math.min(window.devicePixelRatio || 1, 3)
}

function applyDpr(ctx: CanvasRenderingContext2D, dpr: number, w: number, h: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

type Pt = [number, number]

interface Pad {
  top: number
  right: number
  bottom: number
  left: number
}

/** The chart's coordinate system for one frame. */
interface Layout {
  w: number
  h: number
  pad: Pad
  chartW: number
  chartH: number
  leftEdge: number
  rightEdge: number
  minVal: number
  maxVal: number
  valRange: number
  toX: (t: number) => number
  toY: (v: number) => number
}

interface GridState {
  interval: number
  labels: Map<number, number>
}

interface TimeAxisState {
  labels: Map<number, { alpha: number; text: string }>
}

interface ArrowState {
  up: number
  down: number
}

function pickInterval(valRange: number, pxPerUnit: number, minGap: number, prev: number): number {
  if (prev > 0) {
    const px = prev * pxPerUnit
    if (px >= minGap * 0.5 && px <= minGap * 4) return prev
  }
  const divisorSets = [[2, 2.5, 2], [2, 2, 2.5], [2.5, 2, 2]]
  let best = Infinity
  for (const divs of divisorSets) {
    let span = Math.pow(10, Math.ceil(Math.log10(valRange)))
    let i = 0
    while (span / divs[i % 3]! * pxPerUnit >= minGap) {
      span /= divs[i % 3]!
      i++
    }
    if (span < best) best = span
  }
  return best === Infinity ? valRange / 5 : best
}

function divisible(val: number, interval: number): boolean {
  const ratio = val / interval
  return Math.abs(ratio - Math.round(ratio)) < 0.01
}

const FADE_IN = 0.18
const FADE_OUT = 0.12

function drawGrid(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  palette: LivelinePalette,
  formatValue: (v: number) => string,
  state: GridState,
  dt: number
): void {
  const { w, h, pad, valRange, minVal, maxVal, toY } = layout
  const chartH = h - pad.top - pad.bottom
  if (chartH <= 0 || valRange <= 0) return
  const pxPerUnit = chartH / valRange
  const coarse = pickInterval(valRange, pxPerUnit, 36, state.interval)
  state.interval = coarse
  const fine = coarse / 2
  const finePx = fine * pxPerUnit
  const fineTarget = finePx < 40 ? 0 : finePx >= 60 ? 1 : (finePx - 40) / 20
  const fadeZone = 32
  const edgeAlpha = (y: number) => {
    const fromEdge = Math.min(y - pad.top, h - pad.bottom - y)
    if (fromEdge >= fadeZone) return 1
    if (fromEdge <= 0) return 0
    return fromEdge / fadeZone
  }
  const targets = new Map<number, number>()
  const first = Math.ceil(minVal / fine) * fine
  for (let val = first; val <= maxVal; val += fine) {
    const y = toY(val)
    if (y < pad.top - 2 || y > h - pad.bottom + 2) continue
    const isCoarse = divisible(val, coarse)
    const target = (isCoarse ? 1 : fineTarget) * edgeAlpha(y)
    const key = Math.round(val * 1e3)
    targets.set(key, target)
  }
  for (const [key, alpha] of state.labels) {
    const target = targets.get(key) ?? 0
    const speed = target >= alpha ? FADE_IN : FADE_OUT
    let next = lerp(alpha, target, speed, dt)
    if (Math.abs(next - target) < 0.02) next = target
    if (next < 0.01 && target === 0) {
      state.labels.delete(key)
    } else {
      state.labels.set(key, next)
    }
  }
  for (const [key, target] of targets) {
    if (!state.labels.has(key)) {
      state.labels.set(key, target * FADE_IN)
    }
  }
  const baseAlpha = ctx.globalAlpha
  ctx.setLineDash([1, 3])
  ctx.lineWidth = 1
  ctx.font = palette.labelFont
  ctx.textAlign = "left"
  for (const [key, alpha] of state.labels) {
    if (alpha < 0.02) continue
    const val = key / 1e3
    const y = toY(val)
    if (y < pad.top - 10 || y > h - pad.bottom + 10) continue
    ctx.save()
    ctx.globalAlpha = baseAlpha * alpha
    ctx.strokeStyle = palette.gridLine
    ctx.beginPath()
    ctx.moveTo(pad.left, y)
    ctx.lineTo(w - pad.right, y)
    ctx.stroke()
    ctx.fillStyle = palette.gridLabel
    ctx.fillText(formatValue(val), w - pad.right + 8, y + 4)
    ctx.restore()
  }
  ctx.setLineDash([])
}

/** Monotone cubic through `pts`, continuing the current path. */
function drawSpline(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<Pt>): void {
  if (pts.length < 2) return
  if (pts.length === 2) {
    ctx.lineTo(pts[1]![0], pts[1]![1])
    return
  }
  const n = pts.length
  const delta = new Array<number>(n - 1)
  const h = new Array<number>(n - 1)
  for (let i = 0; i < n - 1; i++) {
    h[i] = pts[i + 1]![0] - pts[i]![0]
    delta[i] = h[i] === 0 ? 0 : (pts[i + 1]![1] - pts[i]![1]) / h[i]!
  }
  const m = new Array<number>(n)
  m[0] = delta[0]!
  m[n - 1] = delta[n - 2]!
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1]! * delta[i]! <= 0) {
      m[i] = 0
    } else {
      m[i] = (delta[i - 1]! + delta[i]!) / 2
    }
  }
  for (let i = 0; i < n - 1; i++) {
    if (delta[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
    } else {
      const alpha = m[i]! / delta[i]!
      const beta = m[i + 1]! / delta[i]!
      const s2 = alpha * alpha + beta * beta
      if (s2 > 9) {
        const s = 3 / Math.sqrt(s2)
        m[i] = s * alpha * delta[i]!
        m[i + 1] = s * beta * delta[i]!
      }
    }
  }
  for (let i = 0; i < n - 1; i++) {
    const hi = h[i]!
    ctx.bezierCurveTo(
      pts[i]![0] + hi / 3,
      pts[i]![1] + m[i]! * hi / 3,
      pts[i + 1]![0] - hi / 3,
      pts[i + 1]![1] - m[i + 1]! * hi / 3,
      pts[i + 1]![0],
      pts[i + 1]![1]
    )
  }
}

const LOADING_AMPLITUDE_RATIO = 0.07
const LOADING_SCROLL_SPEED = 1e-3

function loadingY(t: number, centerY: number, amplitude: number, scroll: number): number {
  return centerY + amplitude * (Math.sin(t * 9.4 + scroll) * 0.55 + Math.sin(t * 15.7 + scroll * 1.3) * 0.3 + Math.sin(t * 4.2 + scroll * 0.7) * 0.15)
}

function loadingBreath(now_ms: number): number {
  return 0.22 + 0.08 * Math.sin(now_ms / 1200 * Math.PI)
}

function parseRgba(color: string): [number, number, number, number] {
  const hex = color.match(/^#([0-9a-f]{3,8})$/i)
  if (hex) {
    let h = hex[1]!
    if (h.length === 3) h = h[0]! + h[0]! + h[1]! + h[1]! + h[2]! + h[2]!
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]
  }
  const rgba2 = color.match(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)/)
  if (rgba2) return [+rgba2[1]!, +rgba2[2]!, +rgba2[3]!, +rgba2[4]!]
  const rgb = color.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (rgb) return [+rgb[1]!, +rgb[2]!, +rgb[3]!, 1]
  return [128, 128, 128, 1]
}

function blendColor(c1: string, c2: string, t: number): string {
  if (t <= 0) return c1
  if (t >= 1) return c2
  const [r1, g1, b1, a1] = parseRgba(c1)
  const [r2, g2, b2, a2] = parseRgba(c2)
  const r = Math.round(r1 + (r2 - r1) * t)
  const g = Math.round(g1 + (g2 - g1) * t)
  const b = Math.round(b1 + (b2 - b1) * t)
  const a = a1 + (a2 - a1) * t
  if (a >= 0.995) return `rgb(${r},${g},${b})`
  return `rgba(${r},${g},${b},${a.toFixed(3)})`
}

function renderCurve(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  palette: LivelinePalette,
  pts: Pt[],
  showFill: boolean,
  lineAlpha = 1,
  fillAlpha = 1,
  strokeColor?: string
): void {
  const { h, pad } = layout
  const baseAlpha = ctx.globalAlpha
  if (showFill && fillAlpha > 0.01) {
    ctx.globalAlpha = baseAlpha * fillAlpha
    const grad = ctx.createLinearGradient(0, pad.top, 0, h - pad.bottom)
    grad.addColorStop(0, palette.fillTop)
    grad.addColorStop(1, palette.fillBottom)
    ctx.beginPath()
    ctx.moveTo(pts[0]![0], h - pad.bottom)
    ctx.lineTo(pts[0]![0], pts[0]![1])
    drawSpline(ctx, pts)
    ctx.lineTo(pts[pts.length - 1]![0], h - pad.bottom)
    ctx.closePath()
    ctx.fillStyle = grad
    ctx.fill()
  }
  ctx.globalAlpha = baseAlpha * lineAlpha
  ctx.beginPath()
  ctx.moveTo(pts[0]![0], pts[0]![1])
  drawSpline(ctx, pts)
  ctx.strokeStyle = strokeColor ?? palette.line
  ctx.lineWidth = palette.lineWidth
  ctx.lineJoin = "round"
  ctx.lineCap = "round"
  ctx.stroke()
  ctx.globalAlpha = baseAlpha
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  palette: LivelinePalette,
  visible: ReadonlyArray<LivelinePoint>,
  smoothValue: number,
  now: number,
  showFill: boolean,
  scrubX: number | null,
  scrubAmount = 0,
  chartReveal = 1,
  now_ms = 0,
  colorBlend = 1,
  skipDashLine = false,
  fillScale = 1
): Pt[] | undefined {
  const { h, pad, toX, toY, chartW, chartH } = layout
  const incomingAlpha = ctx.globalAlpha
  const yMin = pad.top
  const yMax = h - pad.bottom
  const clampY = (y: number) => Math.max(yMin, Math.min(yMax, y))
  const centerY = pad.top + chartH / 2
  const amplitude = chartH * LOADING_AMPLITUDE_RATIO
  const scroll = now_ms * LOADING_SCROLL_SPEED
  const morphY = chartReveal < 1
    ? (rawY: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - pad.left) / chartW))
      const centerDist = Math.abs(t - 0.5) * 2
      const localReveal = Math.max(0, Math.min(1, (chartReveal - centerDist * 0.4) / 0.6))
      const baseY = loadingY(t, centerY, amplitude, scroll)
      return baseY + (rawY - baseY) * localReveal
    }
    : (rawY: number, _x: number) => rawY
  const pts: Pt[] = visible.map((p, i) => {
    const x = toX(p.time)
    const y = i === visible.length - 1 ? morphY(clampY(toY(smoothValue)), x) : morphY(clampY(toY(p.value)), x)
    return [x, y]
  })
  const liveTipX = toX(now)
  const fullRightX = pad.left + chartW
  const tipX = chartReveal < 1 ? liveTipX + (fullRightX - liveTipX) * (1 - chartReveal) : liveTipX
  pts.push([tipX, morphY(clampY(toY(smoothValue)), tipX)])
  if (pts.length < 2) return
  let lineAlpha = 1
  let fillAlpha = fillScale
  if (chartReveal < 1) {
    const breath = loadingBreath(now_ms)
    lineAlpha = breath + (1 - breath) * chartReveal
    fillAlpha = chartReveal * fillScale
  }
  const colorT = Math.min(1, chartReveal * 3) * colorBlend
  const strokeColor = chartReveal < 1 || colorBlend < 1 ? blendColor(palette.gridLabel, palette.line, colorT) : undefined
  const isScrubbing = scrubX !== null
  ctx.save()
  ctx.beginPath()
  ctx.rect(pad.left - 1, pad.top, chartW + 2, chartH)
  ctx.clip()
  if (isScrubbing) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, scrubX, h)
    ctx.clip()
    renderCurve(ctx, layout, palette, pts, showFill, lineAlpha, fillAlpha, strokeColor)
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.rect(scrubX, 0, layout.w - scrubX, h)
    ctx.clip()
    ctx.globalAlpha = incomingAlpha * (1 - scrubAmount * 0.6)
    renderCurve(ctx, layout, palette, pts, showFill, lineAlpha, fillAlpha, strokeColor)
    ctx.restore()
  } else {
    renderCurve(ctx, layout, palette, pts, showFill, lineAlpha, fillAlpha, strokeColor)
  }
  ctx.restore()
  if (!skipDashLine) {
    const realCurrentY = Math.max(pad.top, Math.min(h - pad.bottom, toY(smoothValue)))
    const currentY = chartReveal < 1 ? centerY + (realCurrentY - centerY) * chartReveal : realCurrentY
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = palette.dashLine
    ctx.lineWidth = 1
    const dashBase = isScrubbing ? 1 - scrubAmount * 0.2 : 1
    ctx.globalAlpha = incomingAlpha * (chartReveal < 1 ? dashBase * chartReveal : dashBase)
    ctx.beginPath()
    ctx.moveTo(pad.left, currentY)
    ctx.lineTo(layout.w - pad.right, currentY)
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.globalAlpha = incomingAlpha
  const last = pts[pts.length - 1]!
  last[1] = Math.max(10, Math.min(h - 10, last[1]))
  return pts
}

const PULSE_INTERVAL = 1500
const PULSE_DURATION = 900

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t)
  const g = Math.round(a[1] + (b[1] - a[1]) * t)
  const bl = Math.round(a[2] + (b[2] - a[2]) * t)
  return `rgb(${r},${g},${bl})`
}

function drawDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  palette: LivelinePalette,
  pulse = true,
  scrubAmount = 0,
  now_ms = performance.now()
): void {
  const baseAlpha = ctx.globalAlpha
  const dim = scrubAmount * 0.7
  if (pulse && dim < 0.3) {
    const t = now_ms % PULSE_INTERVAL / PULSE_DURATION
    if (t < 1) {
      const radius = 9 + t * 12
      const pulseAlpha = 0.35 * (1 - t) * (1 - dim * 3)
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.strokeStyle = palette.line
      ctx.lineWidth = 1.5
      ctx.globalAlpha = baseAlpha * pulseAlpha
      ctx.stroke()
    }
  }
  const outerRgb = parseColorRgb(palette.badgeOuterBg)
  ctx.save()
  ctx.globalAlpha = baseAlpha
  ctx.shadowColor = palette.badgeOuterShadow
  ctx.shadowBlur = 6 * (1 - dim)
  ctx.shadowOffsetY = 1
  ctx.beginPath()
  ctx.arc(x, y, 6.5, 0, Math.PI * 2)
  ctx.fillStyle = palette.badgeOuterBg
  ctx.fill()
  ctx.restore()
  ctx.globalAlpha = baseAlpha
  ctx.beginPath()
  ctx.arc(x, y, 3.5, 0, Math.PI * 2)
  if (dim > 0.01) {
    const lineRgb = parseColorRgb(palette.line)
    ctx.fillStyle = lerpColor(lineRgb, outerRgb, dim)
  } else {
    ctx.fillStyle = palette.line
  }
  ctx.fill()
}

function drawMultiDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  pulse = true,
  now_ms = performance.now(),
  radius = 3
): void {
  const baseAlpha = ctx.globalAlpha
  if (pulse) {
    const t = now_ms % PULSE_INTERVAL / PULSE_DURATION
    if (t < 1) {
      const ringRadius = 9 + t * 10
      const pulseAlpha = 0.3 * (1 - t)
      ctx.beginPath()
      ctx.arc(x, y, ringRadius, 0, Math.PI * 2)
      ctx.strokeStyle = color
      ctx.lineWidth = 1.5
      ctx.globalAlpha = baseAlpha * pulseAlpha
      ctx.stroke()
    }
  }
  ctx.globalAlpha = baseAlpha
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function drawSimpleDot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, radius = 3): void {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function drawArrows(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  momentum: LivelineMomentum,
  palette: LivelinePalette,
  arrows: ArrowState,
  dt: number,
  now_ms = performance.now()
): void {
  const baseAlpha = ctx.globalAlpha
  const upTarget = momentum === "up" ? 1 : 0
  const downTarget = momentum === "down" ? 1 : 0
  const canFadeInUp = arrows.down < 0.02
  const canFadeInDown = arrows.up < 0.02
  arrows.up = lerp(arrows.up, canFadeInUp ? upTarget : 0, upTarget > arrows.up ? 0.08 : 0.04, dt)
  arrows.down = lerp(arrows.down, canFadeInDown ? downTarget : 0, downTarget > arrows.down ? 0.08 : 0.04, dt)
  if (arrows.up < 0.01) arrows.up = 0
  if (arrows.down < 0.01) arrows.down = 0
  if (arrows.up > 0.99) arrows.up = 1
  if (arrows.down > 0.99) arrows.down = 1
  const cycle = now_ms % 1400 / 1400
  const drawChevrons = (dir: number, opacity: number) => {
    if (opacity < 0.01) return
    const baseX = x + 19
    const baseY = y
    ctx.save()
    ctx.strokeStyle = palette.gridLabel
    ctx.lineWidth = 2.5
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    for (let i = 0; i < 2; i++) {
      const start = i * 0.2
      const dur = 0.35
      const localT = cycle - start
      const wave = localT >= 0 && localT < dur ? Math.sin(localT / dur * Math.PI) : 0
      const pulse = 0.3 + 0.7 * wave
      ctx.globalAlpha = baseAlpha * opacity * pulse
      const nudge = dir === -1 ? -3 : 3
      const cy = baseY + dir * (i * 8 - 4) + nudge
      ctx.beginPath()
      ctx.moveTo(baseX - 5, cy - dir * 3.5)
      ctx.lineTo(baseX, cy)
      ctx.lineTo(baseX + 5, cy - dir * 3.5)
      ctx.stroke()
    }
    ctx.restore()
  }
  drawChevrons(-1, arrows.up)
  drawChevrons(1, arrows.down)
  ctx.globalAlpha = baseAlpha
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  palette: LivelinePalette,
  hoverX: number,
  hoverValue: number,
  hoverTime: number,
  formatValue: (v: number) => string,
  formatTime: (t: number) => string,
  scrubOpacity: number,
  tooltipY: number | undefined,
  liveDotX: number | undefined,
  tooltipOutline: boolean | undefined
): void {
  if (scrubOpacity < 0.01) return
  const { h, pad, toY } = layout
  const y = toY(hoverValue)
  ctx.save()
  ctx.globalAlpha = scrubOpacity * 0.5
  ctx.strokeStyle = palette.crosshairLine
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(hoverX, pad.top)
  ctx.lineTo(hoverX, h - pad.bottom)
  ctx.stroke()
  ctx.restore()
  const dotRadius = 4 * Math.min(scrubOpacity * 3, 1)
  if (dotRadius > 0.5) {
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(hoverX, y, dotRadius, 0, Math.PI * 2)
    ctx.fillStyle = palette.line
    ctx.fill()
  }
  if (scrubOpacity < 0.1 || layout.w < 300) return
  const valueText = formatValue(hoverValue)
  const timeText = formatTime(hoverTime)
  const separator = "  \xB7  "
  ctx.save()
  ctx.globalAlpha = scrubOpacity
  ctx.font = "400 13px \"SF Mono\", Menlo, monospace"
  const valueW = ctx.measureText(valueText).width
  const sepW = ctx.measureText(separator).width
  const timeW = ctx.measureText(timeText).width
  const totalW = valueW + sepW + timeW
  let tx = hoverX - totalW / 2
  const minX = pad.left + 4
  const dotRightEdge = liveDotX != null ? liveDotX + 7 : layout.w - pad.right
  const maxX = dotRightEdge - totalW
  if (tx < minX) tx = minX
  if (tx > maxX) tx = maxX
  const ty = pad.top + (tooltipY ?? 14) + 10
  ctx.textAlign = "left"
  if (tooltipOutline) {
    ctx.strokeStyle = palette.tooltipBg
    ctx.lineWidth = 3
    ctx.lineJoin = "round"
    ctx.strokeText(valueText, tx, ty)
    ctx.strokeText(separator + timeText, tx + valueW, ty)
  }
  ctx.fillStyle = palette.tooltipText
  ctx.fillText(valueText, tx, ty)
  ctx.fillStyle = palette.gridLabel
  ctx.fillText(separator + timeText, tx + valueW, ty)
  ctx.restore()
}

interface HoverEntry {
  color: string
  label: string
  value: number
}

function drawMultiCrosshair(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  palette: LivelinePalette,
  hoverX: number,
  hoverTime: number,
  entries: ReadonlyArray<HoverEntry>,
  formatValue: (v: number) => string,
  formatTime: (t: number) => string,
  scrubOpacity: number,
  tooltipY: number | undefined,
  tooltipOutline: boolean | undefined,
  liveDotX: number | undefined
): void {
  if (scrubOpacity < 0.01 || entries.length === 0) return
  const { h, pad, toY } = layout
  ctx.save()
  ctx.globalAlpha = scrubOpacity * 0.5
  ctx.strokeStyle = palette.crosshairLine
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(hoverX, pad.top)
  ctx.lineTo(hoverX, h - pad.bottom)
  ctx.stroke()
  ctx.restore()
  const dotRadius = 4 * Math.min(scrubOpacity * 3, 1)
  if (dotRadius > 0.5) {
    ctx.globalAlpha = 1
    for (const entry of entries) {
      const y = toY(entry.value)
      ctx.beginPath()
      ctx.arc(hoverX, y, dotRadius, 0, Math.PI * 2)
      ctx.fillStyle = entry.color
      ctx.fill()
    }
  }
  if (scrubOpacity < 0.1 || layout.w < 300) return
  ctx.save()
  ctx.globalAlpha = scrubOpacity
  ctx.font = "400 13px \"SF Mono\", Menlo, monospace"
  ctx.textAlign = "left"
  const timeText = formatTime(hoverTime)
  const sep = "  \xB7  "
  const dotInline = " "
  const segments: Array<{ text: string; color: string; isDot?: boolean }> = [
    { text: timeText, color: palette.gridLabel }
  ]
  for (const e of entries) {
    segments.push({ text: sep, color: palette.gridLabel })
    segments.push({ text: dotInline, color: e.color, isDot: true })
    const label = e.label ? `${e.label} ` : ""
    if (label) segments.push({ text: label, color: palette.gridLabel })
    segments.push({ text: formatValue(e.value), color: palette.tooltipText })
  }
  let totalW = 0
  const segWidths: number[] = []
  for (const seg of segments) {
    const w = seg.isDot ? 12 : ctx.measureText(seg.text).width
    segWidths.push(w)
    totalW += w
  }
  let tx = hoverX - totalW / 2
  const minX = pad.left + 4
  const dotRightEdge = liveDotX != null ? liveDotX + 7 : layout.w - pad.right
  const maxX = dotRightEdge - totalW
  if (tx < minX) tx = minX
  if (tx > maxX) tx = maxX
  const ty = pad.top + (tooltipY ?? 14) + 10
  if (tooltipOutline !== false) {
    ctx.strokeStyle = palette.tooltipBg
    ctx.lineWidth = 3
    ctx.lineJoin = "round"
    let ox2 = tx
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]!
      if (!seg.isDot) {
        ctx.strokeText(seg.text, ox2, ty)
      }
      ox2 += segWidths[i]!
    }
  }
  let ox = tx
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!
    if (seg.isDot) {
      ctx.beginPath()
      ctx.arc(ox + 4, ty - 4, 3.5, 0, Math.PI * 2)
      ctx.fillStyle = seg.color
      ctx.fill()
    } else {
      ctx.fillStyle = seg.color
      ctx.fillText(seg.text, ox, ty)
    }
    ox += segWidths[i]!
  }
  ctx.restore()
}

function drawReferenceLine(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  palette: LivelinePalette,
  ref: LivelineReferenceLine
): void {
  const { w, h, pad, toY, chartW } = layout
  const y = toY(ref.value)
  if (y < pad.top - 10 || y > h - pad.bottom + 10) return
  const label = ref.label ?? ""
  if (label) {
    ctx.font = "500 11px system-ui, sans-serif"
    const textW = ctx.measureText(label).width
    const centerX = pad.left + chartW / 2
    const gapPad = 8
    ctx.strokeStyle = palette.refLine
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(pad.left, y)
    ctx.lineTo(centerX - textW / 2 - gapPad, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(centerX + textW / 2 + gapPad, y)
    ctx.lineTo(w - pad.right, y)
    ctx.stroke()
    ctx.fillStyle = palette.refLabel
    ctx.textAlign = "center"
    ctx.fillText(label, centerX, y + 4)
  } else {
    ctx.strokeStyle = palette.refLine
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(pad.left, y)
    ctx.lineTo(w - pad.right, y)
    ctx.stroke()
    ctx.setLineDash([])
  }
}

function niceTimeInterval(windowSecs: number): number {
  if (windowSecs <= 15) return 2
  if (windowSecs <= 30) return 5
  if (windowSecs <= 60) return 10
  if (windowSecs <= 120) return 15
  if (windowSecs <= 300) return 30
  if (windowSecs <= 600) return 60
  if (windowSecs <= 1800) return 300
  if (windowSecs <= 3600) return 600
  if (windowSecs <= 14400) return 1800
  if (windowSecs <= 43200) return 3600
  if (windowSecs <= 86400) return 7200
  if (windowSecs <= 604800) return 86400
  return 604800
}

const FADE = 0.08

function drawTimeAxis(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  palette: LivelinePalette,
  _windowSecs: number,
  targetWindowSecs: number,
  formatTime: (t: number) => string,
  state: TimeAxisState,
  dt: number
): void {
  const { h, pad, leftEdge, rightEdge, toX } = layout
  const chartLeft = pad.left
  const chartRight = layout.w - pad.right
  const chartW = chartRight - chartLeft
  const fadeZone = 50
  const edgeAlpha = (x: number) => {
    const fromLeft = x - chartLeft
    const fromRight = chartRight - x
    const fromEdge = Math.min(fromLeft, fromRight)
    if (fromEdge >= fadeZone) return 1
    if (fromEdge <= 0) return 0
    return fromEdge / fadeZone
  }
  ctx.font = palette.labelFont
  const targetPxPerSec = chartW / targetWindowSecs
  let interval = niceTimeInterval(targetWindowSecs)
  while (interval * targetPxPerSec < 60 && interval < targetWindowSecs) {
    interval *= 2
  }
  const useLocalDays = interval >= 86400
  let firstTime: number
  if (useLocalDays) {
    const d = new Date((leftEdge - interval) * 1e3)
    d.setHours(0, 0, 0, 0)
    firstTime = d.getTime() / 1e3
  } else {
    firstTime = Math.ceil((leftEdge - interval) / interval) * interval
  }
  const targets = new Set<number>()
  for (let t = firstTime; t <= rightEdge + interval && targets.size < 30; t += interval) {
    targets.add(Math.round(t * 100))
  }
  for (const key of targets) {
    const text = formatTime(key / 100)
    const existing = state.labels.get(key)
    if (!existing) {
      state.labels.set(key, { alpha: 0, text })
    } else {
      existing.text = text
    }
  }
  for (const [key, label] of state.labels) {
    const x = toX(key / 100)
    const isTarget = targets.has(key)
    const target = isTarget ? edgeAlpha(x) : 0
    let next = lerp(label.alpha, target, FADE, dt)
    if (Math.abs(next - target) < 0.02) next = target
    if (next < 0.01 && target === 0) {
      state.labels.delete(key)
    } else {
      label.alpha = next
    }
  }
  const baseAlpha = ctx.globalAlpha
  const lineY = h - pad.bottom
  const tickLen = 5
  ctx.strokeStyle = palette.gridLine
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(chartLeft, lineY)
  ctx.lineTo(chartRight, lineY)
  ctx.stroke()
  ctx.textAlign = "center"
  const labels: Array<{ x: number; alpha: number; text: string; w: number }> = []
  for (const [key, label] of state.labels) {
    if (label.alpha < 0.02) continue
    const x = toX(key / 100)
    if (x < chartLeft - 20 || x > chartRight) continue
    const w = ctx.measureText(label.text).width
    labels.push({ x, alpha: label.alpha, text: label.text, w })
  }
  labels.sort((a, b) => a.x - b.x)
  const drawn: typeof labels = []
  for (const label of labels) {
    const left = label.x - label.w / 2
    if (drawn.length > 0) {
      const prev = drawn[drawn.length - 1]!
      const prevRight = prev.x + prev.w / 2
      if (left < prevRight + 8) {
        if (label.alpha > prev.alpha) {
          drawn[drawn.length - 1] = label
        }
        continue
      }
    }
    drawn.push(label)
  }
  for (const label of drawn) {
    ctx.save()
    ctx.globalAlpha = baseAlpha * label.alpha
    ctx.strokeStyle = palette.gridLine
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(label.x, lineY)
    ctx.lineTo(label.x, lineY + tickLen)
    ctx.stroke()
    ctx.fillStyle = palette.timeLabel
    ctx.fillText(label.text, label.x, lineY + tickLen + 14)
    ctx.restore()
  }
}

function drawEmpty(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pad: Pad,
  palette: LivelinePalette,
  alpha = 1,
  now_ms = 0,
  skipLine = false,
  emptyText?: string
): void {
  const chartW = w - pad.left - pad.right
  const chartH = h - pad.top - pad.bottom
  const centerY = pad.top + chartH / 2
  const cx = pad.left + chartW / 2
  const text = emptyText ?? "No data to display"
  const amplitude = chartH * LOADING_AMPLITUDE_RATIO
  ctx.save()
  ctx.font = "400 12px system-ui, -apple-system, sans-serif"
  const textW = ctx.measureText(text).width
  const gapHalf = textW / 2 + 20
  const fadeW = 30
  if (!skipLine) {
    const scroll = now_ms * LOADING_SCROLL_SPEED
    const breath = loadingBreath(now_ms)
    const numPts = 32
    const pts: Pt[] = []
    for (let i = 0; i <= numPts; i++) {
      const t = i / numPts
      const x = pad.left + t * chartW
      const y = loadingY(t, centerY, amplitude, scroll)
      pts.push([x, y])
    }
    ctx.beginPath()
    ctx.moveTo(pts[0]![0], pts[0]![1])
    drawSpline(ctx, pts)
    ctx.strokeStyle = palette.gridLabel
    ctx.lineWidth = palette.lineWidth
    ctx.globalAlpha = breath * alpha
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.stroke()
  }
  ctx.save()
  ctx.globalCompositeOperation = "destination-out"
  const gapLeft = cx - gapHalf - fadeW
  const gapRight = cx + gapHalf + fadeW
  const eraseGrad = ctx.createLinearGradient(gapLeft, 0, gapRight, 0)
  eraseGrad.addColorStop(0, "rgba(0,0,0,0)")
  eraseGrad.addColorStop(fadeW / (gapRight - gapLeft), "rgba(0,0,0,1)")
  eraseGrad.addColorStop(1 - fadeW / (gapRight - gapLeft), "rgba(0,0,0,1)")
  eraseGrad.addColorStop(1, "rgba(0,0,0,0)")
  ctx.fillStyle = eraseGrad
  ctx.globalAlpha = alpha
  const eraseH = amplitude * 2 + palette.lineWidth + 6
  ctx.fillRect(gapLeft, centerY - eraseH / 2, gapRight - gapLeft, eraseH)
  ctx.restore()
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.globalAlpha = 0.35 * alpha
  ctx.fillStyle = palette.gridLabel
  ctx.fillText(text, cx, centerY)
  ctx.restore()
}

const FADE_EDGE_WIDTH = 40
const CROSSHAIR_FADE_MIN_PX = 5

interface FrameOptions {
  visible: ReadonlyArray<LivelinePoint>
  smoothValue: number
  now: number
  momentum: LivelineMomentum
  arrowState: ArrowState
  showGrid: boolean
  showMomentum: boolean
  showPulse: boolean
  showFill: boolean
  referenceLine: LivelineReferenceLine | undefined
  hoverX: number | null
  hoverValue: number | null
  hoverTime: number | null
  scrubAmount: number
  windowSecs: number
  formatValue: (v: number) => string
  formatTime: (t: number) => string
  gridState: GridState
  timeAxisState: TimeAxisState
  dt: number
  targetWindowSecs: number
  tooltipY: number | undefined
  tooltipOutline: boolean | undefined
  chartReveal: number
  pauseProgress: number
  now_ms: number
}

function drawFrame(ctx: CanvasRenderingContext2D, layout: Layout, palette: LivelinePalette, opts: FrameOptions): void {
  const reveal = opts.chartReveal
  const pause = opts.pauseProgress
  const revealRamp = (start: number, end: number) => {
    const t = Math.max(0, Math.min(1, (reveal - start) / (end - start)))
    return t * t * (3 - 2 * t)
  }
  if (opts.referenceLine && reveal > 0.01) {
    ctx.save()
    if (reveal < 1) ctx.globalAlpha = reveal
    drawReferenceLine(ctx, layout, palette, opts.referenceLine)
    ctx.restore()
  }
  if (opts.showGrid) {
    const gridAlpha = reveal < 1 ? revealRamp(0.15, 0.7) : 1
    if (gridAlpha > 0.01) {
      ctx.save()
      if (gridAlpha < 1) ctx.globalAlpha = gridAlpha
      drawGrid(ctx, layout, palette, opts.formatValue, opts.gridState, opts.dt)
      ctx.restore()
    }
  }
  const scrubX = opts.scrubAmount > 0.05 ? opts.hoverX : null
  const pts = drawLine(ctx, layout, palette, opts.visible, opts.smoothValue, opts.now, opts.showFill, scrubX, opts.scrubAmount, reveal, opts.now_ms)
  {
    const timeAlpha = reveal < 1 ? revealRamp(0.15, 0.7) : 1
    if (timeAlpha > 0.01) {
      ctx.save()
      if (timeAlpha < 1) ctx.globalAlpha = timeAlpha
      drawTimeAxis(ctx, layout, palette, opts.windowSecs, opts.targetWindowSecs, opts.formatTime, opts.timeAxisState, opts.dt)
      ctx.restore()
    }
  }
  if (pts && pts.length > 0) {
    const lastPt = pts[pts.length - 1]!
    let dotScrub = opts.scrubAmount
    if (opts.hoverX !== null && dotScrub > 0) {
      const distToLive = lastPt[0] - opts.hoverX
      const fadeStart = Math.min(80, layout.chartW * 0.3)
      dotScrub = distToLive < CROSSHAIR_FADE_MIN_PX
        ? 0
        : distToLive >= fadeStart
        ? opts.scrubAmount
        : (distToLive - CROSSHAIR_FADE_MIN_PX) / (fadeStart - CROSSHAIR_FADE_MIN_PX) * opts.scrubAmount
    }
    const dotAlpha = reveal < 0.3 ? 0 : (reveal - 0.3) / 0.7
    const showPulse = opts.showPulse && reveal > 0.6 && pause < 0.5
    if (dotAlpha > 0.01) {
      ctx.save()
      if (dotAlpha < 1) ctx.globalAlpha = dotAlpha
      drawDot(ctx, lastPt[0], lastPt[1], palette, showPulse, dotScrub, opts.now_ms)
      ctx.restore()
    }
    if (opts.showMomentum) {
      const arrowReveal = reveal < 1 ? revealRamp(0.6, 1) : 1
      const arrowAlpha = arrowReveal * (1 - pause)
      if (arrowAlpha > 0.01) {
        ctx.save()
        if (arrowAlpha < 1) ctx.globalAlpha = arrowAlpha
        drawArrows(ctx, lastPt[0], lastPt[1], opts.momentum, palette, opts.arrowState, opts.dt, opts.now_ms)
        ctx.restore()
      }
    }
  }
  const fadeW = FADE_EDGE_WIDTH
  ctx.save()
  ctx.globalCompositeOperation = "destination-out"
  const fadeGrad = ctx.createLinearGradient(layout.pad.left, 0, layout.pad.left + fadeW, 0)
  fadeGrad.addColorStop(0, "rgba(0, 0, 0, 1)")
  fadeGrad.addColorStop(1, "rgba(0, 0, 0, 0)")
  ctx.fillStyle = fadeGrad
  ctx.fillRect(0, 0, layout.pad.left + fadeW, layout.h)
  ctx.restore()
  if (opts.hoverX !== null && opts.hoverValue !== null && opts.hoverTime !== null && pts && pts.length > 0) {
    const lastPt = pts[pts.length - 1]!
    const distToLive = lastPt[0] - opts.hoverX
    const fadeStart = Math.min(80, layout.chartW * 0.3)
    const scrubOpacity = distToLive < CROSSHAIR_FADE_MIN_PX
      ? 0
      : distToLive >= fadeStart
      ? opts.scrubAmount
      : (distToLive - CROSSHAIR_FADE_MIN_PX) / (fadeStart - CROSSHAIR_FADE_MIN_PX) * opts.scrubAmount
    if (scrubOpacity > 0.01) {
      drawCrosshair(
        ctx,
        layout,
        palette,
        opts.hoverX,
        opts.hoverValue,
        opts.hoverTime,
        opts.formatValue,
        opts.formatTime,
        scrubOpacity,
        opts.tooltipY,
        lastPt[0], // liveDotX: the tooltip's right edge stops here
        opts.tooltipOutline
      )
    }
  }
}

interface SeriesEntry {
  visible: LivelinePoint[]
  smoothValue: number
  palette: LivelinePalette
  label: string | undefined
  alpha: number
}

interface MultiFrameOptions {
  series: ReadonlyArray<SeriesEntry>
  now: number
  showGrid: boolean
  showPulse: boolean
  referenceLine: LivelineReferenceLine | undefined
  hoverX: number | null
  hoverTime: number | null
  hoverEntries: ReadonlyArray<HoverEntry>
  scrubAmount: number
  windowSecs: number
  formatValue: (v: number) => string
  formatTime: (t: number) => string
  gridState: GridState
  timeAxisState: TimeAxisState
  dt: number
  targetWindowSecs: number
  tooltipY: number | undefined
  tooltipOutline: boolean | undefined
  chartReveal: number
  pauseProgress: number
  now_ms: number
  primaryPalette: LivelinePalette
}

function drawMultiFrame(ctx: CanvasRenderingContext2D, layout: Layout, opts: MultiFrameOptions): void {
  const palette = opts.primaryPalette
  const reveal = opts.chartReveal
  const revealRamp = (start: number, end: number) => {
    const t = Math.max(0, Math.min(1, (reveal - start) / (end - start)))
    return t * t * (3 - 2 * t)
  }
  if (opts.referenceLine && reveal > 0.01) {
    ctx.save()
    if (reveal < 1) ctx.globalAlpha = reveal
    drawReferenceLine(ctx, layout, palette, opts.referenceLine)
    ctx.restore()
  }
  if (opts.showGrid) {
    const gridAlpha = reveal < 1 ? revealRamp(0.15, 0.7) : 1
    if (gridAlpha > 0.01) {
      ctx.save()
      if (gridAlpha < 1) ctx.globalAlpha = gridAlpha
      drawGrid(ctx, layout, palette, opts.formatValue, opts.gridState, opts.dt)
      ctx.restore()
    }
  }
  const scrubX = opts.scrubAmount > 0.05 ? opts.hoverX : null
  const allPts: Array<{ pts: Pt[]; palette: LivelinePalette; label: string | undefined; alpha: number }> = []
  for (let si = 0; si < opts.series.length; si++) {
    const s = opts.series[si]!
    const seriesAlpha = s.alpha ?? 1
    const secondaryFade = si > 0 && reveal < 1 ? Math.min(1, reveal * 2) : 1
    const combinedAlpha = secondaryFade * seriesAlpha
    if (combinedAlpha < 0.01) continue
    ctx.save()
    if (combinedAlpha < 1) ctx.globalAlpha = combinedAlpha
    const pts = drawLine(
      ctx,
      layout,
      s.palette,
      s.visible,
      s.smoothValue,
      opts.now,
      false, // no fill
      scrubX,
      opts.scrubAmount,
      reveal,
      opts.now_ms
    )
    ctx.restore()
    if (pts && pts.length > 0) {
      allPts.push({ pts, palette: s.palette, label: s.label, alpha: seriesAlpha })
    }
  }
  {
    const timeAlpha = reveal < 1 ? revealRamp(0.15, 0.7) : 1
    if (timeAlpha > 0.01) {
      ctx.save()
      if (timeAlpha < 1) ctx.globalAlpha = timeAlpha
      drawTimeAxis(ctx, layout, palette, opts.windowSecs, opts.targetWindowSecs, opts.formatTime, opts.timeAxisState, opts.dt)
      ctx.restore()
    }
  }
  if (reveal > 0.3 && allPts.length > 0) {
    const dotAlpha = (reveal - 0.3) / 0.7
    const showPulse = opts.showPulse && reveal > 0.6 && opts.pauseProgress < 0.5
    for (const entry of allPts) {
      if (entry.alpha < 0.01) continue
      const lastPt = entry.pts[entry.pts.length - 1]!
      ctx.save()
      ctx.globalAlpha = dotAlpha * entry.alpha
      if (showPulse && entry.alpha > 0.5) {
        drawMultiDot(ctx, lastPt[0], lastPt[1], entry.palette.line, true, opts.now_ms, 3)
      } else {
        drawSimpleDot(ctx, lastPt[0], lastPt[1], entry.palette.line, 3)
      }
      if (entry.label) {
        ctx.font = "600 10px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
        ctx.textAlign = "left"
        ctx.fillStyle = entry.palette.line
        ctx.fillText(entry.label, lastPt[0] + 6, lastPt[1] + 3.5)
      }
      ctx.restore()
    }
  }
  ctx.save()
  ctx.globalCompositeOperation = "destination-out"
  const fadeGrad = ctx.createLinearGradient(layout.pad.left, 0, layout.pad.left + FADE_EDGE_WIDTH, 0)
  fadeGrad.addColorStop(0, "rgba(0, 0, 0, 1)")
  fadeGrad.addColorStop(1, "rgba(0, 0, 0, 0)")
  ctx.fillStyle = fadeGrad
  ctx.fillRect(0, 0, layout.pad.left + FADE_EDGE_WIDTH, layout.h)
  ctx.restore()
  if (opts.hoverX !== null && opts.hoverTime !== null && opts.hoverEntries.length > 0 && allPts.length > 0 && opts.scrubAmount > 0.01) {
    let maxLiveDotX = 0
    for (const entry of allPts) {
      if (entry.alpha < 0.01) continue
      const lastX = entry.pts[entry.pts.length - 1]![0]
      if (lastX > maxLiveDotX) maxLiveDotX = lastX
    }
    const distToLive = maxLiveDotX - opts.hoverX
    const fadeStart = Math.min(80, layout.chartW * 0.3)
    const scrubOpacity = distToLive < CROSSHAIR_FADE_MIN_PX
      ? 0
      : distToLive >= fadeStart
      ? opts.scrubAmount
      : (distToLive - CROSSHAIR_FADE_MIN_PX) / (fadeStart - CROSSHAIR_FADE_MIN_PX) * opts.scrubAmount
    if (scrubOpacity > 0.01) {
      drawMultiCrosshair(
        ctx,
        layout,
        palette,
        opts.hoverX,
        opts.hoverTime,
        opts.hoverEntries,
        opts.formatValue,
        opts.formatTime,
        scrubOpacity,
        opts.tooltipY,
        opts.tooltipOutline,
        maxLiveDotX
      )
    }
  }
}

function drawLoading(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pad: Pad,
  palette: LivelinePalette,
  now_ms: number,
  alpha = 1,
  strokeColor?: string
): void {
  const chartW = w - pad.left - pad.right
  const chartH = h - pad.top - pad.bottom
  const centerY = pad.top + chartH / 2
  const leftX = pad.left
  const amplitude = chartH * LOADING_AMPLITUDE_RATIO
  const scroll = now_ms * LOADING_SCROLL_SPEED
  const breath = loadingBreath(now_ms)
  const numPts = 32
  const pts: Pt[] = []
  for (let i = 0; i <= numPts; i++) {
    const t = i / numPts
    const x = leftX + t * chartW
    const y = loadingY(t, centerY, amplitude, scroll)
    pts.push([x, y])
  }
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(pts[0]![0], pts[0]![1])
  drawSpline(ctx, pts)
  ctx.strokeStyle = strokeColor ?? palette.line
  ctx.lineWidth = palette.lineWidth
  ctx.globalAlpha = breath * alpha
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.stroke()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Badge
// ---------------------------------------------------------------------------

function badgeSvgPath(pillW: number, pillH: number, tailLen: number, tailSpread: number): string {
  const r = pillH / 2
  const cx = tailLen + pillW - r
  const tl = tailLen + r
  return [
    `M${tl},0`,
    `L${cx},0`,
    `A${r},${r},0,0,1,${cx},${pillH}`,
    `L${tl},${pillH}`,
    `C${tailLen + 2},${pillH},${3},${r + tailSpread},0,${r}`,
    `C${3},${r - tailSpread},${tailLen + 2},0,${tl},0`,
    "Z"
  ].join(" ")
}

function badgePillOnly(pillW: number, pillH: number): string {
  const r = pillH / 2
  return [
    `M${r},0`,
    `L${pillW - r},0`,
    `A${r},${r},0,0,1,${pillW - r},${pillH}`,
    `L${r},${pillH}`,
    `A${r},${r},0,0,1,${r},0`,
    "Z"
  ].join(" ")
}

const BADGE_PAD_X = 10
const BADGE_PAD_Y = 3
const BADGE_TAIL_LEN = 5
const BADGE_TAIL_SPREAD = 2.5
const BADGE_LINE_H = 16

// ---------------------------------------------------------------------------
// Engine helpers
// ---------------------------------------------------------------------------

const SVG_NS = "http://www.w3.org/2000/svg"
const MAX_DELTA_MS = 50
const SCRUB_LERP_SPEED = 0.12
const BADGE_WIDTH_LERP = 0.15
const BADGE_Y_LERP = 0.35
const BADGE_Y_LERP_TRANSITIONING = 0.5
const MOMENTUM_COLOR_LERP = 0.12
const WINDOW_TRANSITION_MS = 750
const WINDOW_BUFFER = 0.05
const WINDOW_BUFFER_NO_BADGE = 0.015
const VALUE_SNAP_THRESHOLD = 1e-3
const ADAPTIVE_SPEED_BOOST = 0.2
const MOMENTUM_GREEN = [34, 197, 94]
const MOMENTUM_RED = [239, 68, 68]
const CHART_REVEAL_SPEED = 0.14
const CHART_REVEAL_SPEED_FWD = 0.09
const PAUSE_PROGRESS_SPEED = 0.12
const PAUSE_CATCHUP_SPEED = 0.08
const PAUSE_CATCHUP_SPEED_FAST = 0.22
const LOADING_ALPHA_SPEED = 0.14
const SERIES_TOGGLE_SPEED = 0.1

interface WindowTransition {
  from: number
  to: number
  startMs: number
  rangeFromMin: number
  rangeFromMax: number
  rangeToMin: number
  rangeToMax: number
}

interface BadgeDom {
  container: HTMLDivElement
  svg: SVGSVGElement
  path: SVGPathElement
  text: HTMLSpanElement
  displayW: number
  targetW: number
}

interface HoverMemory {
  x: number
  value: number
  time: number
}

interface EngineSeries {
  id: string
  data: ReadonlyArray<LivelinePoint>
  value: number
  palette: LivelinePalette
  label: string | undefined
}

/** What the engine reads every frame; the component rebuilds it on each render. */
export interface EngineConfig {
  data: ReadonlyArray<LivelinePoint>
  value: number
  palette: LivelinePalette
  windowSecs: number
  lerpSpeed: number
  showGrid: boolean
  showBadge: boolean
  showMomentum: boolean
  momentumOverride: LivelineMomentum | undefined
  showFill: boolean
  referenceLine: LivelineReferenceLine | undefined
  formatValue: (v: number) => string
  formatTime: (t: number) => string
  padding: Pad
  onHover: ((point: LivelineHoverPoint | null) => void) | undefined
  showPulse: boolean
  scrub: boolean
  exaggerate: boolean
  badgeTail: boolean
  badgeVariant: LivelineBadgeVariant
  tooltipY: number
  tooltipOutline: boolean
  valueMomentumColor: boolean
  showValue: boolean
  loading: boolean
  paused: boolean
  emptyText: string | undefined
  multiSeries: ReadonlyArray<EngineSeries> | undefined
  isMultiSeries: boolean
  hiddenSeriesIds: ReadonlySet<string> | undefined
}

function computeAdaptiveSpeed(
  value: number,
  displayValue: number,
  displayMin: number,
  displayMax: number,
  lerpSpeed: number,
  noMotion: boolean
): number {
  const valGap = Math.abs(value - displayValue)
  const prevRange = displayMax - displayMin || 1
  const gapRatio = Math.min(valGap / prevRange, 1)
  return noMotion ? 1 : lerpSpeed + (1 - gapRatio) * ADAPTIVE_SPEED_BOOST
}

function updateWindowTransition(
  cfg: EngineConfig,
  wt: WindowTransition,
  displayWindow: number,
  displayMin: number,
  displayMax: number,
  noMotion: boolean,
  now_ms: number,
  now: number,
  points: ReadonlyArray<LivelinePoint>,
  smoothValue: number,
  buffer: number
): { windowSecs: number; windowTransProgress: number } {
  if (wt.to !== cfg.windowSecs) {
    wt.from = displayWindow
    wt.to = cfg.windowSecs
    wt.startMs = now_ms
    wt.rangeFromMin = displayMin
    wt.rangeFromMax = displayMax
    const targetRightEdge = now + cfg.windowSecs * buffer
    const targetLeftEdge = targetRightEdge - cfg.windowSecs
    const targetVisible: LivelinePoint[] = []
    for (const p of points) {
      if (p.time >= targetLeftEdge - 2 && p.time <= targetRightEdge) {
        targetVisible.push(p)
      }
    }
    if (targetVisible.length > 0) {
      const targetRange = computeRange(targetVisible, smoothValue, cfg.referenceLine?.value, cfg.exaggerate)
      wt.rangeToMin = targetRange.min
      wt.rangeToMax = targetRange.max
    }
  }
  let windowTransProgress = 0
  let resultWindow: number
  if (noMotion || wt.startMs === 0) {
    resultWindow = cfg.windowSecs
  } else {
    const elapsed = now_ms - wt.startMs
    const duration = WINDOW_TRANSITION_MS
    const t = Math.min(elapsed / duration, 1)
    const eased = (1 - Math.cos(t * Math.PI)) / 2
    windowTransProgress = eased
    const logFrom = Math.log(wt.from)
    const logTo = Math.log(wt.to)
    resultWindow = Math.exp(logFrom + (logTo - logFrom) * eased)
    if (t >= 1) {
      resultWindow = cfg.windowSecs
      wt.startMs = 0
      windowTransProgress = 0
    }
  }
  return { windowSecs: resultWindow, windowTransProgress }
}

function updateRange(
  computedRange: { min: number; max: number },
  rangeInited: boolean,
  targetMin: number,
  targetMax: number,
  displayMin: number,
  displayMax: number,
  isTransitioning: boolean,
  windowTransProgress: number,
  wt: WindowTransition,
  adaptiveSpeed: number,
  chartH: number,
  dt: number
) {
  if (!rangeInited) {
    return {
      minVal: computedRange.min,
      maxVal: computedRange.max,
      valRange: computedRange.max - computedRange.min || 1e-3,
      targetMin: computedRange.min,
      targetMax: computedRange.max,
      displayMin: computedRange.min,
      displayMax: computedRange.max,
      rangeInited: true
    }
  }
  if (isTransitioning) {
    displayMin = wt.rangeFromMin + (wt.rangeToMin - wt.rangeFromMin) * windowTransProgress
    displayMax = wt.rangeFromMax + (wt.rangeToMax - wt.rangeFromMax) * windowTransProgress
    targetMin = computedRange.min
    targetMax = computedRange.max
  } else {
    const curRange = displayMax - displayMin
    targetMin = computedRange.min
    targetMax = computedRange.max
    displayMin = lerp(displayMin, targetMin, adaptiveSpeed, dt)
    displayMax = lerp(displayMax, targetMax, adaptiveSpeed, dt)
    const pxThreshold = 0.5 * curRange / chartH || 1e-3
    if (Math.abs(displayMin - targetMin) < pxThreshold) displayMin = targetMin
    if (Math.abs(displayMax - targetMax) < pxThreshold) displayMax = targetMax
  }
  return {
    minVal: displayMin,
    maxVal: displayMax,
    valRange: displayMax - displayMin || 1e-3,
    targetMin,
    targetMax,
    displayMin,
    displayMax,
    rangeInited: true
  }
}

function updateHoverState(
  hoverPixelX: number | null,
  pad: Pad,
  w: number,
  layout: Layout,
  now: number,
  visible: ReadonlyArray<LivelinePoint>,
  scrubAmount: number,
  lastHover: HoverMemory | null,
  cfg: EngineConfig,
  noMotion: boolean,
  leftEdge: number,
  rightEdge: number,
  chartW: number,
  dt: number
) {
  let hoverValue: number | null = null
  let hoverTime: number | null = null
  let hoverChartX: number | null = null
  let isActiveHover = false
  if (hoverPixelX !== null && hoverPixelX >= pad.left && hoverPixelX <= w - pad.right) {
    const maxHoverX = layout.toX(now)
    const clampedX = Math.min(hoverPixelX, maxHoverX)
    const t = leftEdge + (clampedX - pad.left) / chartW * (rightEdge - leftEdge)
    const v = interpolateAtTime(visible, t)
    if (v !== null) {
      hoverValue = v
      hoverTime = t
      hoverChartX = clampedX
      isActiveHover = true
      lastHover = { x: clampedX, value: v, time: t }
      cfg.onHover?.({ time: t, value: v, x: clampedX, y: layout.toY(v) })
    }
  }
  const scrubTarget = isActiveHover ? 1 : 0
  if (noMotion) {
    scrubAmount = scrubTarget
  } else {
    scrubAmount += (scrubTarget - scrubAmount) * SCRUB_LERP_SPEED
    if (scrubAmount < 0.01) scrubAmount = 0
    if (scrubAmount > 0.99) scrubAmount = 1
  }
  let drawHoverX = hoverChartX
  let drawHoverValue = hoverValue
  let drawHoverTime = hoverTime
  if (!isActiveHover && scrubAmount > 0 && lastHover) {
    drawHoverX = lastHover.x
    drawHoverValue = lastHover.value
    drawHoverTime = lastHover.time
  }
  return {
    hoverX: drawHoverX,
    hoverValue: drawHoverValue,
    hoverTime: drawHoverTime,
    scrubAmount,
    isActiveHover,
    lastHover
  }
}

function updateBadgeDOM(
  badge: BadgeDom,
  cfg: EngineConfig,
  smoothValue: number,
  layout: Layout,
  momentum: LivelineMomentum,
  badgeY: number | null,
  badgeColor: { green: number },
  isWindowTransitioning: boolean,
  noMotion: boolean,
  ctx: CanvasRenderingContext2D,
  dt: number,
  chartReveal = 1
): number | null {
  if (!cfg.showBadge || chartReveal < 0.25) {
    badge.container.style.display = "none"
    return badgeY
  }
  badge.container.style.display = ""
  const badgeOpacity = chartReveal < 0.5 ? (chartReveal - 0.25) / 0.25 : 1
  badge.container.style.opacity = badgeOpacity < 1 ? String(badgeOpacity) : ""
  const { w, h, pad } = layout
  const text = cfg.formatValue(smoothValue)
  badge.text.textContent = text
  badge.text.style.font = cfg.palette.labelFont
  badge.text.style.lineHeight = `${BADGE_LINE_H}px`
  const tailLen = cfg.badgeTail ? BADGE_TAIL_LEN : 0
  badge.text.style.padding = `${BADGE_PAD_Y}px ${BADGE_PAD_X}px ${BADGE_PAD_Y}px ${tailLen + BADGE_PAD_X}px`
  ctx.font = cfg.palette.labelFont
  const template = text.replace(/[0-9]/g, "8")
  const targetTextW = ctx.measureText(template).width
  badge.targetW = targetTextW
  if (badge.displayW === 0) badge.displayW = targetTextW
  badge.displayW = lerp(badge.displayW, badge.targetW, BADGE_WIDTH_LERP, dt)
  if (Math.abs(badge.displayW - badge.targetW) < 0.3) badge.displayW = badge.targetW
  const textW = badge.displayW
  const pillW = textW + BADGE_PAD_X * 2
  const pillH = BADGE_LINE_H + BADGE_PAD_Y * 2
  const totalW = tailLen + pillW
  badge.svg.setAttribute("width", String(Math.ceil(totalW)))
  badge.svg.setAttribute("height", String(pillH))
  badge.svg.setAttribute("viewBox", `0 0 ${totalW} ${pillH}`)
  badge.path.setAttribute("d", cfg.badgeTail ? badgeSvgPath(pillW, pillH, BADGE_TAIL_LEN, BADGE_TAIL_SPREAD) : badgePillOnly(pillW, pillH))
  const centerY = pad.top + layout.chartH / 2
  const realTargetY = Math.max(pad.top, Math.min(h - pad.bottom, layout.toY(smoothValue)))
  const targetBadgeY = chartReveal < 1 ? centerY + (realTargetY - centerY) * chartReveal : realTargetY
  if (badgeY === null || noMotion) {
    badgeY = targetBadgeY
  } else {
    const badgeSpeed = isWindowTransitioning ? BADGE_Y_LERP_TRANSITIONING : BADGE_Y_LERP
    badgeY = lerp(badgeY, targetBadgeY, badgeSpeed, dt)
  }
  const badgeLeft = w - pad.right + 8 - BADGE_PAD_X - tailLen
  const badgeTop = badgeY - pillH / 2
  badge.container.style.transform = `translate3d(${badgeLeft}px, ${badgeTop}px, 0)`
  if (cfg.badgeVariant === "minimal") {
    badge.path.setAttribute("fill", cfg.palette.badgeOuterBg)
    badge.text.style.color = cfg.palette.tooltipText
    badge.container.style.filter = `drop-shadow(0 1px 4px ${cfg.palette.badgeOuterShadow})`
  } else {
    badge.container.style.filter = ""
    badge.text.style.color = "#fff"
    const bs = badgeColor
    let fillColor: string
    if (!cfg.showMomentum) {
      fillColor = cfg.palette.line
    } else {
      const target = momentum === "up" ? 1 : momentum === "down" ? 0 : bs.green
      bs.green = noMotion ? target : lerp(bs.green, target, MOMENTUM_COLOR_LERP, dt)
      if (bs.green > 0.99) bs.green = 1
      if (bs.green < 0.01) bs.green = 0
      const g = bs.green
      const rr = Math.round(MOMENTUM_RED[0]! + (MOMENTUM_GREEN[0]! - MOMENTUM_RED[0]!) * g)
      const gg = Math.round(MOMENTUM_RED[1]! + (MOMENTUM_GREEN[1]! - MOMENTUM_RED[1]!) * g)
      const bb = Math.round(MOMENTUM_RED[2]! + (MOMENTUM_GREEN[2]! - MOMENTUM_RED[2]!) * g)
      fillColor = `rgb(${rr},${gg},${bb})`
    }
    badge.path.setAttribute("fill", fillColor)
  }
  return badgeY
}

// ---------------------------------------------------------------------------
// Engine: one per mounted chart. Same state, same order of work, same frame
// loop as the React hook; the config is swapped with `update`.
// ---------------------------------------------------------------------------

interface Engine {
  readonly update: (config: EngineConfig) => void
  readonly destroy: () => void
}

const createEngine = (container: HTMLElement, canvas: HTMLCanvasElement, initial: EngineConfig): Engine => {
  let cfg = initial
  let displayValue = initial.value
  const displayValues = new Map<string, number>()
  const seriesAlpha = new Map<string, number>()
  let displayMin = 0
  let displayMax = 0
  let targetMin = 0
  let targetMax = 0
  let rangeInited = false
  let displayWindow = initial.windowSecs
  const windowTransition: WindowTransition = {
    from: initial.windowSecs,
    to: initial.windowSecs,
    startMs: 0,
    rangeFromMin: 0,
    rangeFromMax: 0,
    rangeToMin: 0,
    rangeToMax: 0
  }
  const arrowState: ArrowState = { up: 0, down: 0 }
  const gridState: GridState = { interval: 0, labels: new Map() }
  const timeAxisState: TimeAxisState = { labels: new Map() }
  const badgeColor = { green: 1 }
  let badgeY: number | null = null
  let reducedMotion = false
  let size = { w: 0, h: 0 }
  let ctx: CanvasRenderingContext2D | null = null
  let raf = 0
  let lastFrame = 0
  let badge: BadgeDom | null = null
  let hoverX: number | null = null
  let scrubAmount = 0
  let lastHover: HoverMemory | null = null
  let lastHoverEntries: ReadonlyArray<HoverEntry> = []
  let chartRevealValue = 0
  let pauseProgressValue = 0
  let timeDebt = 0
  let lastData: ReadonlyArray<LivelinePoint> = []
  let lastMultiSeries: ReadonlyArray<EngineSeries> = []
  let frozenNow = 0
  let pausedData: ReadonlyArray<LivelinePoint> | null = null
  let pausedMultiData: Map<string, { data: LivelinePoint[]; value: number }> | null = null
  let loadingAlphaValue = initial.loading ? 1 : 0

  // The badge: an absolutely placed pill (svg path and text) inside the container.
  {
    const el = document.createElement("div")
    el.style.cssText = "position:absolute;top:0;left:0;pointer-events:none;will-change:transform;display:none;z-index:1;"
    const svg = document.createElementNS(SVG_NS, "svg")
    svg.style.cssText = "position:absolute;top:0;left:0;"
    const path = document.createElementNS(SVG_NS, "path")
    svg.appendChild(path)
    const text = document.createElement("span")
    text.style.cssText = "position:relative;display:block;color:#fff;white-space:nowrap;"
    el.appendChild(svg)
    el.appendChild(text)
    container.appendChild(el)
    badge = { container: el, svg, path, text, displayW: 0, targetW: 0 }
  }

  const ro = new ResizeObserver((entries) => {
    const entry = entries[0]
    if (!entry) return
    const { width, height } = entry.contentRect
    size = { w: width, h: height }
  })
  ro.observe(container)
  {
    const rect = container.getBoundingClientRect()
    size = { w: rect.width, h: rect.height }
  }

  const onMove = (e: MouseEvent) => {
    if (!cfg.scrub) return
    const rect = container.getBoundingClientRect()
    hoverX = e.clientX - rect.left
  }
  const onLeave = () => {
    hoverX = null
    cfg.onHover?.(null)
  }
  const onTouchStart = (e: TouchEvent) => {
    if (!cfg.scrub) return
    if (e.touches.length !== 1) return
    const rect = container.getBoundingClientRect()
    hoverX = e.touches[0]!.clientX - rect.left
  }
  const onTouchMove = (e: TouchEvent) => {
    if (!cfg.scrub) return
    if (e.touches.length !== 1) return
    e.preventDefault()
    const rect = container.getBoundingClientRect()
    hoverX = e.touches[0]!.clientX - rect.left
  }
  const onTouchEnd = () => {
    hoverX = null
    cfg.onHover?.(null)
  }
  container.addEventListener("mousemove", onMove)
  container.addEventListener("mouseleave", onLeave)
  container.addEventListener("touchstart", onTouchStart, { passive: true })
  container.addEventListener("touchmove", onTouchMove, { passive: false })
  container.addEventListener("touchend", onTouchEnd)
  container.addEventListener("touchcancel", onTouchEnd)

  const mql = window.matchMedia("(prefers-reduced-motion: reduce)")
  reducedMotion = mql.matches
  const onMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches
  }
  mql.addEventListener("change", onMotionChange)

  // The value span is the first child of the wrapper the three siblings share
  // (the original holds it in a ref; the port adds no attribute to it).
  const valueElement = (): HTMLElement | null => {
    if (!cfg.showValue) return null
    const first = container.parentElement?.firstElementChild
    return first instanceof HTMLElement && first.localName === "span" ? first : null
  }

  const hideBadge = () => {
    if (badge) badge.container.style.display = "none"
  }

  // Everything after the data checks that both the empty and the multi-series
  // branches share: the loading line, the empty message and the left fade.
  const drawNoData = (w: number, h: number, pad: Pad, now_ms: number, loadingAlpha: number, loadingColor: string | undefined) => {
    const c = ctx!
    if (loadingAlpha > 0.01) {
      drawLoading(c, w, h, pad, cfg.palette, now_ms, loadingAlpha, loadingColor)
    }
    if (1 - loadingAlpha > 0.01) {
      drawEmpty(c, w, h, pad, cfg.palette, 1 - loadingAlpha, now_ms, false, cfg.emptyText)
    }
    c.save()
    c.globalCompositeOperation = "destination-out"
    const fadeGrad = c.createLinearGradient(pad.left, 0, pad.left + FADE_EDGE_WIDTH, 0)
    fadeGrad.addColorStop(0, "rgba(0, 0, 0, 1)")
    fadeGrad.addColorStop(1, "rgba(0, 0, 0, 0)")
    c.fillStyle = fadeGrad
    c.fillRect(0, 0, pad.left + FADE_EDGE_WIDTH, h)
    c.restore()
    hideBadge()
  }

  const draw = (): void => {
    if (document.hidden) {
      raf = 0
      return
    }
    const { w, h } = size
    if (w === 0 || h === 0) {
      raf = requestAnimationFrame(draw)
      return
    }
    const dpr = getDpr()
    const now_ms = performance.now()
    const dt = lastFrame ? Math.min(now_ms - lastFrame, MAX_DELTA_MS) : 16.67
    lastFrame = now_ms
    const targetW = Math.round(w * dpr)
    const targetH = Math.round(h * dpr)
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    }
    if (!ctx || ctx.canvas !== canvas) {
      ctx = canvas.getContext("2d")
    }
    if (!ctx) {
      raf = requestAnimationFrame(draw)
      return
    }
    applyDpr(ctx, dpr, w, h)
    const noMotion = reducedMotion
    if (cfg.isMultiSeries && cfg.multiSeries) {
      if (cfg.paused && pausedMultiData === null) {
        const snap = new Map<string, { data: LivelinePoint[]; value: number }>()
        for (const s of cfg.multiSeries) {
          if (s.data.length >= 2) snap.set(s.id, { data: s.data.slice(), value: s.value })
        }
        if (snap.size > 0) pausedMultiData = snap
      }
      if (!cfg.paused) {
        pausedMultiData = null
      }
    } else {
      if (cfg.paused && pausedData === null && cfg.data.length >= 2) {
        pausedData = cfg.data.slice()
      }
      if (!cfg.paused) {
        pausedData = null
      }
    }
    const points = pausedData ?? cfg.data
    const hasMultiData = cfg.isMultiSeries && cfg.multiSeries ? cfg.multiSeries.some((s) => s.data.length >= 2) : false
    const hasData = hasMultiData || points.length >= 2
    const pad = cfg.padding
    const chartH = h - pad.top - pad.bottom
    const pauseTarget = cfg.paused ? 1 : 0
    pauseProgressValue = noMotion ? pauseTarget : lerp(pauseProgressValue, pauseTarget, PAUSE_PROGRESS_SPEED, dt)
    if (pauseProgressValue < 5e-3) pauseProgressValue = 0
    if (pauseProgressValue > 0.995) pauseProgressValue = 1
    const pauseProgress = pauseProgressValue
    const pausedDt = dt * (1 - pauseProgress)
    const realDtSec = dt / 1e3
    timeDebt += realDtSec * pauseProgress
    if (!cfg.paused && timeDebt > 1e-3) {
      const catchUpSpeed = timeDebt > 10 ? PAUSE_CATCHUP_SPEED_FAST : PAUSE_CATCHUP_SPEED
      timeDebt = lerp(timeDebt, 0, catchUpSpeed, dt)
      if (timeDebt < 0.01) timeDebt = 0
    }
    const loadingTarget = cfg.loading ? 1 : 0
    loadingAlphaValue = noMotion ? loadingTarget : lerp(loadingAlphaValue, loadingTarget, LOADING_ALPHA_SPEED, dt)
    if (loadingAlphaValue < 0.01) loadingAlphaValue = 0
    if (loadingAlphaValue > 0.99) loadingAlphaValue = 1
    const loadingAlpha = loadingAlphaValue
    const revealTarget = !cfg.loading && hasData ? 1 : 0
    chartRevealValue = noMotion
      ? revealTarget
      : lerp(chartRevealValue, revealTarget, revealTarget === 1 ? CHART_REVEAL_SPEED_FWD : CHART_REVEAL_SPEED, dt)
    if (Math.abs(chartRevealValue - revealTarget) < 5e-3) {
      chartRevealValue = revealTarget
    }
    const chartReveal = chartRevealValue
    if (chartReveal < 0.01) {
      rangeInited = false
    }
    let useStash: boolean
    let useMultiStash: boolean
    {
      useMultiStash = !hasData && chartReveal > 5e-3 && lastMultiSeries.length > 0
      if (hasMultiData && cfg.multiSeries) {
        lastMultiSeries = cfg.multiSeries.map((s) => ({
          id: s.id,
          data: s.data.slice(),
          value: s.value,
          palette: s.palette,
          label: s.label
        }))
      }
      if (hasData && !cfg.isMultiSeries) lastMultiSeries = []
      useStash = !useMultiStash && !hasData && chartReveal > 5e-3 && lastData.length >= 2
      if (hasData && !cfg.isMultiSeries) lastData = points
    }
    if (!hasData && !useStash && !useMultiStash) {
      const loadingColor = cfg.isMultiSeries || lastMultiSeries.length > 0 ? cfg.palette.gridLabel : undefined
      drawNoData(w, h, pad, now_ms, loadingAlpha, loadingColor)
      raf = requestAnimationFrame(draw)
      return
    }
    if (cfg.isMultiSeries && cfg.multiSeries && cfg.multiSeries.length > 0 || useMultiStash) {
      const effectiveMultiSeries = useMultiStash ? lastMultiSeries : cfg.multiSeries!
      let labelReserve = 0
      if (effectiveMultiSeries.some((s) => s.label)) {
        ctx.font = "600 10px -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
        let maxLabelW = 0
        for (const s of effectiveMultiSeries) {
          if (s.label) {
            const lw = ctx.measureText(s.label).width
            if (lw > maxLabelW) maxLabelW = lw
          }
        }
        labelReserve = Math.max(0, maxLabelW - 2) * chartReveal
      }
      const chartW = w - pad.left - pad.right - labelReserve
      const buffer = cfg.showBadge ? WINDOW_BUFFER : WINDOW_BUFFER_NO_BADGE
      if (!useMultiStash) {
        const currentIds = new Set(effectiveMultiSeries.map((s) => s.id))
        for (const key of displayValues.keys()) {
          if (!currentIds.has(key)) displayValues.delete(key)
        }
      }
      const firstSeries = effectiveMultiSeries[0]!
      const transition = windowTransition
      if (hasData) frozenNow = Date.now() / 1e3 - timeDebt
      const now = useMultiStash ? frozenNow : Date.now() / 1e3 - timeDebt
      const smoothValues = new Map<string, number>()
      for (const s of effectiveMultiSeries) {
        let dv = displayValues.get(s.id)
        if (dv === undefined) dv = s.value
        if (!useMultiStash) {
          const adaptiveSpeed2 = computeAdaptiveSpeed(s.value, dv, displayMin, displayMax, cfg.lerpSpeed, noMotion)
          dv = lerp(dv, s.value, adaptiveSpeed2, pausedDt)
          const prevRange = displayMax - displayMin || 1
          if (Math.abs(dv - s.value) < prevRange * VALUE_SNAP_THRESHOLD) dv = s.value
          displayValues.set(s.id, dv)
        }
        smoothValues.set(s.id, dv)
      }
      const hiddenIds = cfg.hiddenSeriesIds
      const seriesAlphas = seriesAlpha
      for (const s of effectiveMultiSeries) {
        let alpha = seriesAlphas.get(s.id) ?? 1
        const target = hiddenIds?.has(s.id) ? 0 : 1
        alpha = noMotion ? target : lerp(alpha, target, SERIES_TOGGLE_SPEED, pausedDt)
        if (alpha < 0.01) alpha = 0
        if (alpha > 0.99) alpha = 1
        seriesAlphas.set(s.id, alpha)
      }
      const firstData = pausedMultiData?.get(firstSeries.id)?.data ?? firstSeries.data
      const windowResult = updateWindowTransition(
        cfg,
        transition,
        displayWindow,
        displayMin,
        displayMax,
        noMotion,
        now_ms,
        now,
        firstData,
        smoothValues.get(firstSeries.id) ?? firstSeries.value,
        buffer
      )
      if (transition.startMs > 0 && effectiveMultiSeries.length > 1) {
        const targetRightEdge = now + cfg.windowSecs * buffer
        const targetLeftEdge = targetRightEdge - cfg.windowSecs
        let unionMin = Infinity
        let unionMax = -Infinity
        for (const s of effectiveMultiSeries) {
          const sData = pausedMultiData?.get(s.id)?.data ?? s.data
          const sv = smoothValues.get(s.id) ?? s.value
          const targetVisible: LivelinePoint[] = []
          for (const p of sData) {
            if (p.time >= targetLeftEdge - 2 && p.time <= targetRightEdge) targetVisible.push(p)
          }
          if (targetVisible.length > 0) {
            const range = computeRange(targetVisible, sv, cfg.referenceLine?.value, cfg.exaggerate)
            if (range.min < unionMin) unionMin = range.min
            if (range.max > unionMax) unionMax = range.max
          }
        }
        if (isFinite(unionMin) && isFinite(unionMax)) {
          transition.rangeToMin = unionMin
          transition.rangeToMax = unionMax
        }
      }
      displayWindow = windowResult.windowSecs
      const windowSecs = windowResult.windowSecs
      const windowTransProgress = windowResult.windowTransProgress
      const isWindowTransitioning = transition.startMs > 0
      const rightEdge = now + windowSecs * buffer
      const leftEdge = rightEdge - windowSecs
      const filterRight = rightEdge - (rightEdge - now) * pauseProgress
      const seriesEntries: SeriesEntry[] = []
      let globalMin = Infinity
      let globalMax = -Infinity
      for (const s of effectiveMultiSeries) {
        const snap = pausedMultiData?.get(s.id)
        const seriesData = snap?.data ?? s.data
        const visible: LivelinePoint[] = []
        for (const p of seriesData) {
          if (p.time >= leftEdge - 2 && p.time <= filterRight) visible.push(p)
        }
        const sv = smoothValues.get(s.id) ?? s.value
        const alpha = seriesAlphas.get(s.id) ?? 1
        if (visible.length >= 2) {
          if (alpha > 0.01) {
            const range = computeRange(visible, sv, cfg.referenceLine?.value, cfg.exaggerate)
            if (range.min < globalMin) globalMin = range.min
            if (range.max > globalMax) globalMax = range.max
          }
          seriesEntries.push({ visible, smoothValue: sv, palette: s.palette, label: s.label, alpha })
        }
      }
      if (seriesEntries.length === 0) {
        drawNoData(w, h, pad, now_ms, loadingAlpha, cfg.palette.gridLabel)
        raf = requestAnimationFrame(draw)
        return
      }
      const computedRange = { min: isFinite(globalMin) ? globalMin : 0, max: isFinite(globalMax) ? globalMax : 1 }
      const adaptiveSpeed = cfg.lerpSpeed + ADAPTIVE_SPEED_BOOST * 0.5
      const rangeResult = updateRange(
        computedRange,
        rangeInited,
        targetMin,
        targetMax,
        displayMin,
        displayMax,
        isWindowTransitioning,
        windowTransProgress,
        transition,
        adaptiveSpeed,
        chartH,
        pausedDt
      )
      rangeInited = rangeResult.rangeInited
      targetMin = rangeResult.targetMin
      targetMax = rangeResult.targetMax
      displayMin = rangeResult.displayMin
      displayMax = rangeResult.displayMax
      const { minVal, maxVal, valRange } = rangeResult
      const layout: Layout = {
        w,
        h,
        pad,
        chartW,
        chartH,
        leftEdge,
        rightEdge,
        minVal,
        maxVal,
        valRange,
        toX: (t) => pad.left + (t - leftEdge) / (rightEdge - leftEdge) * chartW,
        toY: (v) => pad.top + (1 - (v - minVal) / valRange) * chartH
      }
      const hoverPx = hoverX
      let drawHoverX: number | null = null
      let drawHoverTime: number | null = null
      let isActiveHover = false
      let hoverEntries: ReadonlyArray<HoverEntry> = []
      if (hoverPx !== null && hoverPx >= pad.left && hoverPx <= w - pad.right) {
        const maxHoverX = layout.toX(now)
        const clampedX = Math.min(hoverPx, maxHoverX)
        const t = leftEdge + (clampedX - pad.left) / chartW * (rightEdge - leftEdge)
        drawHoverX = clampedX
        drawHoverTime = t
        isActiveHover = true
        const found: HoverEntry[] = []
        for (const entry of seriesEntries) {
          if ((entry.alpha ?? 1) < 0.5) continue
          const v = interpolateAtTime(entry.visible, t)
          if (v !== null) {
            found.push({ color: entry.palette.line, label: entry.label ?? "", value: v })
          }
        }
        hoverEntries = found
        lastHover = { x: clampedX, value: found[0]?.value ?? 0, time: t }
        lastHoverEntries = found
        cfg.onHover?.({ time: t, value: found[0]?.value ?? 0, x: clampedX, y: layout.toY(found[0]?.value ?? 0) })
      }
      const scrubTarget = isActiveHover ? 1 : 0
      if (noMotion) {
        scrubAmount = scrubTarget
      } else {
        scrubAmount += (scrubTarget - scrubAmount) * SCRUB_LERP_SPEED
        if (scrubAmount < 0.01) scrubAmount = 0
        if (scrubAmount > 0.99) scrubAmount = 1
      }
      if (!isActiveHover && scrubAmount > 0 && lastHover) {
        drawHoverX = lastHover.x
        drawHoverTime = lastHover.time
        hoverEntries = lastHoverEntries
      }
      drawMultiFrame(ctx, layout, {
        series: seriesEntries,
        now,
        showGrid: cfg.showGrid,
        showPulse: cfg.showPulse,
        referenceLine: cfg.referenceLine,
        hoverX: drawHoverX,
        hoverTime: drawHoverTime,
        hoverEntries,
        scrubAmount,
        windowSecs,
        formatValue: cfg.formatValue,
        formatTime: cfg.formatTime,
        gridState,
        timeAxisState,
        dt,
        targetWindowSecs: cfg.windowSecs,
        tooltipY: cfg.tooltipY,
        tooltipOutline: cfg.tooltipOutline,
        chartReveal,
        pauseProgress,
        now_ms,
        primaryPalette: cfg.palette
      })
      const bgAlpha = 1 - chartReveal
      if (bgAlpha > 0.01 && revealTarget === 0 && !cfg.loading) {
        const bgEmptyAlpha = (1 - loadingAlpha) * bgAlpha
        if (bgEmptyAlpha > 0.01) {
          drawEmpty(ctx, w, h, pad, cfg.palette, bgEmptyAlpha, now_ms, true, cfg.emptyText)
        }
      }
      hideBadge()
    } else {
      const effectivePoints = useStash ? lastData : points
      const adaptiveSpeed = computeAdaptiveSpeed(cfg.value, displayValue, displayMin, displayMax, cfg.lerpSpeed, noMotion)
      if (!useStash) {
        displayValue = lerp(displayValue, cfg.value, adaptiveSpeed, pausedDt)
        if (pauseProgress < 0.5) {
          const prevRange = displayMax - displayMin || 1
          if (Math.abs(displayValue - cfg.value) < prevRange * VALUE_SNAP_THRESHOLD) {
            displayValue = cfg.value
          }
        }
      }
      const smoothValue = displayValue
      const chartW = w - pad.left - pad.right
      const baseBuffer = cfg.showBadge ? WINDOW_BUFFER : WINDOW_BUFFER_NO_BADGE
      const needsArrowRoom = cfg.showMomentum && cfg.showBadge
      const buffer = needsArrowRoom ? Math.max(baseBuffer, 37 / Math.max(chartW, 1)) : baseBuffer
      const transition = windowTransition
      if (hasData) frozenNow = Date.now() / 1e3 - timeDebt
      const now = useStash ? frozenNow : Date.now() / 1e3 - timeDebt
      const windowResult = updateWindowTransition(
        cfg,
        transition,
        displayWindow,
        displayMin,
        displayMax,
        noMotion,
        now_ms,
        now,
        effectivePoints,
        smoothValue,
        buffer
      )
      displayWindow = windowResult.windowSecs
      const windowSecs = windowResult.windowSecs
      const windowTransProgress = windowResult.windowTransProgress
      const rightEdge = now + windowSecs * buffer
      const leftEdge = rightEdge - windowSecs
      const filterRight = rightEdge - (rightEdge - now) * pauseProgress
      const visible: LivelinePoint[] = []
      for (const p of effectivePoints) {
        if (p.time >= leftEdge - 2 && p.time <= filterRight) {
          visible.push(p)
        }
      }
      if (visible.length < 2) {
        hideBadge()
        raf = requestAnimationFrame(draw)
        return
      }
      const computedRange = computeRange(visible, smoothValue, cfg.referenceLine?.value, cfg.exaggerate)
      const isWindowTransitioning = transition.startMs > 0
      const rangeResult = updateRange(
        computedRange,
        rangeInited,
        targetMin,
        targetMax,
        displayMin,
        displayMax,
        isWindowTransitioning,
        windowTransProgress,
        transition,
        adaptiveSpeed,
        chartH,
        pausedDt
      )
      rangeInited = rangeResult.rangeInited
      targetMin = rangeResult.targetMin
      targetMax = rangeResult.targetMax
      displayMin = rangeResult.displayMin
      displayMax = rangeResult.displayMax
      const { minVal, maxVal, valRange } = rangeResult
      const layout: Layout = {
        w,
        h,
        pad,
        chartW,
        chartH,
        leftEdge,
        rightEdge,
        minVal,
        maxVal,
        valRange,
        toX: (t) => pad.left + (t - leftEdge) / (rightEdge - leftEdge) * chartW,
        toY: (v) => pad.top + (1 - (v - minVal) / valRange) * chartH
      }
      const momentum = cfg.momentumOverride ?? detectMomentum(visible)
      const hoverResult = updateHoverState(
        hoverX,
        pad,
        w,
        layout,
        now,
        visible,
        scrubAmount,
        lastHover,
        cfg,
        noMotion,
        leftEdge,
        rightEdge,
        chartW,
        dt
      )
      scrubAmount = hoverResult.scrubAmount
      lastHover = hoverResult.lastHover
      const { hoverX: drawHoverX, hoverValue: drawHoverValue, hoverTime: drawHoverTime } = hoverResult
      drawFrame(ctx, layout, cfg.palette, {
        visible,
        smoothValue,
        now,
        momentum,
        arrowState,
        showGrid: cfg.showGrid,
        showMomentum: cfg.showMomentum,
        showPulse: cfg.showPulse,
        showFill: cfg.showFill,
        referenceLine: cfg.referenceLine,
        hoverX: drawHoverX,
        hoverValue: drawHoverValue,
        hoverTime: drawHoverTime,
        scrubAmount,
        windowSecs,
        formatValue: cfg.formatValue,
        formatTime: cfg.formatTime,
        gridState,
        timeAxisState,
        dt,
        targetWindowSecs: cfg.windowSecs,
        tooltipY: cfg.tooltipY,
        tooltipOutline: cfg.tooltipOutline,
        chartReveal,
        pauseProgress,
        now_ms
      })
      const bgAlpha = 1 - chartReveal
      if (bgAlpha > 0.01 && revealTarget === 0 && !cfg.loading) {
        const bgEmptyAlpha = (1 - loadingAlpha) * bgAlpha
        if (bgEmptyAlpha > 0.01) {
          drawEmpty(ctx, w, h, pad, cfg.palette, bgEmptyAlpha, now_ms, true, cfg.emptyText)
        }
      }
      if (badge) {
        badgeY = updateBadgeDOM(
          badge,
          cfg,
          smoothValue,
          layout,
          momentum,
          badgeY,
          badgeColor,
          isWindowTransitioning,
          noMotion,
          ctx,
          pausedDt,
          chartReveal
        )
        if (pauseProgress > 0.01 && badge.container.style.display !== "none") {
          const base = badge.container.style.opacity ? parseFloat(badge.container.style.opacity) : 1
          badge.container.style.opacity = String(base * (1 - pauseProgress))
        }
      }
      const valEl = valueElement()
      if (valEl) {
        const displayVal = cfg.valueMomentumColor ? Math.abs(smoothValue) : smoothValue
        valEl.textContent = cfg.formatValue(displayVal)
        if (cfg.valueMomentumColor) {
          const mc = momentum === "up" ? "#22c55e" : momentum === "down" ? "#ef4444" : ""
          if (mc) valEl.style.color = mc
          else valEl.style.removeProperty("color")
        }
      }
    }
    raf = requestAnimationFrame(draw)
  }

  const onVisibility = () => {
    if (!document.hidden && !raf) {
      raf = requestAnimationFrame(draw)
    }
  }
  document.addEventListener("visibilitychange", onVisibility)
  raf = requestAnimationFrame(draw)

  return {
    update: (next) => {
      cfg = next
    },
    destroy: () => {
      cancelAnimationFrame(raf)
      raf = 0
      document.removeEventListener("visibilitychange", onVisibility)
      mql.removeEventListener("change", onMotionChange)
      container.removeEventListener("mousemove", onMove)
      container.removeEventListener("mouseleave", onLeave)
      container.removeEventListener("touchstart", onTouchStart)
      container.removeEventListener("touchmove", onTouchMove)
      container.removeEventListener("touchend", onTouchEnd)
      container.removeEventListener("touchcancel", onTouchEnd)
      ro.disconnect()
      if (badge && badge.container.parentNode === container) container.removeChild(badge.container)
      badge = null
    }
  }
}

// ---------------------------------------------------------------------------
// Mounts and the component
// ---------------------------------------------------------------------------

/** Runs the engine on the chart's box (its first child is the canvas). */
const EngineMount = behavior(
  "LivelineEngine",
  { config: Schema.Any },
  ({ node, args }) => {
    const canvas = node.querySelector("canvas")
    if (!canvas) return
    const engine = createEngine(node, canvas, args.config as EngineConfig)
    return Object.assign(() => engine.destroy(), {
      update: (next: { readonly config: unknown }) => engine.update(next.config as EngineConfig)
    })
  },
  { restart: "update" }
)

const LivelineMessage = UiSchema.TaggedEnum({
  Toggled: { id: Schema.String },
  SeriesSeen: { series: Schema.Any }
})

const LivelineEvents = UiSchema.TaggedEnum({
  SeriesToggle: { id: Schema.String, visible: Schema.Boolean }
})

interface SeenSeries {
  readonly id: string
  readonly color: string | undefined
  readonly label: string | undefined
}

/**
 * The library keeps the last non-empty `series` it was given, so the toggle row
 * stays (faded out) while the chart reloads with none. This mount reports each
 * non-empty series list to the model.
 */
const SeriesMemory = behavior(
  "LivelineSeriesMemory",
  { key: Schema.String, series: Schema.Any },
  ({ args, send }) => {
    const series = args.series as ReadonlyArray<SeenSeries>
    if (series.length > 0) send(LivelineMessage.SeriesSeen({ series }) as never)
  }
)

const defaultFormatValue = (v: number) => v.toFixed(2)
const defaultFormatTime = (t: number) => {
  const d = new Date(t * 1e3)
  const h = d.getHours().toString().padStart(2, "0")
  const m = d.getMinutes().toString().padStart(2, "0")
  const s = d.getSeconds().toString().padStart(2, "0")
  return `${h}:${m}:${s}`
}

export const LivelineComponent = Html.component({
  name: "Liveline",
  props: Schema.Struct({
    data: Schema.Any,
    value: Schema.Number,
    series: Schema.Any,
    theme: Schema.String,
    color: Schema.String,
    window: Schema.Number,
    grid: Schema.Boolean,
    badge: Schema.Boolean,
    momentum: Schema.Any,
    fill: Schema.Boolean,
    scrub: Schema.Boolean,
    loading: Schema.Boolean,
    paused: Schema.Boolean,
    emptyText: Schema.Any,
    exaggerate: Schema.Boolean,
    badgeTail: Schema.Boolean,
    badgeVariant: Schema.String,
    showValue: Schema.Boolean,
    valueMomentumColor: Schema.Boolean,
    tooltipY: Schema.Number,
    tooltipOutline: Schema.Boolean,
    referenceLine: Schema.Any,
    formatValue: Schema.Any,
    formatTime: Schema.Any,
    lerpSpeed: Schema.Number,
    padding: Schema.Any,
    onHover: Schema.Any,
    cursor: Schema.String,
    pulse: Schema.Boolean,
    seriesToggleCompact: Schema.Boolean,
    lineWidth: Schema.Any,
    className: Schema.Any,
    style: Schema.Any
  }),
  model: Schema.Struct({ hidden: Schema.Array(Schema.String), seen: Schema.Any }),
  message: LivelineMessage,
  events: LivelineEvents
}).make({
  init: () => ({ hidden: [], seen: [] }),
  update: {
    Toggled: ($, { id }) => {
      const hidden = $.model.hidden
      if (hidden.includes(id)) {
        return $.evolve({ hidden: hidden.filter((x) => x !== id) }).emit(LivelineEvents.SeriesToggle({ id, visible: true }))
      }
      const totalSeries = (($.props.series as ReadonlyArray<unknown> | undefined) ?? []).length
      const visibleCount = totalSeries - hidden.length
      if (visibleCount <= 1) return $.model
      return $.evolve({ hidden: [...hidden, id] }).emit(LivelineEvents.SeriesToggle({ id, visible: false }))
    },
    SeriesSeen: ($, { series }) => $.evolve({ seen: series })
  },
  view: (h, model) => {
    const p = h.props
    const theme = p.theme as LivelineThemeMode
    const color = p.color
    const seriesProp = (p.series ?? undefined) as ReadonlyArray<LivelineSeries> | undefined
    const isDark = theme === "dark"
    const isMultiSeries = seriesProp != null && seriesProp.length > 0
    const lastSeries = (isMultiSeries ? seriesProp : model.seen) as ReadonlyArray<SeenSeries>
    const showSeriesToggle = lastSeries.length > 1

    const palette = resolveTheme(color, theme)
    if (p.lineWidth != null) palette.lineWidth = p.lineWidth as number
    const seriesPalettes = isMultiSeries ? resolveSeriesPalettes(seriesProp, theme) : null
    const multiSeries: ReadonlyArray<EngineSeries> | undefined = isMultiSeries && seriesPalettes
      ? seriesProp.map((s, i) => ({
        id: s.id,
        data: s.data,
        value: s.value,
        palette: seriesPalettes.get(s.id) ?? resolveTheme(s.color || SERIES_COLORS[i % SERIES_COLORS.length]!, theme),
        label: s.label
      }))
      : undefined

    const momentumProp = p.momentum as boolean | LivelineMomentum
    const showMomentum = momentumProp !== false
    const momentumOverride = typeof momentumProp === "string" ? momentumProp : undefined
    const paddingOverride = (p.padding ?? undefined) as LivelinePadding | undefined
    const defaultRight = p.badge ? 80 : p.grid ? 54 : 12
    const pad: Pad = {
      top: paddingOverride?.top ?? 12,
      right: paddingOverride?.right ?? defaultRight,
      bottom: paddingOverride?.bottom ?? 28,
      left: paddingOverride?.left ?? 12
    }

    const config: EngineConfig = {
      data: p.data as ReadonlyArray<LivelinePoint>,
      value: p.value,
      palette,
      windowSecs: p.window,
      lerpSpeed: p.lerpSpeed,
      showGrid: p.grid,
      showBadge: isMultiSeries ? false : p.badge,
      showMomentum: isMultiSeries ? false : showMomentum,
      momentumOverride,
      showFill: isMultiSeries ? false : p.fill,
      referenceLine: (p.referenceLine ?? undefined) as LivelineReferenceLine | undefined,
      formatValue: p.formatValue as (v: number) => string,
      formatTime: p.formatTime as (t: number) => string,
      padding: pad,
      onHover: (p.onHover ?? undefined) as EngineConfig["onHover"],
      showPulse: p.pulse,
      scrub: p.scrub,
      exaggerate: p.exaggerate,
      badgeTail: p.badgeTail,
      badgeVariant: p.badgeVariant as LivelineBadgeVariant,
      tooltipY: p.tooltipY,
      tooltipOutline: p.tooltipOutline,
      valueMomentumColor: p.valueMomentumColor,
      showValue: p.showValue,
      loading: p.loading,
      paused: p.paused,
      emptyText: (p.emptyText ?? undefined) as string | undefined,
      multiSeries,
      isMultiSeries,
      hiddenSeriesIds: new Set(model.hidden)
    }

    const cursorStyle = p.scrub ? p.cursor : "default"
    const activeColor = isDark ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.55)"
    const inactiveColor = isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.22)"
    const compact = p.seriesToggleCompact
    const seriesKey = JSON.stringify(
      ((seriesProp ?? []) as ReadonlyArray<LivelineSeries>).map((s) => [s.id, s.color ?? null, s.label ?? null])
    )

    const toggleButton = (s: SeenSeries, si: number) => {
      const isHidden = model.hidden.includes(s.id)
      const seriesColor = s.color || SERIES_COLORS[si % SERIES_COLORS.length]!
      const text = s.label ?? s.id
      return h.button
        .key(s.id)
        .on("click", LivelineMessage.Toggled({ id: s.id }))
        .style({
          position: "relative",
          zIndex: "1",
          fontSize: "11px",
          padding: compact ? "5px 7px" : "3px 8px",
          borderRadius: "4px",
          border: "none",
          cursor: "pointer",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontWeight: "500",
          background: isHidden ? "transparent" : isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.035)",
          color: isHidden ? inactiveColor : activeColor,
          opacity: isHidden ? "0.4" : "1",
          transition: "opacity 0.2s, background 0.15s, color 0.2s",
          lineHeight: "16px",
          display: "flex",
          alignItems: "center",
          gap: compact ? "0" : "4px"
        })
        .children(
          h.span.style({
            width: compact ? "8px" : "6px",
            height: compact ? "8px" : "6px",
            borderRadius: "50%",
            background: seriesColor,
            flexShrink: "0",
            opacity: isHidden ? "0.4" : "1",
            transition: "opacity 0.2s"
          }),
          !compact && text !== "" ? text : null
        )
    }

    const containerStyle: Record<string, string> = {
      width: "100%",
      height: "100%",
      position: "relative",
      ...((p.style ?? {}) as Record<string, string>)
    }
    const chart = h.div
      .style(containerStyle as any)
      .onMount(EngineMount({ config }))
      .children(h.canvas.style({ display: "block", cursor: cursorStyle }))
    const box = typeof p.className === "string" && p.className !== "" ? chart.attr("class", p.className) : chart

    return h.div.style({ display: "contents" }).onMount(SeriesMemory({ key: seriesKey, series: seriesProp ?? [] })).children(
      p.showValue
        ? h.span
          .style({
            display: "block",
            fontSize: "20px",
            fontWeight: "500",
            fontFamily: "\"SF Mono\", Menlo, monospace",
            color: isDark ? "rgba(255,255,255,0.85)" : "#111",
            transition: "color 0.3s",
            letterSpacing: "-0.01em",
            marginBottom: "8px",
            paddingTop: "4px",
            paddingLeft: `${pad.left}px`
          })
        : null,
      showSeriesToggle
        ? h.div
          .style({ display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px", marginLeft: `${pad.left}px` })
          .children(
            h.div
              .style({
                display: "inline-flex",
                gap: "2px",
                background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                borderRadius: "6px",
                padding: "2px",
                opacity: isMultiSeries ? "1" : "0",
                transition: "opacity 0.4s",
                pointerEvents: isMultiSeries ? "auto" : "none"
              })
              .children(lastSeries.map((s, si) => toggleButton(s, si)))
          )
        : null,
      box
    )
  }
})

export interface LivelineOptions<M = never> {
  /** Tells two charts in one view apart. */
  readonly key?: string | undefined
  readonly data?: ReadonlyArray<LivelinePoint> | undefined
  readonly value?: number | undefined
  readonly series?: ReadonlyArray<LivelineSeries> | undefined
  readonly theme?: LivelineThemeMode | undefined
  readonly color?: string | undefined
  readonly window?: number | undefined
  readonly grid?: boolean | undefined
  readonly badge?: boolean | undefined
  readonly momentum?: boolean | LivelineMomentum | undefined
  readonly fill?: boolean | undefined
  readonly scrub?: boolean | undefined
  readonly loading?: boolean | undefined
  readonly paused?: boolean | undefined
  readonly emptyText?: string | undefined
  readonly exaggerate?: boolean | undefined
  readonly badgeTail?: boolean | undefined
  readonly badgeVariant?: LivelineBadgeVariant | undefined
  readonly showValue?: boolean | undefined
  readonly valueMomentumColor?: boolean | undefined
  readonly tooltipY?: number | undefined
  readonly tooltipOutline?: boolean | undefined
  readonly referenceLine?: LivelineReferenceLine | undefined
  readonly formatValue?: ((v: number) => string) | undefined
  readonly formatTime?: ((t: number) => string) | undefined
  readonly lerpSpeed?: number | undefined
  readonly padding?: LivelinePadding | undefined
  readonly onHover?: ((point: LivelineHoverPoint | null) => void) | undefined
  readonly cursor?: string | undefined
  readonly pulse?: boolean | undefined
  readonly seriesToggleCompact?: boolean | undefined
  readonly lineWidth?: number | undefined
  readonly className?: string | undefined
  readonly style?: Readonly<Record<string, string>> | undefined
  /** A series was hidden or shown from the toggle row. */
  readonly onSeriesToggle?: ((id: string, visible: boolean) => M | undefined) | undefined
}

/** The chart. Fills its parent's width and height, as the library's does. */
export const Liveline = <M = never>(h: Html.H<M>, options: LivelineOptions<M> = {}) =>
  LivelineComponent(h as any, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      data: options.data ?? [],
      value: options.value ?? 0,
      series: options.series,
      theme: options.theme ?? "dark",
      color: options.color ?? "#3b82f6",
      window: options.window ?? 30,
      grid: options.grid ?? true,
      badge: options.badge ?? true,
      momentum: options.momentum ?? true,
      fill: options.fill ?? true,
      scrub: options.scrub ?? true,
      loading: options.loading ?? false,
      paused: options.paused ?? false,
      emptyText: options.emptyText,
      exaggerate: options.exaggerate ?? false,
      badgeTail: options.badgeTail ?? true,
      badgeVariant: options.badgeVariant ?? "default",
      showValue: options.showValue ?? false,
      valueMomentumColor: options.valueMomentumColor ?? false,
      tooltipY: options.tooltipY ?? 14,
      tooltipOutline: options.tooltipOutline ?? true,
      referenceLine: options.referenceLine,
      formatValue: options.formatValue ?? defaultFormatValue,
      formatTime: options.formatTime ?? defaultFormatTime,
      lerpSpeed: options.lerpSpeed ?? 0.08,
      padding: options.padding,
      onHover: options.onHover,
      cursor: options.cursor ?? "crosshair",
      pulse: options.pulse ?? true,
      seriesToggleCompact: options.seriesToggleCompact ?? false,
      lineWidth: options.lineWidth,
      className: options.className,
      style: options.style
    },
    onEmit: {
      SeriesToggle: ({ id, visible }: { id: string; visible: boolean }) => options.onSeriesToggle?.(id, visible)
    }
  } as any)

/**
 * Bar 3D depth + glass surfaces: drop-in layers for `BarChart`.
 *
 * ```ts
 * BarDepthProvider({ segmentsAccessor }, () =>
 *   BarChart(h, { key: "depth", data, xDataKey: "month", children: [
 *     Grid({ horizontal: true }),
 *     BarDepthBack({ dataKey: "value", color }),   // before Bar
 *     Bar({ dataKey: "value", fill: color }),
 *     BarDepthFront({ dataKey: "value" }),         // after Bar
 *     BarPulse({ dataKey: "value", activeIndex: 3 })
 *   ] }))
 * ```
 *
 * React's `BarDepthProvider` is a context; here it is module state set while
 * its `build` function runs, and each layer factory reads it when it is called
 * (inside `build`), so the config travels in the descriptor.
 */
import { barDepthAndRise, barDepthMaxDepth } from "./bar-depth-geometry"
import { barMotion, barMotionAttrs, stableFrom } from "./bar-motion"
import type { AnyH, ChartChild, ChartCtx } from "./chart-context"
import { transitionWithDelay } from "./motion-utils"
import type { Transition } from "@/lib/motion"

/** Below this depth the back surfaces don't render. */
const BAR_DEPTH_MIN_PX = 0.5
/** Mirrors `Bar`'s default `fadedOpacity`. */
const BAR_FADED_OPACITY = 0.3
const DEFAULT_BAR_COLOR = "var(--chart-line-primary, var(--chart-1))"
const DEFAULT_GROUND_SHADOW = 0.26
const GLASS_TIP_OPACITY = 0.2

const PULSE_WAVE_HEIGHT_RATIO = 0.55
const PULSE_WAVE_HEIGHT_MIN_PX = 36
const PULSE_WAVE_DURATION_S = 2.4
const PULSE_WAVE_PEAK_OPACITY = 0.85

const HOVER_STYLE = { transition: "opacity 0.15s ease-out" } as const
const SETTLE_TRANSITION: Transition = { duration: 0.3, ease: "easeOut" }
const HOVER_KEY_TRANSITION = { duration: 0.15, ease: "easeOut" }

export interface BarDepthEntry {
  label: string
  /** Index in the original `data` array: used for the stagger. */
  dataIndex: number
  datum: Record<string, unknown>
  isActive: boolean
  isNegative: boolean
  baselineY: number
  bandX: number
  bandWidth: number
  topY: number
  bottomY: number
  barHeight: number
  naturalHeight: number
  topYTrim: number
  depth: number
  perspectiveRise: number
  isRightOfCenter: boolean
}

/** One segment of a stacked bar, bottom to top. */
export interface BarDepthSegment {
  value: number
  color: string
}

type ColorAccessor = (datum: Record<string, unknown>, index: number) => string

export interface BarDepthConfig {
  segmentsAccessor?: ((datum: Record<string, unknown>) => BarDepthSegment[] | null | undefined) | undefined
  /** Opacity (0-1) of the baseline contact shadow. 0 removes it. */
  groundShadow?: number | undefined
  /** Minimum bar height in px: floors short/zero bars. Match `Bar({ minBarHeight })`. */
  minBarHeight?: number | undefined
}

let currentConfig: BarDepthConfig = {}

/** Runs `build` with `config` as the depth config of every layer it creates. */
export function BarDepthProvider<T>(config: BarDepthConfig, build: () => T): T {
  const previous = currentConfig
  currentConfig = config
  try {
    return build()
  } finally {
    currentConfig = previous
  }
}

const resolveColor = (datum: Record<string, unknown>, index: number, color: string, accessor?: ColorAccessor): string =>
  accessor?.(datum, index) ?? color

/** Side-face parallelogram between two screen-Y edges, on the depth side of the bar. */
function sideFacePath(e: BarDepthEntry, topEdge: number, bottomEdge: number): string {
  const rise = e.perspectiveRise
  if (e.isRightOfCenter) {
    const x = e.bandX
    return `M ${x} ${topEdge} L ${x - e.depth} ${topEdge - rise} L ${x - e.depth} ${bottomEdge - rise} L ${x} ${bottomEdge} Z`
  }
  const x = e.bandX + e.bandWidth
  return `M ${x} ${topEdge} L ${x + e.depth} ${topEdge - rise} L ${x + e.depth} ${bottomEdge - rise} L ${x} ${bottomEdge} Z`
}

/** Lid (top face) parallelogram above the bar's top edge. */
function lidFacePath(e: BarDepthEntry): string {
  const rise = e.perspectiveRise
  const left = e.bandX
  const right = e.bandX + e.bandWidth
  if (e.isRightOfCenter) {
    return `M ${left} ${e.topY} L ${right} ${e.topY} L ${right - e.depth} ${e.topY - rise} L ${left - e.depth} ${e.topY - rise} Z`
  }
  return `M ${left} ${e.topY} L ${right} ${e.topY} L ${right + e.depth} ${e.topY - rise} L ${left + e.depth} ${e.topY - rise} Z`
}

function buildSidePieces(
  e: BarDepthEntry,
  visibleSegments: BarDepthSegment[] | null,
  baseColor: string
): { path: string; color: string }[] {
  if (!(visibleSegments && visibleSegments.length > 0)) {
    return [{ path: sideFacePath(e, e.topY, e.bottomY), color: baseColor }]
  }
  const totalValue = visibleSegments.reduce((sum, s) => sum + s.value, 0)
  const pieces: { path: string; color: string }[] = []
  let cursorY = e.bottomY
  for (let i = 0; i < visibleSegments.length; i++) {
    const seg = visibleSegments[i]
    if (!seg) continue
    const isTopmost = i === visibleSegments.length - 1
    const segScaledHeight = (seg.value / totalValue) * e.naturalHeight
    const segHeight = isTopmost ? Math.max(0, segScaledHeight - e.topYTrim) : segScaledHeight
    const segBottomY = cursorY
    const segTopY = cursorY - segHeight
    cursorY = segTopY
    pieces.push({ path: sideFacePath(e, segTopY, segBottomY), color: seg.color })
  }
  return pieces
}

interface GlassStop {
  offset: string
  color: string
  opacity: string
}

/** Glass stops for a POSITIVE bar (0% = tip, 100% = baseline). */
const buildPosBarStops = (groundShadow: number): GlassStop[] => [
  { offset: "0%", color: "white", opacity: String(GLASS_TIP_OPACITY) },
  { offset: "3%", color: "white", opacity: "0.09" },
  { offset: "8%", color: "white", opacity: "0.02" },
  { offset: "55%", color: "white", opacity: "0" },
  { offset: "100%", color: "black", opacity: String(groundShadow) }
]

/** Mirror for NEGATIVE bars. */
const buildNegBarStops = (groundShadow: number): GlassStop[] => [
  { offset: "0%", color: "black", opacity: String(groundShadow) },
  { offset: "45%", color: "white", opacity: "0" },
  { offset: "92%", color: "white", opacity: "0.02" },
  { offset: "97%", color: "white", opacity: "0.09" },
  { offset: "100%", color: "white", opacity: String(GLASS_TIP_OPACITY) }
]

const readBarValue = (d: Record<string, unknown>, key: string): number => {
  const v = key ? d[key] : undefined
  return typeof v === "number" ? v : 0
}

/**
 * Per-bar 3D depth geometry (`useBarDepthEntries`). Exported for custom layers
 * that align with the same geometry.
 */
export function barDepthEntries(
  ctx: ChartCtx,
  dataKey: string,
  activeIndex: number | undefined,
  config: BarDepthConfig = {}
): BarDepthEntry[] {
  const bar = ctx.bar
  if (!bar || !bar.bandWidth) return []
  const { barScale, bandWidth, barXAccessor } = bar
  const { data, yScale, innerHeight, innerWidth } = ctx
  const { segmentsAccessor, minBarHeight = 0 } = config
  const centerX = innerWidth / 2
  const zeroY = yScale(0) ?? innerHeight
  const step = (barScale as unknown as { step?: () => number }).step?.() ?? bandWidth
  const maxDepth = barDepthMaxDepth(step, bandWidth)

  return data.flatMap((d, dataIndex): BarDepthEntry[] => {
    const visibleSegs = segmentsAccessor?.(d)?.filter((s) => s.value > 0) ?? null
    const value =
      visibleSegs && visibleSegs.length > 0
        ? visibleSegs.reduce((sum, s) => sum + s.value, 0)
        : readBarValue(d, dataKey)
    const isActive = activeIndex != null && dataIndex === activeIndex
    const isNegative = value < 0
    const label = barXAccessor(d)
    const bandX = barScale(label) ?? 0
    const cx = bandX + bandWidth / 2

    const valuePos = yScale(value) ?? innerHeight
    const rawHeight = Math.abs(zeroY - valuePos)
    const naturalHeight = isNegative ? rawHeight : Math.max(rawHeight, minBarHeight)
    if (naturalHeight <= 0) return []
    const isFloored = !isNegative && rawHeight < naturalHeight

    const offsetFromCenter = centerX > 0 ? (cx - centerX) / centerX : 0
    const isRightOfCenter = offsetFromCenter > 0
    const absOffset = Math.min(1, Math.abs(offsetFromCenter))
    const { depth, perspectiveRise: rawRise } = barDepthAndRise(absOffset, naturalHeight, maxDepth)
    const perspectiveRise = isNegative ? 0 : rawRise

    let trimClampReference = naturalHeight
    if (visibleSegs && visibleSegs.length > 0) {
      const segTotal = visibleSegs.reduce((sum, s) => sum + s.value, 0)
      const topmost = visibleSegs.at(-1)
      if (segTotal > 0 && topmost) trimClampReference = (topmost.value / segTotal) * naturalHeight
    }
    const isValueBar = naturalHeight > 0 && !isNegative && !isFloored
    const topYTrim = isValueBar ? Math.min(perspectiveRise, Math.max(0, trimClampReference - 1)) : 0
    const topY = isNegative ? zeroY : zeroY - naturalHeight + topYTrim
    const bottomY = isNegative ? zeroY + naturalHeight : zeroY
    const barHeight = bottomY - topY

    return [
      {
        label,
        dataIndex,
        datum: d,
        isActive,
        isNegative,
        baselineY: zeroY,
        bandX,
        bandWidth,
        topY,
        bottomY,
        barHeight,
        naturalHeight,
        topYTrim,
        depth,
        perspectiveRise,
        isRightOfCenter
      }
    ]
  })
}

/** Mirror of `Bar`'s stagger so each depth surface enters in lockstep. */
const depthStagger = (ctx: ChartCtx): number => {
  const total = ctx.animationDuration || 1100
  return ctx.data.length > 1 ? (total * 0.4) / 1000 / ctx.data.length : 0
}

const safeId = (label: string): string => label.replace(/[^a-z0-9]/gi, "_")

const stops = (h: AnyH, list: GlassStop[]) =>
  list.map((stop) =>
    h
      .el("stop")
      .attrs({ offset: stop.offset, "stop-color": stop.color, "stop-opacity": stop.opacity })
      .key(`${stop.offset}-${stop.opacity}`)
  )

const gradient = (h: AnyH, id: string, attrs: Record<string, string>, children: unknown[]) =>
  h
    .el("linearGradient")
    .attrs({ id, ...attrs })
    .key(id)
    .children(children as never)

export interface BarDepthBackProps {
  /** Key in data for the bar value. Match the sibling `Bar({ dataKey })`. */
  dataKey: string
  /** Solid color for the side + top faces. Default: var(--chart-line-primary, var(--chart-1)). */
  color?: string | undefined
  /** Per-bar color override; takes precedence over `color` when provided. */
  colorAccessor?: ColorAccessor | undefined
}

function renderBarDepthBack(h: AnyH, ctx: ChartCtx, props: BarDepthBackProps, config: BarDepthConfig, index: number) {
  const { dataKey, color = DEFAULT_BAR_COLOR, colorAccessor } = props
  const entries = barDepthEntries(ctx, dataKey, undefined, config)
  const stagger = depthStagger(ctx)
  const groundShadow = config.groundShadow ?? DEFAULT_GROUND_SHADOW
  const hovered = ctx.tooltipData?.index ?? null
  const isLoaded = ctx.isLoaded
  const epoch = ctx.revealEpoch
  const prefix = `${ctx.id}-${index}`
  const sideShadeRtl = `bdb-side-rtl-${prefix}`
  const sideShadeLtr = `bdb-side-ltr-${prefix}`
  const topShade = `bdb-top-${prefix}`
  const sideGlass = `bdb-glass-${prefix}`
  const sideGlassNeg = `bdb-glass-neg-${prefix}`
  const black = (opacity: string, offset: string) =>
    h.el("stop").attrs({ offset, "stop-color": "black", "stop-opacity": opacity }).key(offset)

  const defs = h.defs.key("defs").children(
    gradient(h, sideShadeRtl, { x1: "1", x2: "0", y1: "0", y2: "1" }, [black("0.05", "0%"), black("0.55", "100%")]),
    gradient(h, sideShadeLtr, { x1: "0", x2: "1", y1: "0", y2: "1" }, [black("0.05", "0%"), black("0.55", "100%")]),
    gradient(h, topShade, { x1: "0", x2: "0", y1: "1", y2: "0" }, [black("0", "0%"), black("0.18", "100%")]),
    gradient(h, sideGlass, { x1: "0", x2: "0", y1: "0", y2: "1" }, stops(h, buildPosBarStops(groundShadow))),
    gradient(h, sideGlassNeg, { x1: "0", x2: "0", y1: "0", y2: "1" }, stops(h, buildNegBarStops(groundShadow)))
  )

  return h.g
    .class("bar-depth-back")
    .attr("pointer-events", "none")
    .children(
      defs,
      entries.map((e) => {
        if (e.depth < BAR_DEPTH_MIN_PX) return null
        const rawSegments = config.segmentsAccessor?.(e.datum)
        const visibleSegments = rawSegments?.filter((s) => s.value > 0) ?? null
        const baseColor = resolveColor(e.datum, e.dataIndex, color, colorAccessor)
        const sidePieces = buildSidePieces(e, visibleSegments, baseColor)
        const fullSidePath = sideFacePath(e, e.topY, e.bottomY)
        const topPath = lidFacePath(e)
        const topColor = visibleSegments?.at(-1)?.color ?? baseColor
        const delay = e.dataIndex * stagger
        const isFaded = hovered != null && hovered !== e.dataIndex
        const sideShadeId = e.isRightOfCenter ? sideShadeRtl : sideShadeLtr
        const sid = safeId(e.label)
        const clipId = `bdb-clip-${prefix}-${sid}`

        // Clip rect: grows from the baseline while the chart reveals, then
        // follows geometry changes with a quick settle.
        const clipTo = { y: e.topY - e.perspectiveRise, height: e.barHeight + e.perspectiveRise }
        const clipKey = `${clipId}-${epoch}-${isLoaded}`
        const clipFrom = isLoaded
          ? stableFrom(`${ctx.id}|${clipKey}`, clipTo)
          : stableFrom(`${ctx.id}|${clipKey}`, { y: e.baselineY, height: 0 })
        const clipRect = h.rect
          .attrs({
            width: String(e.bandWidth + 2 * e.depth + 2),
            x: String(e.bandX - e.depth - 1),
            ...barMotionAttrs(clipFrom)
          })
          .key(clipKey)
          .onMount(
            isLoaded
              ? barMotion({ from: clipFrom, to: clipTo, enterTransition: SETTLE_TRANSITION, delaySeconds: 0 })
              : barMotion({ from: clipFrom, to: clipTo, enterTransition: ctx.enterTransition, delaySeconds: delay })
          )

        // Lid: rises with the bar (positive) or fades in (negative).
        const lidKey = `lid-${sid}-${epoch}-${isLoaded}`
        const lidPaths = [
          h.path.attrs({ d: topPath, fill: topColor }).key("solid"),
          h.path.attrs({ d: topPath, fill: "white", "fill-opacity": String(GLASS_TIP_OPACITY) }).key("tip"),
          h.path.attrs({ d: topPath, fill: `url(#${topShade})` }).key("shade")
        ]
        let lid
        if (isLoaded) {
          lid = h.g.key(lidKey).children(lidPaths)
        } else if (e.isNegative) {
          const from = stableFrom(`${ctx.id}|${lidKey}`, { ty: 0, opacity: 0 })
          lid = h.g
            .attrs(barMotionAttrs(from))
            .key(lidKey)
            .onMount(
              barMotion({
                from,
                to: { ty: 0, opacity: 1 },
                enterTransition: ctx.enterTransition,
                delaySeconds: delay
              })
            )
            .children(lidPaths)
        } else {
          const from = stableFrom(`${ctx.id}|${lidKey}`, { ty: e.barHeight })
          lid = h.g
            .attrs(barMotionAttrs(from))
            .key(lidKey)
            .onMount(
              barMotion({ from, to: { ty: 0 }, enterTransition: ctx.enterTransition, delaySeconds: delay })
            )
            .children(lidPaths)
        }

        return h.g
          .attr("opacity", String(isFaded ? BAR_FADED_OPACITY : 1))
          .style(HOVER_STYLE)
          .key(e.label)
          .children(
            h.defs.key("clip-defs").children(h.el("clipPath").attr("id", clipId).children(clipRect)),
            h.g
              .attr("clip-path", `url(#${clipId})`)
              .key("side")
              .children(
                sidePieces.map((piece, i) => h.path.attrs({ d: piece.path, fill: piece.color }).key(`piece-${i}`)),
                h.path.attrs({ d: fullSidePath, fill: `url(#${sideShadeId})` }).key("shade"),
                h.path
                  .attrs({ d: fullSidePath, fill: `url(#${e.isNegative ? sideGlassNeg : sideGlass})` })
                  .key("glass")
              ),
            lid
          )
      })
    )
}

/**
 * The back surfaces (side + top faces) of the 3D bar effect. Place BEFORE the
 * `Bar` children. For stacked bars create it inside
 * `BarDepthProvider({ segmentsAccessor }, ...)`.
 */
export function BarDepthBack(props: BarDepthBackProps): ChartChild {
  const config = currentConfig
  return {
    kind: "BarDepthBack",
    layer: "pre",
    props,
    render: (h, ctx, index) => renderBarDepthBack(h, ctx, props, config, index)
  }
}

export interface BarDepthFrontProps {
  /** Key in data for the bar value. Match the sibling `Bar({ dataKey })`. */
  dataKey: string
}

function renderBarDepthFront(h: AnyH, ctx: ChartCtx, props: BarDepthFrontProps, config: BarDepthConfig, index: number) {
  const entries = barDepthEntries(ctx, props.dataKey, undefined, config)
  const stagger = depthStagger(ctx)
  const groundShadow = config.groundShadow ?? DEFAULT_GROUND_SHADOW
  const hovered = ctx.tooltipData?.index ?? null
  const isLoaded = ctx.isLoaded
  const epoch = ctx.revealEpoch
  const prefix = `${ctx.id}-${index}`
  const glassId = `bdf-glass-${prefix}`
  const glassIdNeg = `bdf-glass-neg-${prefix}`

  return h.g
    .class("bar-depth-front")
    .attr("pointer-events", "none")
    .children(
      h.defs
        .key("defs")
        .children(
          gradient(h, glassId, { x1: "0", x2: "0", y1: "0", y2: "1" }, stops(h, buildPosBarStops(groundShadow))),
          gradient(h, glassIdNeg, { x1: "0", x2: "0", y1: "0", y2: "1" }, stops(h, buildNegBarStops(groundShadow)))
        ),
      entries.map((e) => {
        const isFaded = hovered != null && hovered !== e.dataIndex
        const opacity = isFaded ? BAR_FADED_OPACITY : 1
        const to = { y: e.topY, height: e.barHeight, opacity }
        const key = `${e.label}-${epoch}-${isLoaded}`
        const from = isLoaded
          ? stableFrom(`${ctx.id}|front-${prefix}|${key}`, to)
          : stableFrom(`${ctx.id}|front-${prefix}|${key}`, { y: e.baselineY, height: 0, opacity: 1 })
        return h.rect
          .attrs({
            fill: `url(#${e.isNegative ? glassIdNeg : glassId})`,
            width: String(e.bandWidth),
            x: String(e.bandX),
            ...barMotionAttrs(from)
          })
          .key(key)
          .onMount(
            barMotion({
              from,
              to,
              enterTransition: isLoaded ? SETTLE_TRANSITION : ctx.enterTransition,
              delaySeconds: isLoaded ? 0 : e.dataIndex * stagger,
              keyTransitions: { opacity: HOVER_KEY_TRANSITION }
            })
          )
      })
    )
}

/**
 * The glass sheen over each bar's solid fill. Place AFTER the `Bar` children
 * (inside the same `BarDepthProvider`).
 */
export function BarDepthFront(props: BarDepthFrontProps): ChartChild {
  const config = currentConfig
  return {
    kind: "BarDepthFront",
    layer: "pre",
    props,
    render: (h, ctx, index) => renderBarDepthFront(h, ctx, props, config, index)
  }
}

/** The unioned outline of front face + visible side + lid (the pulse's clip). */
function buildBarSilhouettePath(e: BarDepthEntry): string {
  const { bandX, bandWidth, topY, bottomY, depth, perspectiveRise, isRightOfCenter } = e
  if (depth <= 0) {
    return [
      `M ${bandX} ${topY}`,
      `L ${bandX + bandWidth} ${topY}`,
      `L ${bandX + bandWidth} ${bottomY}`,
      `L ${bandX} ${bottomY}`,
      "Z"
    ].join(" ")
  }
  if (isRightOfCenter) {
    return [
      `M ${bandX - depth} ${topY - perspectiveRise}`,
      `L ${bandX + bandWidth - depth} ${topY - perspectiveRise}`,
      `L ${bandX + bandWidth} ${topY}`,
      `L ${bandX + bandWidth} ${bottomY}`,
      `L ${bandX} ${bottomY}`,
      `L ${bandX - depth} ${bottomY - perspectiveRise}`,
      "Z"
    ].join(" ")
  }
  return [
    `M ${bandX} ${topY}`,
    `L ${bandX + depth} ${topY - perspectiveRise}`,
    `L ${bandX + bandWidth + depth} ${topY - perspectiveRise}`,
    `L ${bandX + bandWidth + depth} ${bottomY - perspectiveRise}`,
    `L ${bandX + bandWidth} ${bottomY}`,
    `L ${bandX} ${bottomY}`,
    "Z"
  ].join(" ")
}

export interface BarPulseProps {
  /** Key in data for the bar value. Match the sibling `Bar({ dataKey })`. */
  dataKey: string
  /** Index (in the data array) of the bar to pulse. */
  activeIndex?: number | undefined
  /** Suppress the sweep while keeping the bar's 3D + glass treatment. */
  pulsePaused?: boolean | undefined
}

const PULSE_STOPS: ReadonlyArray<readonly [string, number]> = [
  ["0%", 0],
  ["10%", 0],
  ["22%", 0.18],
  ["34%", 0.5],
  ["44%", 0.85],
  ["50%", 1],
  ["56%", 0.85],
  ["66%", 0.5],
  ["78%", 0.18],
  ["90%", 0],
  ["100%", 0]
]

function renderBarPulse(h: AnyH, ctx: ChartCtx, props: BarPulseProps, config: BarDepthConfig, index: number) {
  if (props.pulsePaused || !ctx.isLoaded) return null
  const entries = barDepthEntries(ctx, props.dataKey, props.activeIndex, config).filter((e) => e.isActive)
  if (entries.length === 0) return null
  const hovered = ctx.tooltipData?.index ?? null
  const prefix = `${ctx.id}-${index}`

  return h.g
    .class("bar-pulse")
    .attr("pointer-events", "none")
    .children(
      entries.map((e) => {
        const sid = safeId(e.label)
        const clipId = `bar-pulse-clip-${prefix}-${sid}`
        const gradId = `bar-pulse-grad-${prefix}-${sid}`
        const waveHeight = Math.max(e.barHeight * PULSE_WAVE_HEIGHT_RATIO, PULSE_WAVE_HEIGHT_MIN_PX)
        const yAboveLid = e.topY - e.perspectiveRise - waveHeight
        const yBelowFloor = e.bottomY
        const yStart = e.isNegative ? yAboveLid : yBelowFloor
        const yEnd = e.isNegative ? yBelowFloor : yAboveLid
        const isFaded = hovered != null && hovered !== e.dataIndex
        const from = stableFrom(`${ctx.id}|pulse-${prefix}|${sid}`, { y: yStart })
        return h.g
          .attrs({ opacity: String(isFaded ? BAR_FADED_OPACITY : 1), "clip-path": `url(#${clipId})` })
          .style(HOVER_STYLE)
          .key(e.label)
          .children(
            h.defs.key("defs").children(
              h.el("clipPath").attr("id", clipId).children(h.path.attr("d", buildBarSilhouettePath(e))),
              gradient(
                h,
                gradId,
                { x1: "0", x2: "0", y1: "1", y2: "0" },
                PULSE_STOPS.map(([offset, k]) =>
                  h
                    .el("stop")
                    .attrs({
                      offset,
                      "stop-color": "white",
                      "stop-opacity": String(k === 0 ? 0 : PULSE_WAVE_PEAK_OPACITY * k)
                    })
                    .key(offset)
                )
              )
            ),
            h.rect
              .attrs({
                fill: `url(#${gradId})`,
                height: String(waveHeight),
                width: String(e.bandWidth + 2 * e.depth + 2),
                x: String(e.bandX - e.depth - 1),
                ...barMotionAttrs(from)
              })
              .key("wave")
              .onMount(
                barMotion({
                  from,
                  to: { y: yEnd },
                  enterTransition: {
                    duration: PULSE_WAVE_DURATION_S,
                    ease: "easeInOut",
                    repeat: 1e9,
                    repeatType: "loop"
                  },
                  delaySeconds: 0
                })
              )
          )
      })
    )
}

/**
 * A vertical wave that sweeps from the active bar's root toward its tip on a
 * loop, over its 3D silhouette. Place AFTER `BarDepthFront`.
 */
export function BarPulse(props: BarPulseProps): ChartChild {
  const config = currentConfig
  return {
    kind: "BarPulse",
    layer: "pre",
    props,
    render: (h, ctx, index) => renderBarPulse(h, ctx, props, config, index)
  }
}

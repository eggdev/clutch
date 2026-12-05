import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import type { Transition } from "@/lib/motion"
import { reactTaskCommand } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import { ElementSizeMount } from "./chart-parent-size"
import { intFmt } from "./chart-formatters"
import { flat } from "./chart-keys"
import { radarEnter } from "./radar-motion"
import { MotionTargets } from "./radial-motion"
import { animateMountProgress } from "./use-mount-progress"

// ─── Public types ───────────────────────────────────────────────────

export interface FunnelGradientStop {
  offset: string | number
  color: string
}

export interface FunnelStage {
  label: string
  value: number
  displayValue?: string | undefined
  /** Override the chart-level color for this segment */
  color?: string | undefined
  /**
   * Apply a linear gradient to this segment: an array of color stops, e.g.
   * `[{ offset: "0%", color: "#8B5CF6" }, { offset: "100%", color: "#3B82F6" }]`.
   * It takes priority over the segment and chart-level `color` for the innermost
   * ring; outer halo rings use the first stop color as their solid color.
   */
  gradient?: FunnelGradientStop[] | undefined
}

export interface FunnelGridOptions {
  /** Show alternating background bands behind each segment. Default true */
  bands?: boolean | undefined
  /** Color of the background bands. Default "var(--muted)" */
  bandColor?: string | undefined
  /** Show grid lines at each gap between segments. Default true */
  lines?: boolean | undefined
  /** Color of the grid lines. Default "var(--chart-grid, var(--border))" */
  lineColor?: string | undefined
  /** Opacity of the grid lines. Default 1 */
  lineOpacity?: number | undefined
  /** Width of the grid lines in pixels. Default 1 */
  lineWidth?: number | undefined
}

export interface FunnelChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  data: FunnelStage[]
  orientation?: "horizontal" | "vertical" | undefined
  color?: string | undefined
  layers?: number | undefined
  className?: string | undefined
  /** Extra inline styles of the chart's box, merged over its aspect ratio. */
  style?: Readonly<Record<string, string>> | undefined
  showPercentage?: boolean | undefined
  showValues?: boolean | undefined
  showLabels?: boolean | undefined
  /** Controlled hover state: index of the hovered segment */
  hoveredIndex?: number | null | undefined
  /** The owner's message when hover state changes (controlled or not) */
  onHoverChange?: ((index: number | null) => unknown) | undefined
  formatPercentage?: ((pct: number) => string) | undefined
  formatValue?: ((value: number) => string) | undefined
  /** Stagger delay between segments in seconds. Default 0.12 */
  staggerDelay?: number | undefined
  /** Transition for the segment enter animation */
  enterTransition?: Transition | undefined
  /** Gap between segments in pixels. Default 4 */
  gap?: number | undefined
  /**
   * Render a pattern definition (a builder). Receives a unique `id` per segment
   * and the resolved `color`; return the `<pattern>` (e.g. `PatternLines(h, { id, ... })`).
   * The innermost ring uses `fill="url(#id)"`; outer halo rings stay solid.
   */
  renderPattern?: ((h: AnyH, id: string, color: string) => unknown) | undefined
  /** Edge style for the funnel segments. Default "curved" */
  edges?: "curved" | "straight" | undefined
  /** "spread" (default): value/percentage/label spread apart; "grouped": stacked together. */
  labelLayout?: "spread" | "grouped" | undefined
  /** Stack direction of the label group. Only applies when `labelLayout="grouped"`. */
  labelOrientation?: "vertical" | "horizontal" | undefined
  /** Where the label group sits within the segment cell: "center" (default), "start", "end". */
  labelAlign?: "center" | "start" | "end" | undefined
  /** Grid configuration. `true` for default bands + lines, or an object for fine control. */
  grid?: boolean | FunnelGridOptions | undefined
}

// ─── Defaults ───────────────────────────────────────────────────────

const fmtPct = (p: number) => `${Math.round(p)}%`
const fmtVal = intFmt

// ─── SVG helpers ────────────────────────────────────────────────────

/**
 * Builds a single segment path for one stage in the funnel: a smooth
 * trapezoid-like shape from the height of the current norm to the next norm.
 */
function hSegmentPath(
  normStart: number,
  normEnd: number,
  segW: number,
  H: number,
  layerScale: number,
  straight = false
) {
  const my = H / 2
  const h0 = normStart * H * 0.44 * layerScale
  const h1 = normEnd * H * 0.44 * layerScale

  if (straight) {
    return `M 0 ${my - h0} L ${segW} ${my - h1} L ${segW} ${my + h1} L 0 ${my + h0} Z`
  }

  const cx = segW * 0.55
  const top = `M 0 ${my - h0} C ${cx} ${my - h0}, ${segW - cx} ${my - h1}, ${segW} ${my - h1}`
  const bot = `L ${segW} ${my + h1} C ${segW - cx} ${my + h1}, ${cx} ${my + h0}, 0 ${my + h0}`
  return `${top} ${bot} Z`
}

function vSegmentPath(
  normStart: number,
  normEnd: number,
  segH: number,
  W: number,
  layerScale: number,
  straight = false
) {
  const mx = W / 2
  const w0 = normStart * W * 0.44 * layerScale
  const w1 = normEnd * W * 0.44 * layerScale

  if (straight) {
    return `M ${mx - w0} 0 L ${mx - w1} ${segH} L ${mx + w1} ${segH} L ${mx + w0} 0 Z`
  }

  const cy = segH * 0.55
  const left = `M ${mx - w0} 0 C ${mx - w0} ${cy}, ${mx - w1} ${segH - cy}, ${mx - w1} ${segH}`
  const right = `L ${mx + w1} ${segH} C ${mx + w1} ${segH - cy}, ${mx + w0} ${cy}, ${mx + w0} 0`
  return `${left} ${right} Z`
}

// ─── Messages ───────────────────────────────────────────────────────

const Message = UiSchema.TaggedEnum({
  Measured: { width: Schema.Number, height: Schema.Number },
  /** The pointer entered or left a stage: applied a task later (`HoverApplied`), as React renders it. */
  Hovered: { index: Schema.NullOr(Schema.Number) },
  HoverApplied: { index: Schema.NullOr(Schema.Number) },
  EnterDone: { label: Schema.String }
})

const HoverTask = reactTaskCommand("FunnelHoverTask", { index: Schema.NullOr(Schema.Number) }, ({ index }) =>
  Message.HoverApplied({ index }))

const Events = UiSchema.TaggedEnum({
  HoverChanged: { index: Schema.NullOr(Schema.Number) }
})

// ─── Mounts ─────────────────────────────────────────────────────────

/**
 * `useMountProgress` -> `scaleX`/`scaleY` of the entering segment, and
 * `useEnterComplete` -> a message when the progress reaches 1.
 */
const EnterMount = Mount.makeStream(
  "FunnelSegmentEnter",
  { args: { spec: Schema.String } },
  (node: Element, { spec }) =>
    Stream.callback<typeof Message.Type>(
      Effect.fnUntraced(function*(queue) {
        const s = JSON.parse(spec) as { delay: number; transition: Transition | null; label: string }
        let done = false
        const stop = animateMountProgress({
          enterTransition: s.transition ?? undefined,
          delaySeconds: s.delay,
          onUpdate: (p) => {
            if (done) return
            ;(node as HTMLElement).style.transform = `scaleX(${p}) scaleY(${p})`
            if (p >= 1) {
              done = true
              Queue.offerUnsafe(queue, Message.EnterDone({ label: s.label }))
            }
          }
        })
        yield* Effect.addFinalizer(() => Effect.sync(stop))
      })
    )
)

/** `<motion.div animate={{ opacity }} transition={...} />` (no initial: the first value is written). */
const DimMount = Mount.make(
  "FunnelDim",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      const targets = new MotionTargets(node, { styleOpacity: true })
      const read = (json: string) => JSON.parse(json) as { opacity: number; transition: Record<string, unknown> }
      let s = read(spec)
      targets.seed({ opacity: 1 })
      if (s.opacity !== 1) targets.jump({ opacity: s.opacity })
      yield* Effect.addFinalizer(() => Effect.sync(() => targets.stop()))
      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          s = read(next)
          targets.to({ opacity: s.opacity }, s.transition)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/** `<motion.path animate={{ scaleX | scaleY: hovered ? extra : 1 }} transition={spring} />`. */
const RingMount = Mount.make(
  "FunnelRing",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      const targets = new MotionTargets(node)
      const read = (json: string) =>
        JSON.parse(json) as { axis: "scaleX" | "scaleY"; value: number; stiffness: number; damping: number }
      let s = read(spec)
      targets.jump({ [s.axis]: s.value })
      yield* Effect.addFinalizer(() => Effect.sync(() => targets.stop()))
      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          s = read(next)
          targets.to({ [s.axis]: s.value }, { type: "spring", stiffness: s.stiffness, damping: s.damping })
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

// ─── Segments ───────────────────────────────────────────────────────

interface SegmentOptions {
  readonly horiz: boolean
  readonly index: number
  readonly label: string
  readonly normStart: number
  readonly normEnd: number
  /** Segment length along the funnel axis. */
  readonly along: number
  /** Full size across the funnel axis. */
  readonly across: number
  readonly color: string
  readonly layers: number
  readonly staggerDelay: number
  readonly enterTransition: Transition | undefined
  readonly hovered: boolean
  readonly dimmed: boolean
  readonly enterComplete: boolean
  readonly renderPattern: ((h: AnyH, id: string, color: string) => unknown) | undefined
  readonly straight: boolean
  readonly gradientStops: FunnelGradientStop[] | undefined
}

function segment(h: AnyH, o: SegmentOptions) {
  const { horiz, index, normStart, normEnd, along, across, color, layers, hovered, renderPattern, gradientStops } = o
  const axis = horiz ? "h" : "v"
  const patternId = `funnel-${axis}-pattern-${index}`
  const gradientId = `funnel-${axis}-grad-${index}`
  const width = horiz ? along : across
  const height = horiz ? across : along

  const rings = Array.from({ length: layers }, (_, l) => {
    const scale = 1 - (l / layers) * 0.35
    const opacity = 0.18 + (l / (layers - 1 || 1)) * 0.65
    return {
      d: horiz
        ? hSegmentPath(normStart, normEnd, along, across, scale, o.straight)
        : vSegmentPath(normStart, normEnd, along, across, scale, o.straight),
      opacity
    }
  })

  const svg = h.svg
    .attrs({
      "aria-hidden": "true",
      class: "absolute inset-0 h-full w-full overflow-visible",
      preserveAspectRatio: "none",
      role: "presentation",
      viewBox: `0 0 ${width} ${height}`
    })
    .children(
      h.defs.children(
        gradientStops
          ? h.linearGradient
              .attrs({ id: gradientId, x1: "0", x2: horiz ? "1" : "0", y1: "0", y2: horiz ? "0" : "1" })
              .children(
                gradientStops.map((stop) =>
                  h.stop.key(`${stop.offset}-${stop.color}`).attrs({
                    offset: typeof stop.offset === "number" ? `${stop.offset * 100}%` : stop.offset,
                    "stop-color": stop.color
                  })
                )
              )
          : null,
        renderPattern ? flat(renderPattern(h, patternId, color)) : null
      ),
      rings.map((r, i) => {
        const isInnermost = i === rings.length - 1
        let ringFill: string | undefined
        if (isInnermost && renderPattern) ringFill = `url(#${patternId})`
        else if (isInnermost && gradientStops) ringFill = `url(#${gradientId})`
        const extraScale = 1 + (i / Math.max(layers - 1, 1)) * 0.12
        return h.path
          .key(`${axis}-ring-${r.opacity.toFixed(2)}`)
          .attrs({ d: r.d, fill: ringFill ?? color, opacity: String(r.opacity) })
          .style({ transformOrigin: "50% 50%", transformBox: "fill-box" } as never)
          .onMount(
            RingMount({
              spec: JSON.stringify({
                axis: horiz ? "scaleY" : "scaleX",
                value: hovered ? extraScale : 1,
                stiffness: 300 - i * 60,
                damping: 24 - i * 3
              })
            })
          )
      })
    )

  const inner = o.enterComplete
    ? h.div.key("done").attr("class", "absolute inset-0 overflow-visible").children(svg)
    : h.div
        .key("enter")
        .attr("class", "absolute inset-0 overflow-visible")
        .style({
          transform: "scaleX(0) scaleY(0)",
          transformOrigin: horiz ? "left center" : "center top"
        })
        .onMount(
          EnterMount({
            spec: JSON.stringify({
              delay: index * o.staggerDelay,
              transition: o.enterTransition ?? null,
              label: o.label
            })
          }).pipe(Mount.map((m) => m as never))
        )
        .children(svg)

  return h.div
    .key(`seg-${o.label}`)
    .attr("class", "pointer-events-none relative shrink-0 overflow-visible")
    .style({ width: `${width}px`, height: `${height}px`, zIndex: hovered ? "10" : "1" })
    .onMount(DimMount({ spec: JSON.stringify({ opacity: o.dimmed ? 0.4 : 1, transition: { opacity: { duration: 0.15 } } }) }))
    .children(inner)
}

// ─── Label overlay ──────────────────────────────────────────────────

function segmentLabel(
  h: AnyH,
  o: {
    stage: FunnelStage
    pct: number
    isHorizontal: boolean
    showValues: boolean
    showPercentage: boolean
    showLabels: boolean
    formatPercentage: (p: number) => string
    formatValue: (v: number) => string
    index: number
    staggerDelay: number
    layout: "spread" | "grouped"
    orientation: "vertical" | "horizontal" | undefined
    align: "center" | "start" | "end"
  }
) {
  const { stage, isHorizontal, index, staggerDelay, layout, align } = o
  const display = stage.displayValue ?? o.formatValue(stage.value)

  const valueEl = o.showValues
    ? h.span.key("value").attr("class", "whitespace-nowrap font-semibold text-foreground text-sm").children(display)
    : null
  const pctEl = o.showPercentage
    ? h.span
        .key("pct")
        .attr("class", "rounded-full bg-foreground px-3 py-1 font-bold text-background text-xs shadow-sm")
        .children(o.formatPercentage(o.pct))
    : null
  const labelEl = o.showLabels
    ? h.span.key("label").attr("class", "whitespace-nowrap font-medium text-muted-foreground text-xs").children(stage.label)
    : null

  const fade = radarEnter({
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { delay: index * staggerDelay + 0.25, duration: 0.35, ease: "easeOut" }
  })

  // ── Spread layout (default): items pushed to edges with center element ──
  if (layout === "spread") {
    return h.div
      .key("spread")
      .attr("class", cn("absolute inset-0 flex", isHorizontal ? "flex-col items-center" : "flex-row items-center"))
      .style({ opacity: "0" })
      .onMount(fade)
      .children(
        isHorizontal
          ? [
              h.div.key("a").attr("class", "flex h-[16%] items-end justify-center pb-1").children(valueEl),
              h.div.key("b").attr("class", "flex flex-1 items-center justify-center").children(pctEl),
              h.div.key("c").attr("class", "flex h-[16%] items-start justify-center pt-1").children(labelEl)
            ]
          : [
              h.div.key("a").attr("class", "flex w-[16%] items-center justify-end pr-2").children(valueEl),
              h.div.key("b").attr("class", "flex flex-1 items-center justify-center").children(pctEl),
              h.div.key("c").attr("class", "flex w-[16%] items-center justify-start pl-2").children(labelEl)
            ]
      )
  }

  // ── Grouped layout: items stacked tightly together ──
  const resolvedOrientation = o.orientation ?? (isHorizontal ? "vertical" : "horizontal")
  const isVerticalStack = resolvedOrientation === "vertical"
  const justifyMap = { start: "justify-start", center: "justify-center", end: "justify-end" } as const
  const itemsMap = { start: "items-start", center: "items-center", end: "items-end" } as const

  return h.div
    .key("grouped")
    .attr(
      "class",
      cn(
        "absolute inset-0 flex",
        isHorizontal ? cn("flex-col items-center", justifyMap[align]) : cn("flex-row items-center", justifyMap[align])
      )
    )
    .style({ opacity: "0", padding: isHorizontal ? "8% 0" : "0 8%" })
    .onMount(fade)
    .children(
      h.div
        .attr(
          "class",
          cn(
            "flex gap-1.5",
            isVerticalStack
              ? cn("flex-col", itemsMap[isHorizontal ? "center" : align])
              : cn("flex-row", itemsMap.center)
          )
        )
        .children(valueEl, pctEl, labelEl)
    )
}

// ─── Main component ─────────────────────────────────────────────────

const Shell = Html.component({
  name: "FunnelChart",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Schema.Struct({
    width: Schema.Number,
    height: Schema.Number,
    hovered: Schema.NullOr(Schema.Number),
    done: Schema.Record(Schema.String, Schema.Boolean)
  }),
  message: Message,
  events: Events
}).make({
  init: () => ({ width: 0, height: 0, hovered: null, done: {} }),
  update: {
    Measured: ($, { width, height }) =>
      width > 0 && height > 0 && ($.model.width !== width || $.model.height !== height)
        ? $.evolve({ width, height })
        : $.model,
    Hovered: ($, { index }) => $.run(HoverTask.make({ index })),
    HoverApplied: ($, { index }) =>
      ($.props.spec as { props: FunnelChartProps }).props.hoveredIndex === undefined
        ? $.evolve({ hovered: index }).emit(Events.HoverChanged({ index }))
        : $.emit(Events.HoverChanged({ index })),
    EnterDone: ($, { label }) => ($.model.done[label] ? $.model : $.evolve({ done: { ...$.model.done, [label]: true } }))
  },
  view: (h, model) => {
    const props = (h.props.spec as { props: FunnelChartProps }).props
    const {
      data,
      orientation = "horizontal",
      color = "var(--chart-1)",
      layers = 3,
      className,
      style,
      showPercentage = true,
      showValues = true,
      showLabels = true,
      formatPercentage = fmtPct,
      formatValue = fmtVal,
      staggerDelay = 0.12,
      enterTransition,
      gap = 4,
      renderPattern,
      edges = "curved",
      labelLayout = "spread",
      labelOrientation,
      labelAlign = "center",
      grid: gridProp = false
    } = props
    const hoveredIndex = props.hoveredIndex !== undefined ? props.hoveredIndex : model.hovered

    const first = data[0]
    if (!first) return h.div
    const max = first.value
    const n = data.length
    const norms = data.map((d) => d.value / max)
    const horiz = orientation === "horizontal"
    const { width: W, height: H } = model

    const totalGap = gap * (n - 1)
    const segW = (W - (horiz ? totalGap : 0)) / n
    const segH = (H - (horiz ? 0 : totalGap)) / n

    // Resolve grid config
    const gridEnabled = gridProp !== false
    const gridCfg: FunnelGridOptions = typeof gridProp === "object" ? gridProp : {}
    const showBands = gridEnabled && (gridCfg.bands ?? true)
    const bandColor = gridCfg.bandColor ?? "var(--muted)"
    const showGridLines = gridEnabled && (gridCfg.lines ?? true)
    const gridLineColor = gridCfg.lineColor ?? "var(--chart-grid, var(--border))"
    const gridLineOpacity = gridCfg.lineOpacity ?? 1
    const gridLineWidth = gridCfg.lineWidth ?? 1

    const overlaySvg = (key: string, children: unknown) =>
      h.svg
        .key(key)
        .attrs({
          "aria-hidden": "true",
          class: "pointer-events-none absolute inset-0 h-full w-full",
          preserveAspectRatio: "none",
          role: "presentation",
          viewBox: `0 0 ${W} ${H}`
        })
        .children(children as never)

    const content =
      W > 0 && H > 0
        ? [
            // Grid layer: background bands + grid lines
            gridEnabled
              ? overlaySvg(
                  "grid-bands",
                  showBands
                    ? data.map((stage, i) => {
                        if (i % 2 !== 0) return null
                        if (horiz) {
                          const x = (segW + gap) * i
                          return h.rect
                            .key(`band-${stage.label}`)
                            .attrs({ fill: bandColor, height: String(H), width: String(segW), x: String(x), y: "0" })
                        }
                        const y = (segH + gap) * i
                        return h.rect
                          .key(`band-${stage.label}`)
                          .attrs({ fill: bandColor, height: String(segH), width: String(W), x: "0", y: String(y) })
                      })
                    : null
                )
              : null,
            // Segments container: overflow-visible so hover scale is not clipped
            h.div
              .key("segments")
              .attr("class", cn("absolute inset-0 flex overflow-visible", horiz ? "flex-row" : "flex-col"))
              .style({ gap: `${gap}px` })
              .children(
                data.map((stage, i) => {
                  const normStart = norms[i] ?? 0
                  const normEnd = norms[Math.min(i + 1, n - 1)] ?? 0
                  const firstStop = stage.gradient?.[0]
                  const segColor = firstStop ? firstStop.color : (stage.color ?? color)
                  return segment(h, {
                    horiz,
                    index: i,
                    label: stage.label,
                    normStart,
                    normEnd,
                    along: horiz ? segW : segH,
                    across: horiz ? H : W,
                    color: segColor,
                    layers,
                    staggerDelay,
                    enterTransition,
                    hovered: hoveredIndex === i,
                    dimmed: hoveredIndex !== null && hoveredIndex !== i,
                    enterComplete: Boolean(model.done[stage.label]),
                    renderPattern,
                    straight: edges === "straight",
                    gradientStops: stage.gradient
                  })
                })
              ),
            // Grid lines: rendered above segments so they're visible
            gridEnabled && showGridLines
              ? overlaySvg(
                  "grid-lines",
                  Array.from({ length: n - 1 }, (_, i) => {
                    const idx = i + 1
                    if (horiz) {
                      const x = segW * idx + gap * i + gap / 2
                      return h.line.key(`grid-${idx}`).attrs({
                        stroke: gridLineColor,
                        "stroke-opacity": String(gridLineOpacity),
                        "stroke-width": String(gridLineWidth),
                        x1: String(x),
                        x2: String(x),
                        y1: "0",
                        y2: String(H)
                      })
                    }
                    const y = segH * idx + gap * i + gap / 2
                    return h.line.key(`grid-${idx}`).attrs({
                      stroke: gridLineColor,
                      "stroke-opacity": String(gridLineOpacity),
                      "stroke-width": String(gridLineWidth),
                      x1: "0",
                      x2: String(W),
                      y1: String(y),
                      y2: String(y)
                    })
                  })
                )
              : null,
            // Label overlays: one per segment cell; these are the hover triggers.
            data.map((stage, i) => {
              const pct = (stage.value / max) * 100
              const pos = horiz
                ? { left: `${(segW + gap) * i}px`, width: `${segW}px`, top: "0px", height: `${H}px` }
                : { top: `${(segH + gap) * i}px`, height: `${segH}px`, left: "0px", width: `${W}px` }
              const isDimmed = hoveredIndex !== null && hoveredIndex !== i
              return h.div
                .key(`lbl-${stage.label}`)
                .attr("class", "absolute cursor-pointer")
                .style({ ...pos, zIndex: "20" })
                .on("mouseenter" as never, Message.Hovered({ index: i }) as never)
                .on("mouseleave" as never, Message.Hovered({ index: null }) as never)
                .onMount(
                  DimMount({
                    spec: JSON.stringify({
                      opacity: isDimmed ? 0.4 : 1,
                      transition: { type: "spring", stiffness: 300, damping: 24 }
                    })
                  })
                )
                .children(
                  segmentLabel(h, {
                    stage,
                    pct,
                    isHorizontal: horiz,
                    showValues,
                    showPercentage,
                    showLabels,
                    formatPercentage,
                    formatValue,
                    index: i,
                    staggerDelay,
                    layout: labelLayout,
                    orientation: labelOrientation,
                    align: labelAlign
                  })
                )
            })
          ]
        : null

    return h.div
      .attr("class", cn("relative w-full select-none overflow-visible", className))
      .style({ aspectRatio: horiz ? "2.2 / 1" : "1 / 1.8", ...style })
      .onMount(ElementSizeMount({ debounceTime: 0 }).pipe(Mount.map((size) => Message.Measured({ width: size.width, height: size.height }) as never)))
      .children(flat(content) as never)
  }
})

/**
 * `FunnelChart(h, { key, data: [{ label, value }], orientation?, ... })`.
 * Hover is controlled with `hoveredIndex` (and `onHoverChange` returns the
 * owner's message) or kept by the chart.
 */
export function FunnelChart(h: AnyH, props: FunnelChartProps) {
  if (!props.data.length) return null
  return (Shell as any)(h, {
    key: props.key,
    props: { spec: { props } },
    onEmit: { HoverChanged: ({ index }: { index: number | null }) => props.onHoverChange?.(index) }
  })
}

export default FunnelChart

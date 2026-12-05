/**
 * Sparklines: `LineSparkline`, `AreaSparkline` and `BarSparkline`. Tiny charts
 * with no axes, a hover crosshair and dot, a highlight segment on lines and a
 * focused bar on bar charts.
 *
 * Port notes
 *
 * - Each sparkline is a stateful component (`SparklineChart`): it measures its
 *   width, holds the hovered index (uncontrolled, or controlled with
 *   `hoverIndex`) and reports `onHoverChange(index, datum)`, which returns the
 *   owner's message. Give each one a `key` that is unique across the page.
 * - `useSparklineHover` is a hook in React. Here the owner keeps
 *   `{ index, datum }` in its model: `sparklineHover(state, (index, datum) =>
 *   Message.Hovered({ index, datum }))` returns the two props to spread
 *   (`hoverIndex`, `onHoverChange`).
 * - The enter animation (WAAPI), the data-change morph and the focused bar's
 *   fade run in mounts that own the paths' `d` after the first paint.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { animate as motionAnimate } from "motion"
import { motionEl, reducedMotion } from "@/lib/motion"
import { reactTask } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import { DEFAULT_ANIMATION_EASING } from "./animation"
import { type AnyH, chartCssVars } from "./chart-context"
import { flat } from "./chart-keys"
import { springNumber, springTo, tween } from "./chart-motion"
import {
  buildSparklineAreaPath,
  buildSparklineBarSegment,
  buildSparklineBarsPath,
  buildSparklineLinePath,
  computeSparklineDomain,
  computeSparklineLayout,
  describeSparkline,
  interpolateSparklineLayout,
  resolveSparklinePadding,
  resolveSparklineValues,
  type SparklineCurve,
  type SparklineDataKey,
  type SparklineLayout,
  type SparklinePadding,
  sparklineBarWidth,
  sparklineIndexAtX
} from "./sparkline-geometry"


export const DEFAULT_SPARKLINE_ANIMATION_DURATION_MS = 900
/** Matches the main charts' data-change tween (`DEFAULT_Y_DOMAIN_TWEEN_MS`). */
export const DEFAULT_SPARKLINE_DATA_TRANSITION_MS = 500
const DATA_TRANSITION_EASE = [0.85, 0, 0.15, 1] as const
/** Same as the main charts' `SeriesHoverDim` / `HighlightSegment`. */
const HOVER_FADE = "opacity 400ms ease-in-out"
const HIGHLIGHT_SPRING: SparklineSpringConfig = { stiffness: 180, damping: 28 }
const DEFAULT_SPARKLINE_HEIGHT = 32
const REDUCED_MOTION_FADE_MS = 200
/** Soft fade on each end, after @movements/react-tiny-chart (MIT). */
const EDGE_FADE_MASK = "linear-gradient(to right, transparent, black 0.5rem, black calc(100% - 0.5rem), transparent)"

export type SparklineCrosshair = "dashed" | "solid" | "gradient" | false

export interface SparklineSpringConfig {
  stiffness: number
  damping: number
}

/**
 * Same feel as the main charts' tooltip crosshair (`tooltipSpring`). Inlined
 * so the sparkline install doesn't pull in the tooltip.
 */
export const DEFAULT_SPARKLINE_HOVER_SPRING: SparklineSpringConfig = { stiffness: 300, damping: 30 }

export interface SparklineBaseProps<T> {
  /** Unique across the page: the sparkline is a stateful component. */
  key: string
  data: readonly T[]
  /** Field (or accessor) holding the numeric value. */
  dataKey: SparklineDataKey<T>
  /** Fixed width in px. Omit to fill the parent width. */
  width?: number
  /** Height in px. Defaults to 32. */
  height?: number
  /** Series colour. Defaults to `var(--chart-line-primary, var(--chart-1))`. */
  color?: string
  /** Inner padding so strokes and the hover dot are not clipped. */
  padding?: number | Partial<SparklinePadding>
  /** Override the value domain; `undefined` entries fall back to the data. */
  yDomain?: [number?, number?]
  /** Play the enter animation on mount. Respects `prefers-reduced-motion`. */
  animate?: boolean
  animationDuration?: number
  /** Any CSS easing string. */
  animationEasing?: string
  /** Morph to new data instead of snapping, in ms. `0` snaps. Requires `animate`; snaps under `prefers-reduced-motion`. */
  dataTransitionDuration?: number
  /** Hover guide line. Set `false` to hide. */
  crosshair?: SparklineCrosshair
  /** Show a dot on the hovered point. */
  dot?: boolean
  /** Spring the crosshair and dot between points, like the main charts' tooltip. Snaps under `prefers-reduced-motion`. */
  hoverTransition?: boolean
  /** Hover spring for the crosshair and dot. Defaults to 300 / 30; pass only what you want to change. */
  springConfig?: Partial<SparklineSpringConfig>
  /** Disable pointer tracking entirely (no hover state, no listeners). */
  interactive?: boolean
  /** Fade the left and right ends out. Turns hover off unless `interactive` is set. */
  edgeFade?: boolean
  /** Controlled hovered index. Pass `null` for "not hovering". */
  hoverIndex?: number | null
  /** Returns the owner's message. */
  onHoverChange?: (index: number | null, datum: T | null) => unknown
  /** Accessible summary. Generated from the data when omitted. */
  "aria-label"?: string
  className?: string
  style?: Record<string, string>
}

export interface LineSparklineProps<T> extends SparklineBaseProps<T> {
  curve?: SparklineCurve
  strokeWidth?: number
  /** Keep a dot on the last point when not hovering. */
  endDot?: boolean
  /** On hover, fade the series and re-stroke the segment around the hovered point at full strength. Default `true`. */
  showHighlight?: boolean
  /** Series opacity while hovering (with `showHighlight`). Default `0.5`. */
  inactiveOpacity?: number
}

export interface AreaSparklineProps<T> extends LineSparklineProps<T> {
  fill?: "gradient" | "solid"
  /** Opacity of the fill at its strongest point. */
  fillOpacity?: number
}

export interface BarSparklineProps<T> extends SparklineBaseProps<T> {
  /** Gap between bars in px. */
  barGap?: number
  barRadius?: number
  /** Opacity of non-hovered bars while hovering. */
  inactiveOpacity?: number
}

/** The owner-side state `useSparklineHover` keeps in React. */
export interface SparklineHoverState<T> {
  readonly index: number | null
  readonly datum: T | null
}

/** The props to spread onto a sparkline to lift its hover state into the owner's model. */
export function sparklineHover<T>(
  state: SparklineHoverState<T>,
  onChange: (index: number | null, datum: T | null) => unknown
) {
  return { hoverIndex: state.index, onHoverChange: onChange } as const
}

// -----------------------------------------------------------------------------
// Spec
// -----------------------------------------------------------------------------

type Variant = "line" | "area" | "bar"

interface SparklineSpec {
  variant: Variant
  props: any
  id: string
}

const prefersReducedMotion = (): boolean => reducedMotion()

// Layout <-> string, so a layout can be an argument of a mount (NaN survives).
const encodeLayout = (layout: SparklineLayout): string =>
  `${layout.baselineY}|${layout.band}|${layout.domain[0]},${layout.domain[1]}|${layout.points.map((p) => `${p.x},${p.y},${p.value}`).join(";")}`

const decodeLayout = (s: string): SparklineLayout => {
  const [baseline = "0", band = "0", domain = "0,1", pts = ""] = s.split("|")
  const [d0 = "0", d1 = "1"] = domain.split(",")
  return {
    baselineY: Number(baseline),
    band: Number(band),
    domain: [Number(d0), Number(d1)],
    points:
      pts === ""
        ? []
        : pts.split(";").map((p) => {
            const [x = "0", y = "NaN", value = "NaN"] = p.split(",")
            return { x: Number(x), y: Number(y), value: Number(value) }
          })
  }
}

/** True when two layouts draw the same shape (e.g. a re-created `data` array). */
function sameShape(a: SparklineLayout, b: SparklineLayout): boolean {
  if (a === b) return true
  if (a.points.length !== b.points.length || a.baselineY !== b.baselineY) return false
  return a.points.every((point, i) => {
    const other = b.points[i]
    return other !== undefined && Object.is(point.y, other.y) && point.x === other.x
  })
}

interface Resolved {
  variant: Variant
  width: number
  height: number
  color: string
  padding: SparklinePadding
  layout: SparklineLayout
  values: number[]
  interactive: boolean
  edgeFade: boolean
  kind: "point" | "band"
}

function resolve(spec: SparklineSpec, measured: number): Resolved {
  const p = spec.props
  const variant = spec.variant
  const kind = variant === "bar" ? "band" : "point"
  const defaultPadding = variant === "bar" ? 2 : 4
  const width: number = p.width ?? measured
  const height: number = p.height ?? DEFAULT_SPARKLINE_HEIGHT
  const values = resolveSparklineValues(p.data, p.dataKey)
  const padding = resolveSparklinePadding(p.padding, defaultPadding)
  const layout = computeSparklineLayout(values, {
    width,
    height,
    padding,
    kind,
    domain: computeSparklineDomain(values, { yDomain: [p.yDomain?.[0], p.yDomain?.[1]], includeZero: variant === "bar" })
  })
  const edgeFade: boolean = p.edgeFade ?? false
  return {
    variant,
    width,
    height,
    color: p.color ?? chartCssVars.linePrimary,
    padding,
    layout,
    values,
    interactive: p.interactive ?? !edgeFade,
    edgeFade,
    kind
  }
}

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

/** Tracks the container width (`useSparklineWidth`): one measure on mount, then a `ResizeObserver`. */
const WidthMount = Mount.makeStream(
  "SparklineWidth",
  { args: { enabled: Schema.Boolean } },
  (node: HTMLElement, args) =>
    Stream.callback<{ width: number }>(
      Effect.fnUntraced(function*(queue) {
        if (!args.enabled) return
        let last = -1
        const apply = (width: number) => {
          const rounded = Math.round(width * 2) / 2
          if (rounded === last) return
          last = rounded
          Queue.offerUnsafe(queue, { width: rounded })
        }
        if (typeof ResizeObserver === "undefined") {
          apply(node.getBoundingClientRect().width)
          return
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const observer = new ResizeObserver((entries) => {
              for (const entry of entries) apply(entry.contentRect.width)
            })
            observer.observe(node)
            return observer
          }),
          (observer) => Effect.sync(() => observer.disconnect())
        )
      })
    )
)

/** Pointer position on the svg to a data index (`handlePointerMove`). */
const PointerMount = Mount.makeStream(
  "SparklinePointer",
  { args: { enabled: Schema.Boolean, count: Schema.Number, width: Schema.Number, padding: Schema.String, kind: Schema.String } },
  (node: SVGSVGElement, args, changes) =>
    Stream.callback<{ index: number | null }>(
      Effect.fnUntraced(function*(queue) {
        let cur = args
        // React renders the state a pointer event sets a task later, in order.
        const send = (index: number | null) => reactTask(() => Queue.offerUnsafe(queue, { index }))
        const onMove = (e: PointerEvent) => {
          if (!cur.enabled) return
          const rect = node.getBoundingClientRect()
          send(
            sparklineIndexAtX(e.clientX - rect.left, {
              count: cur.count,
              width: cur.width,
              padding: JSON.parse(cur.padding) as SparklinePadding,
              kind: cur.kind as "point" | "band"
            })
          )
        }
        const onLeave = () => {
          if (cur.enabled) send(null)
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("pointermove", onMove)
            node.addEventListener("pointerleave", onLeave)
          }),
          () =>
            Effect.sync(() => {
              node.removeEventListener("pointermove", onMove)
              node.removeEventListener("pointerleave", onLeave)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            cur = next
          })
        )
      })
    )
)

interface MotionConfig {
  variant: Variant
  curve: SparklineCurve
  width: number
  animate: boolean
  duration: number
  easing: string
  dataMs: number
  barGap: number
  barRadius: number
}

const wipeKeyframes: Keyframe[] = [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }]
const drawKeyframes: Keyframe[] = [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }]

/**
 * On the series group: the enter animation (plays once, when the group first
 * exists, which is when the sparkline first has a size) and the data-change
 * morph (`useDataTransition`). The mount owns the paths' `d`: it draws each
 * new layout, or tweens to it.
 */
const SeriesMotionMount = Mount.make(
  "SparklineSeriesMotion",
  { args: { cfg: Schema.String, layout: Schema.String } },
  (node: SVGGElement, args, changes) =>
    Effect.gen(function*() {
      let cfg = JSON.parse(args.cfg) as MotionConfig
      const lineEl = () => node.querySelector<SVGPathElement>("[data-sparkline-line]")
      const areaEl = () => node.querySelector<SVGPathElement>("[data-sparkline-area]")
      const barsEl = () => node.querySelector<SVGPathElement>("[data-sparkline-bars]")
      const draw = (frame: SparklineLayout) => {
        if (cfg.variant === "bar") {
          barsEl()?.setAttribute("d", buildSparklineBarsPath(frame, { gap: cfg.barGap, radius: cfg.barRadius }))
          return
        }
        lineEl()?.setAttribute("d", buildSparklineLinePath(frame.points, cfg.curve))
        areaEl()?.setAttribute("d", buildSparklineAreaPath(frame.points, cfg.curve, frame.baselineY))
      }

      let displayed: SparklineLayout = decodeLayout(args.layout)
      let prevWidth = cfg.width
      let running = false
      let control: { stop(): void } | undefined
      draw(displayed)

      // Enter animation, once.
      const layout0 = displayed
      const target: Element | null = cfg.variant === "line" ? lineEl() : node
      if (cfg.animate && cfg.duration > 0 && target && typeof (target as any).animate === "function") {
        if (prefersReducedMotion()) {
          ;(target as any).animate([{ opacity: 0 }, { opacity: 1 }], { duration: REDUCED_MOTION_FADE_MS, easing: "ease-out" })
        } else {
          const keyframes: Keyframe[] =
            cfg.variant === "line"
              ? drawKeyframes
              : cfg.variant === "area"
              ? wipeKeyframes
              : [
                  {
                    clipPath: "inset(0 100% 0 0)",
                    transform: "scaleY(0)",
                    transformOrigin: `0 ${layout0.baselineY}px`
                  },
                  {
                    clipPath: "inset(0 0% 0 0)",
                    transform: "scaleY(1)",
                    transformOrigin: `0 ${layout0.baselineY}px`
                  }
                ]
          ;(target as any).animate(keyframes, { duration: cfg.duration, easing: cfg.easing })
        }
      }

      yield* Effect.addFinalizer(() => Effect.sync(() => control?.stop()))

      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          cfg = JSON.parse(next.cfg) as MotionConfig
          const layout = decodeLayout(next.layout)
          const from = displayed
          const resized = prevWidth !== cfg.width
          prevWidth = cfg.width
          control?.stop()
          displayed = layout
          if (sameShape(from, layout) || resized || cfg.dataMs <= 0 || prefersReducedMotion()) {
            running = false
            draw(layout)
            return
          }
          const frame = (t: number) => {
            displayed = interpolateSparklineLayout(from, layout, t)
            draw(displayed)
          }
          running = true
          frame(0)
          control = tween({
            duration: cfg.dataMs / 1000,
            ease: [...DATA_TRANSITION_EASE],
            onUpdate: frame,
            onComplete: () => {
              running = false
              displayed = layout
              draw(layout)
            }
          })
        })
      )
      void running
      return Component.noop
    }).pipe(Effect.scoped)
)

/** The crosshair group follows x on a spring (`motion.g` with `style={{ x }}`). */
const CrosshairSpringMount = Mount.make(
  "SparklineCrosshairSpring",
  { args: { x: Schema.Number, stiffness: Schema.Number, damping: Schema.Number } },
  (node: SVGGElement, args, changes) =>
    Effect.gen(function*() {
      const x = springNumber(args.x, { stiffness: args.stiffness, damping: args.damping }, (v) => {
        node.style.transform = `translateX(${v}px)`
      })
      yield* Effect.addFinalizer(() => Effect.sync(() => x.destroy()))
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (reducedMotion()) x.jump(next.x)
          else x.set(next.x)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/**
 * The focused bar: one path at full strength over the dimmed bars. Moving
 * between bars cross-fades it (`AnimatePresence`): the path of the previous
 * index fades out and is removed, the new one fades in from the inactive
 * opacity.
 */
const BarFocusMount = Mount.make(
  "SparklineBarFocus",
  { args: { index: Schema.Number, d: Schema.String, fill: Schema.String, inactive: Schema.Number } },
  (node: SVGGElement, args, changes) =>
    Effect.gen(function*() {
      const ns = "http://www.w3.org/2000/svg"
      let current: { el: SVGPathElement; index: number } | undefined
      const leaving = new Set<SVGPathElement>()
      const fade = (el: SVGPathElement, from: number, to: number, done?: () => void) => {
        const controls = motionAnimate(el, { opacity: [from, to] } as never, { duration: 0.2, ease: "easeInOut" } as never)
        if (done) controls.finished.then(done, () => undefined)
      }
      const apply = (a: typeof args) => {
        if (current && current.index === a.index && a.index >= 0) {
          current.el.setAttribute("d", a.d)
          current.el.setAttribute("fill", a.fill)
          return
        }
        if (current) {
          const old = current
          current = undefined
          leaving.add(old.el)
          const opacity = Number(getComputedStyle(old.el).opacity)
          fade(old.el, Number.isFinite(opacity) ? opacity : 1, 0, () => {
            leaving.delete(old.el)
            old.el.remove()
          })
        }
        if (a.index >= 0) {
          const el = document.createElementNS(ns, "path")
          el.setAttribute("d", a.d)
          el.setAttribute("fill", a.fill)
          el.setAttribute("opacity", String(a.inactive))
          node.appendChild(el)
          current = { el, index: a.index }
          fade(el, a.inactive, 1)
        }
      }
      apply(args)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          current?.el.remove()
          for (const el of leaving) el.remove()
        })
      )
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => apply(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

const SparklineMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

const SparklineEvents = UiSchema.TaggedEnum({
  HoverChanged: { index: Schema.NullOr(Schema.Number) }
})

/** The hover anchor of the running hover: where the marks and the highlight band started. */
interface HoverAnchor {
  x: number
  y: number
  start: number
  end: number
}
const anchors = new Map<string, HoverAnchor>()

const SparklineChart = Html.component({
  name: "SparklineChart",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Schema.Struct({ width: Schema.Number, hovered: Schema.NullOr(Schema.Number) }),
  message: SparklineMessage,
  events: SparklineEvents
}).make({
  init: () => ({ width: 0, hovered: null }),
  update: {
    Resized: ($, { width }) => ($.model.width === width ? $.model : $.evolve({ width })),
    Hovered: ($, { index }) => {
      const spec = $.props.spec as SparklineSpec
      const controlled = spec.props.hoverIndex !== undefined
      const current = controlled ? spec.props.hoverIndex : $.model.hovered
      if (index === current) return $.model
      return controlled
        ? $.emit(SparklineEvents.HoverChanged({ index }))
        : $.evolve({ hovered: index }).emit(SparklineEvents.HoverChanged({ index }))
    }
  },
  view: (h, model) => {
    const spec = h.props.spec as SparklineSpec
    const p = spec.props
    const widthProp: number | undefined = p.width
    const height: number = p.height ?? DEFAULT_SPARKLINE_HEIGHT
    const r = resolve(spec, model.width)
    const hoverIndex: number | null = p.hoverIndex !== undefined ? p.hoverIndex : model.hovered
    const gradientId = h.id("sparkline", spec.id)
    const label: string = p["aria-label"] ?? describeSparkline(r.values)

    const svg =
      r.width > 0
        ? h.svg
            .attrs({
              "aria-label": label,
              class: "block overflow-visible",
              height: String(height),
              role: "img",
              width: String(r.width),
              ...(r.interactive || r.edgeFade
                ? {
                    style: [
                      r.interactive ? "touch-action: pan-y" : "",
                      r.edgeFade ? `mask-image: ${EDGE_FADE_MASK}; -webkit-mask-image: ${EDGE_FADE_MASK}` : ""
                    ]
                      .filter(Boolean)
                      .join("; ")
                  }
                : {})
            })
            .onMount(
              PointerMount({
                enabled: r.interactive,
                count: r.values.length,
                width: r.width,
                padding: JSON.stringify(r.padding),
                kind: r.kind
              }).pipe(Mount.map((m) => SparklineMessage.Hovered({ index: m.index }) as never))
            )
            .children(flat(content(h, spec, r, hoverIndex, gradientId)))
        : ""

    // The anchor of a hover: where it started, so a re-render never rewrites what the springs animate.
    if (hoverIndex === null) anchors.delete(spec.id)

    return h.div
      .attr("class", cn("relative min-w-0", widthProp === undefined && "w-full", p.className))
      .attr(
        "style",
        [
          widthProp !== undefined ? `width: ${widthProp}px` : "",
          `height: ${height}px`,
          ...Object.entries((p.style ?? {}) as Record<string, string>).map(([k, v]) => `${k}: ${v}`)
        ]
          .filter(Boolean)
          .join("; ")
      )
      .onMount(WidthMount({ enabled: widthProp === undefined }).pipe(Mount.map((m) => SparklineMessage.Resized({ width: m.width }) as never)))
      .children(svg)
  }
})

// -----------------------------------------------------------------------------
// Pieces of the view
// -----------------------------------------------------------------------------

const resolveHoverSpring = (hoverTransition: boolean, springConfig: Partial<SparklineSpringConfig> | undefined) =>
  hoverTransition ? { ...DEFAULT_SPARKLINE_HOVER_SPRING, ...springConfig } : null

function content(h: AnyH, spec: SparklineSpec, r: Resolved, hoverIndex: number | null, gradientId: string) {
  const p = spec.props
  const { layout, width, height, padding, color } = r
  const animateProp: boolean = p.animate ?? true
  const crosshair: SparklineCrosshair = p.crosshair ?? "dashed"
  const dot: boolean = p.dot ?? true
  const spring = resolveHoverSpring(p.hoverTransition ?? true, p.springConfig)
  const variant = spec.variant

  const point = hoverIndex === null ? undefined : layout.points[hoverIndex]
  // Anchor of this hover (set when it starts).
  let anchor = anchors.get(spec.id)
  if (point && !anchor) {
    const start = layout.points[Math.max(0, (hoverIndex as number) - 1)]?.x ?? 0
    const end = layout.points[Math.min(layout.points.length - 1, (hoverIndex as number) + 1)]?.x ?? 0
    anchor = { x: point.x, y: Number.isFinite(point.y) ? point.y : layout.baselineY, start, end }
    anchors.set(spec.id, anchor)
  }

  const overlay = point && anchor
    ? hoverMarks(h, { point, anchor, fallbackY: layout.baselineY, spring, height, padding, crosshair, dot, color, gradientId })
    : null

  if (variant === "bar") {
    const barGap: number = p.barGap ?? 2
    const barRadius: number = p.barRadius ?? 1
    const inactiveOpacity: number = p.inactiveOpacity ?? 0.4
    const hovered = point
    const dataMs: number = animateProp ? (p.dataTransitionDuration ?? DEFAULT_SPARKLINE_DATA_TRANSITION_MS) : 0
    const cfg: MotionConfig = {
      variant,
      curve: "monotone",
      width,
      animate: animateProp,
      duration: p.animationDuration ?? DEFAULT_SPARKLINE_ANIMATION_DURATION_MS,
      easing: p.animationEasing ?? DEFAULT_ANIMATION_EASING,
      dataMs,
      barGap,
      barRadius
    }
    const showFocus = hovered !== undefined && hoverIndex !== null && Number.isFinite(hovered.y)
    return [
      h.g
        .key("bars")
        .attr("aria-hidden", "true")
        .onMount(SeriesMotionMount({ cfg: JSON.stringify(cfg), layout: encodeLayout(layout) }).pipe(Mount.map((m) => m as never)))
        .children(
          h.path.attrs({ d: "", fill: color, "data-sparkline-bars": "" }).style({
            opacity: String(hovered ? inactiveOpacity : 1),
            transition: HOVER_FADE
          }),
          // The focused bar sits on top at full strength; moving between bars
          // cross-fades it, and the rest fade with the base path above.
          h.g
            .key("bar-focus")
            .onMount(
              BarFocusMount({
                index: showFocus ? (hoverIndex as number) : -1,
                d: showFocus
                  ? buildSparklineBarSegment(
                      (hovered as { x: number }).x,
                      sparklineBarWidth(layout.band, barGap),
                      (hovered as { y: number }).y,
                      layout.baselineY,
                      barRadius
                    )
                  : "",
                fill: color,
                inactive: inactiveOpacity
              }).pipe(Mount.map((m) => m as never))
            )
        ),
      overlay
    ]
  }

  const curve: SparklineCurve = p.curve ?? "monotone"
  const strokeWidth: number = p.strokeWidth ?? 1.5
  const endDot: boolean = p.endDot ?? false
  const fill: "gradient" | "solid" = p.fill ?? "gradient"
  const fillOpacity: number = p.fillOpacity ?? (variant === "area" ? 0.3 : 0)
  const showHighlight: boolean = p.showHighlight ?? true
  const inactiveOpacity: number = showHighlight ? (p.inactiveOpacity ?? 0.5) : 1
  const dataMs: number = animateProp ? (p.dataTransitionDuration ?? DEFAULT_SPARKLINE_DATA_TRANSITION_MS) : 0
  const cfg: MotionConfig = {
    variant,
    curve,
    width,
    animate: animateProp,
    duration: p.animationDuration ?? DEFAULT_SPARKLINE_ANIMATION_DURATION_MS,
    easing: p.animationEasing ?? DEFAULT_ANIMATION_EASING,
    dataMs,
    barGap: 0,
    barRadius: 0
  }
  const fillId = `${gradientId}-fill`
  let last: SparklineLayout["points"][number] | undefined
  for (let i = layout.points.length - 1; i >= 0 && !last; i--) {
    const pt = layout.points[i]
    if (pt && Number.isFinite(pt.y)) last = pt
  }

  const linePath = buildSparklineLinePath(layout.points, curve)

  return [
    h.g
      .key("series")
      .attr("aria-hidden", "true")
      .style({ opacity: String(hoverIndex === null ? 1 : inactiveOpacity), transition: HOVER_FADE })
      .onMount(SeriesMotionMount({ cfg: JSON.stringify(cfg), layout: encodeLayout(layout) }).pipe(Mount.map((m) => m as never)))
      .children(
        variant === "area"
          ? [
              fill === "gradient"
                ? h.defs.children(
                    h
                      .el("linearGradient")
                      .attrs({ id: fillId, x1: "0", x2: "0", y1: "0", y2: "1" })
                      .children(
                        h.el("stop").attrs({ offset: "0", "stop-color": color, "stop-opacity": String(fillOpacity) }),
                        h.el("stop").attrs({ offset: "1", "stop-color": color, "stop-opacity": "0" })
                      )
                  )
                : "",
              h.path.key("area").attrs({
                d: "",
                fill: fill === "gradient" ? `url(#${fillId})` : color,
                "fill-opacity": String(fill === "gradient" ? 1 : fillOpacity),
                "data-sparkline-area": ""
              })
            ]
          : "",
        h.path.key("line").attrs({
          d: "",
          fill: "none",
          pathLength: "1",
          stroke: color,
          ...(variant === "line" ? { "stroke-dasharray": "1" } : {}),
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "stroke-width": String(strokeWidth),
          "data-sparkline-line": ""
        })
      ),
    showHighlight && hoverIndex !== null && anchor
      ? highlight(h, { layout, hoverIndex, height, stroke: color, strokeWidth, d: linePath, anchor, id: `${gradientId}-clip` })
      : "",
    endDot && hoverIndex === null && last ? dotCircle(h, last.x, last.y, color).key("end-dot") : "",
    overlay
  ]
}

function dotCircle(h: AnyH, x: number, y: number, color: string) {
  return h.circle.attrs({
    "aria-hidden": "true",
    cx: String(x),
    cy: String(y),
    fill: color,
    "pointer-events": "none",
    r: "3",
    stroke: chartCssVars.background,
    "stroke-width": "1.5"
  })
}

interface HoverMarksOptions {
  point: SparklineLayout["points"][number]
  anchor: HoverAnchor
  /** Where the dot rests when the hovered value is missing. */
  fallbackY: number
  spring: SparklineSpringConfig | null
  height: number
  padding: SparklinePadding
  crosshair: SparklineCrosshair
  dot: boolean
  color: string
  gradientId: string
}

/**
 * Crosshair + dot follow the pointer on the same spring as the main charts'
 * tooltip. Only rendered while hovering; the springs start at the first
 * hovered point rather than sliding in.
 */
function hoverMarks(h: AnyH, o: HoverMarksOptions) {
  const { point, anchor, fallbackY, spring, height, padding, crosshair, dot, color, gradientId } = o
  const targetY = Number.isFinite(point.y) ? point.y : fallbackY
  const springing = spring !== null && !reducedMotion()
  const x = springing ? anchor.x : point.x
  const y = springing ? anchor.y : targetY
  const showDot = Number.isFinite(point.y)
  const id = `${gradientId}-crosshair`

  const crosshairEl = crosshair
    ? (() => {
        const g = h.g
          .key("crosshair")
          .attrs({ "aria-hidden": "true", "pointer-events": "none" })
          .style({ transform: `translateX(${x}px)` })
        const body =
          crosshair === "gradient"
            ? [
                h.defs.children(
                  h
                    .el("linearGradient")
                    .attrs({ id, x1: "0", x2: "0", y1: "0", y2: "1" })
                    .children(
                      h.el("stop").attrs({ offset: "0", "stop-color": chartCssVars.crosshair, "stop-opacity": "0" }),
                      h.el("stop").attrs({ offset: "0.5", "stop-color": chartCssVars.crosshair, "stop-opacity": "1" }),
                      h.el("stop").attrs({ offset: "1", "stop-color": chartCssVars.crosshair, "stop-opacity": "0" })
                    )
                ),
                // Gradient strokes need a non-zero bbox width, so draw a 1px rect.
                h.rect.attrs({ fill: `url(#${id})`, height: String(height), width: "1", x: "-0.5", y: "0" })
              ]
            : h.line.attrs({
                stroke: chartCssVars.crosshair,
                ...(crosshair === "dashed" ? { "stroke-dasharray": "2 2" } : {}),
                "stroke-width": "1",
                x1: "0",
                x2: "0",
                y1: String(padding.top / 2),
                y2: String(height - padding.bottom / 2)
              })
        const withBody = g.children(body)
        return springing
          ? withBody.onMount(
              CrosshairSpringMount({ x: point.x, stiffness: spring.stiffness, damping: spring.damping }).pipe(
                Mount.map((m) => m as never)
              )
            )
          : withBody
      })()
    : ""

  const dotEl =
    dot && showDot
      ? (() => {
          const c = dotCircle(h, x, y, color).key("hover-dot")
          return springing
            ? c.onMount(
                springTo({
                  tracks: [
                    { kind: "attr", name: "cx", target: point.x, ...spring },
                    { kind: "attr", name: "cy", target: targetY, ...spring }
                  ]
                })
              )
            : c
        })()
      : ""

  return [crosshairEl, dotEl]
}

/**
 * Re-strokes the series path clipped to a band from the previous to the next
 * point; the band springs as the hovered index moves. Only rendered while
 * hovering.
 */
function highlight(
  h: AnyH,
  o: {
    layout: SparklineLayout
    hoverIndex: number
    height: number
    stroke: string
    strokeWidth: number
    d: string
    anchor: HoverAnchor
    id: string
  }
) {
  const { layout, hoverIndex, height, stroke, strokeWidth, d, anchor, id } = o
  const { points } = layout
  const start = points[Math.max(0, hoverIndex - 1)]?.x ?? 0
  const end = points[Math.min(points.length - 1, hoverIndex + 1)]?.x ?? 0
  return h.g.key("highlight").attrs({ "aria-hidden": "true", "pointer-events": "none" }).children(
    h.defs.children(
      h.clipPath.attr("id", id).children(
        // Bleed by strokeWidth so strokes at the min/max keep full width.
        h.rect
          .attrs({
            height: String(height + strokeWidth * 2),
            width: String(anchor.end - anchor.start),
            x: String(anchor.start),
            y: String(-strokeWidth)
          })
          .onMount(
            springTo({
              tracks: [
                { kind: "attr", name: "x", target: start, ...HIGHLIGHT_SPRING },
                { kind: "attr", name: "width", target: end - start, ...HIGHLIGHT_SPRING }
              ]
            })
          )
      )
    ),
    motionEl(
      h.path.attrs({
        "clip-path": `url(#${id})`,
        d,
        fill: "none",
        opacity: "0",
        stroke,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "stroke-width": String(strokeWidth)
      }),
      { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4, ease: "easeInOut" } }
    )
  )
}

// -----------------------------------------------------------------------------
// Public components
// -----------------------------------------------------------------------------

function sparkline<T>(h: AnyH, variant: Variant, props: SparklineBaseProps<T>) {
  const spec: SparklineSpec = { variant, props, id: props.key }
  return SparklineChart(h, {
    key: props.key,
    props: { spec },
    onEmit: {
      HoverChanged: ({ index }: { index: number | null }) =>
        props.onHoverChange?.(index, index === null ? null : (props.data[index] ?? null))
    }
  } as never)
}

/** Tiny line chart: one path, no axes, minimal hover crosshair + dot. */
export const LineSparkline = <T>(h: AnyH, props: LineSparklineProps<T>) => sparkline(h, "line", props)
/** Tiny area chart: line over a gradient or solid fill. */
export const AreaSparkline = <T>(h: AnyH, props: AreaSparklineProps<T>) => sparkline(h, "area", props)
/** Tiny bar chart: all bars drawn as a single path. */
export const BarSparkline = <T>(h: AnyH, props: BarSparklineProps<T>) => sparkline(h, "bar", props)

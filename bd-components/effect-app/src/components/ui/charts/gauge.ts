import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { reducedMotion, type Transition } from "@/lib/motion"
import { cn } from "@/lib/utils"
import type { AnyH, ChartChild } from "./chart-context"
import { flat } from "./chart-keys"
import { parentSize } from "./chart-parent-size"
import { type ChartStatFlowFormat, defaultChartStatFlowFormat } from "./chart-stat-flow"
import {
  type GaugeLabelAlign,
  GaugeLabelLayout,
  type GaugeLabelPlacement,
  GaugeLabelShell
} from "./gauge-label-layout"
import {
  type ComputedNotch,
  collectGaugeDefsElements,
  createNotchPath,
  DEFAULT_ACTIVE_FILL_OPACITY,
  DEFAULT_ACTIVE_GRADIENT,
  DEFAULT_INACTIVE_FILL_OPACITY,
  DEFAULT_LINEAR_GAUGE_HEIGHT,
  interpolateGaugeHex,
  resolveGaugeActiveFill,
  resolveGaugeBgFill
} from "./notch-gauge-shared"
import { PieCenterShell } from "./pie-center-shell"
import { radarEnter } from "./radar-motion"
import { anchor } from "./radial-motion"

const DEFAULT_NOTCH_ENTER_TRANSITION: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 20
}

export type GaugeOrientation = "arc" | "linear"

export interface GaugeProps {
  /** Unique across the page: the gauge is a stateful component. */
  key: string
  /** Arc (default) or horizontal linear notch track */
  orientation?: GaugeOrientation | undefined
  /** Fill level 0-100 */
  value: number
  /** Number of notches */
  totalNotches?: number | undefined
  /** Percentage of the track reserved for gaps between notches */
  spacing?: number | undefined
  notchCornerRadius?: number | undefined
  /** `true` = rectangular notches; `false` = tapered toward center / midline */
  uniformWidth?: boolean | undefined
  startAngle?: number | undefined
  endAngle?: number | undefined
  useGradient?: boolean | undefined
  activeGradient?: readonly [string, string] | undefined
  inactiveGradient?: readonly [string, string] | undefined
  /** Center statistic: omit to hide the label block */
  centerValue?: number | undefined
  defaultLabel?: string | undefined
  prefix?: string | undefined
  suffix?: string | undefined
  formatOptions?: ChartStatFlowFormat | undefined
  /** Label position for `orientation="linear"`. Arc gauges always overlay center. */
  labelPlacement?: GaugeLabelPlacement | undefined
  /** Cross-axis alignment (start / center / end), same model as chart legend */
  labelAlign?: GaugeLabelAlign | undefined
  inactiveFill?: string | undefined
  activeFill?: string | undefined
  inactiveFillOpacity?: number | undefined
  activeFillOpacity?: number | undefined
  /** Defs children (gradients, patterns): `ChartDefs((h) => PatternLines(h, ...))` */
  children?: ReadonlyArray<ChartChild | null | undefined | false> | undefined
  className?: string | undefined
  width?: number | undefined
  height?: number | undefined
  minWidth?: number | undefined
  notchLengthPercent?: number | undefined
  /** Linear only: notch width as % of each slot (default 80) */
  notchWidthPercent?: number | undefined
  /** Linear only: bar thickness in px when responsive (default 24) */
  linearHeight?: number | undefined
  enterTransition?: Transition | undefined
  enterStaggerScale?: number | undefined
  /** Studio-only: static paths while scrubbing geometry controls */
  geometryScrubbing?: boolean | undefined
}

interface GaugeInnerProps extends Omit<GaugeProps, "className" | "minWidth"> {
  width: number
  height: number
}

const GaugeMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number }
})

function notchSvg(
  h: AnyH,
  options: {
    id: string
    notches: ComputedNotch[]
    width: number
    height: number
    notchCornerRadius: number
    cornerDepth: number
    geometryScrubbing: boolean
    notchTransition: Transition
    stagger: number
    defsChildren: ChartChild[]
    useThemePaletteGradient: boolean
    themeActiveGradientId: string
    resolvedInactiveFillOpacity: number
    resolvedActiveFillOpacity: number
    resolveBgFill: (index: number) => string
    resolveActiveFill: (notch: ComputedNotch) => string
  }
) {
  const {
    id,
    notches,
    width,
    height,
    notchCornerRadius,
    cornerDepth,
    geometryScrubbing,
    notchTransition,
    stagger,
    defsChildren,
    useThemePaletteGradient,
    themeActiveGradientId,
    resolvedInactiveFillOpacity,
    resolvedActiveFillOpacity,
    resolveBgFill,
    resolveActiveFill
  } = options

  const stop = (offset: string, color: string) => h.stop.attrs({ offset, "stop-color": color })

  // A notch enters from `scale(0)` / `opacity: 0` (motion.path initial/animate).
  const notchPath = (slot: string, notch: ComputedNotch, fill: string, fillOpacity: number, delay: number) => {
    const d = createNotchPath(notch.points, notchCornerRadius, cornerDepth)
    if (geometryScrubbing) {
      return h.path.key(`${slot}-${notch.index}`).attrs({ d, fill, "fill-opacity": String(fillOpacity) })
    }
    const initial = anchor(`${id}:${slot}:${notch.index}`, () => ({ opacity: 0, scale: 0 }))
    return h.path
      .key(`${slot}-${notch.index}`)
      .attrs({ d, fill, "fill-opacity": String(fillOpacity) })
      .style({
        opacity: String(initial.opacity),
        transform: `scale(${initial.scale})`,
        transformOrigin: "50% 50%",
        transformBox: "fill-box"
      } as never)
      .onMount(
        radarEnter({
          initial,
          animate: { opacity: 1, scale: 1 },
          transition: { ...notchTransition, delay }
        })
      )
  }

  return h.svg
    .attrs({
      "aria-hidden": "true",
      class: "block w-full overflow-visible",
      height: String(height),
      viewBox: `0 0 ${width} ${height}`,
      width: String(width)
    })
    .children(
      defsChildren.length > 0 || useThemePaletteGradient
        ? h.defs.children(
            useThemePaletteGradient
              ? h.linearGradient
                  .attrs({ id: themeActiveGradientId, x1: "0%", x2: "100%", y1: "0%", y2: "0%" })
                  .children(stop("0%", "var(--chart-1)"), stop("100%", "var(--chart-5)"))
              : null,
            defsChildren.flatMap((child, i) => flat(child.render?.(h, undefined as never, i)))
          )
        : null,
      notches.map((notch) =>
        notchPath("bg", notch, resolveBgFill(notch.index), resolvedInactiveFillOpacity, notch.index * 0.015 * stagger)
      ),
      notches
        .filter((n) => n.isActive)
        .map((notch) =>
          notchPath(
            "active",
            notch,
            resolveActiveFill(notch),
            resolvedActiveFillOpacity,
            (0.3 + notch.index * 0.02) * stagger
          )
        )
    )
}

function fillState(h: AnyH, props: GaugeInnerProps) {
  const {
    useGradient = false,
    activeGradient,
    inactiveGradient,
    inactiveFill,
    activeFill,
    inactiveFillOpacity,
    activeFillOpacity,
    children,
    totalNotches = 40
  } = props

  const themeActiveGradientId = `gauge-theme-active-${String(h.id("gauge", props.key)).replace(/[^a-zA-Z0-9_-]/g, "")}`
  const defsChildren = collectGaugeDefsElements(children)

  const hasCustomInactive = inactiveFill !== undefined && inactiveFill.length > 0
  const hasCustomActive = activeFill !== undefined && activeFill.length > 0

  const activeGrad0 = activeGradient?.[0] ?? DEFAULT_ACTIVE_GRADIENT[0]
  const activeGrad1 = activeGradient?.[1] ?? DEFAULT_ACTIVE_GRADIENT[1]
  const inactiveGrad0 = inactiveGradient?.[0] ?? activeGrad0
  const inactiveGrad1 = inactiveGradient?.[1] ?? activeGrad1
  const useThemePaletteGradient = useGradient && activeGradient === undefined

  return {
    themeActiveGradientId,
    defsChildren,
    hasCustomInactive,
    hasCustomActive,
    activeGrad0,
    activeGrad1,
    inactiveGrad0,
    inactiveGrad1,
    useThemePaletteGradient,
    resolvedActiveFillOpacity: activeFillOpacity ?? DEFAULT_ACTIVE_FILL_OPACITY,
    resolvedInactiveFillOpacity: inactiveFillOpacity ?? DEFAULT_INACTIVE_FILL_OPACITY,
    totalNotches
  }
}

type FillState = ReturnType<typeof fillState>

function resolvers(props: GaugeInnerProps, state: FillState, linearMode: boolean) {
  const { totalNotches = 40, useGradient = false, inactiveFill, activeFill } = props
  const resolveBgFill = (notchIndex: number) =>
    resolveGaugeBgFill({
      notchIndex,
      totalNotches,
      hasCustomInactive: state.hasCustomInactive,
      ...(inactiveFill === undefined ? {} : { inactiveFill }),
      useThemePaletteGradient: state.useThemePaletteGradient,
      useGradient,
      inactiveGrad0: state.inactiveGrad0,
      inactiveGrad1: state.inactiveGrad1,
      arcTrackFill: "var(--border)",
      linearTrackFill: "var(--chart-background, var(--muted))",
      linearMode
    })
  const resolveActiveFill = (notch: ComputedNotch) =>
    resolveGaugeActiveFill({
      notch,
      hasCustomActive: state.hasCustomActive,
      ...(activeFill === undefined ? {} : { activeFill }),
      useThemePaletteGradient: state.useThemePaletteGradient,
      themeActiveGradientId: state.themeActiveGradientId,
      useGradient,
      activeFillSolid: "var(--chart-1)"
    })
  return { resolveBgFill, resolveActiveFill }
}

const gradientColorOf = (props: GaugeInnerProps, state: FillState, i: number) => {
  const total = props.totalNotches ?? 40
  const denom = total > 1 ? total - 1 : 1
  return props.useGradient && !state.useThemePaletteGradient
    ? interpolateGaugeHex(state.activeGrad0, state.activeGrad1, i / denom)
    : "var(--chart-1)"
}

function gaugeArcInner(h: AnyH, props: GaugeInnerProps) {
  const {
    value,
    totalNotches = 40,
    spacing = 25,
    notchCornerRadius = 0,
    uniformWidth = false,
    width,
    height,
    startAngle = 135,
    endAngle = 405,
    centerValue,
    defaultLabel = "Total",
    prefix,
    suffix,
    formatOptions = defaultChartStatFlowFormat,
    notchLengthPercent = 100,
    enterTransition,
    enterStaggerScale = 1
  } = props

  const state = fillState(h, props)
  const notchTransition: Transition = reducedMotion()
    ? { duration: 0 }
    : (enterTransition ?? DEFAULT_NOTCH_ENTER_TRANSITION)
  const stagger = Math.max(0.25, Math.min(2.5, enterStaggerScale))

  const size = Math.min(width, height)
  const centerX = width / 2
  const centerY = height / 2
  const outerRadius = size * 0.42
  const innerRadiusBase = size * 0.28
  const defaultRadialDepth = outerRadius - innerRadiusBase
  const depthFactor = Math.min(100, Math.max(5, notchLengthPercent)) / 100
  const notchLength = defaultRadialDepth * depthFactor
  const innerRadius = outerRadius - notchLength

  const activeNotches = Math.round((value / 100) * totalNotches)
  const totalAngle = endAngle - startAngle
  const availableAngle = totalAngle * (1 - spacing / 100)
  const notchAngle = totalNotches > 0 ? availableAngle / totalNotches : 0
  const gapDen = totalNotches - 1 > 0 ? totalNotches - 1 : 1
  const gapAngle = (totalAngle * (spacing / 100)) / gapDen

  const notches: ComputedNotch[] = Array.from({ length: totalNotches }, (_, i) => {
    const angle = startAngle + i * (notchAngle + gapAngle) + notchAngle / 2
    const radians = (angle * Math.PI) / 180
    const arcNotchWidth = notchAngle * 0.8
    const halfWidth = (arcNotchWidth * Math.PI) / 180 / 2

    const x1 = centerX + Math.cos(radians - halfWidth) * outerRadius
    const y1 = centerY + Math.sin(radians - halfWidth) * outerRadius
    const x2 = centerX + Math.cos(radians + halfWidth) * outerRadius
    const y2 = centerY + Math.sin(radians + halfWidth) * outerRadius

    let x3: number
    let y3: number
    let x4: number
    let y4: number

    if (uniformWidth) {
      const perpX = Math.cos(radians)
      const perpY = Math.sin(radians)
      x3 = x2 - perpX * notchLength
      y3 = y2 - perpY * notchLength
      x4 = x1 - perpX * notchLength
      y4 = y1 - perpY * notchLength
    } else {
      x3 = centerX + Math.cos(radians + halfWidth) * innerRadius
      y3 = centerY + Math.sin(radians + halfWidth) * innerRadius
      x4 = centerX + Math.cos(radians - halfWidth) * innerRadius
      y4 = centerY + Math.sin(radians - halfWidth) * innerRadius
    }

    return {
      index: i,
      points: { x1, y1, x2, y2, x3, y3, x4, y4 },
      isActive: i < activeNotches,
      gradientColor: gradientColorOf(props, state, i),
      xCenter: centerX,
      yCenter: centerY
    }
  })

  const { resolveBgFill, resolveActiveFill } = resolvers(props, state, false)
  const showCenter = centerValue != null

  return h.div
    .attr("class", "relative w-full")
    .style({ height: `${height}px`, width: `${width}px` })
    .children(
      notchSvg(h, {
        id: h.id("gauge", props.key),
        notches,
        width,
        height,
        notchCornerRadius,
        cornerDepth: notchLength,
        geometryScrubbing: false,
        notchTransition,
        stagger,
        defsChildren: state.defsChildren,
        useThemePaletteGradient: state.useThemePaletteGradient,
        themeActiveGradientId: state.themeActiveGradientId,
        resolvedInactiveFillOpacity: state.resolvedInactiveFillOpacity,
        resolvedActiveFillOpacity: state.resolvedActiveFillOpacity,
        resolveBgFill,
        resolveActiveFill
      }),
      showCenter
        ? h.div
            .key("center")
            .attr("class", "pointer-events-none absolute inset-0 flex flex-col items-center justify-center")
            .style({ paddingTop: `${size * 0.08}px` })
            .children(
              PieCenterShell(h, {
                key: `${props.key}-center`,
                centerValue: centerValue as number,
                contextSize: size,
                defaultLabel,
                formatOptions,
                innerRadiusPx: Math.max(size * 0.2, 52),
                prefix,
                suffix
              })
            )
        : null
    )
}

function gaugeLinearInner(h: AnyH, props: GaugeInnerProps) {
  const {
    value,
    totalNotches = 40,
    spacing = 25,
    notchCornerRadius = 0,
    uniformWidth = true,
    width,
    height,
    centerValue,
    defaultLabel = "Total",
    prefix,
    suffix,
    formatOptions = defaultChartStatFlowFormat,
    labelPlacement = "top",
    labelAlign = "start",
    notchLengthPercent = 100,
    notchWidthPercent = 80,
    enterTransition,
    enterStaggerScale = 1,
    geometryScrubbing = false
  } = props

  const state = fillState(h, props)
  const notchTransition: Transition = reducedMotion()
    ? { duration: 0 }
    : (enterTransition ?? DEFAULT_NOTCH_ENTER_TRANSITION)
  const stagger = Math.max(0.25, Math.min(2.5, enterStaggerScale))

  const centerY = height / 2
  const depthFactor = Math.min(100, Math.max(5, notchLengthPercent)) / 100
  const outerOffset = (height / 2) * depthFactor
  const taperRatio = 28 / 42
  const innerOffset = uniformWidth ? outerOffset : outerOffset * taperRatio
  const notchDepth = uniformWidth ? outerOffset * 2 : outerOffset - innerOffset
  const cornerVerticalDepth = uniformWidth ? notchDepth : outerOffset * 2
  const widthFactor = Math.min(100, Math.max(10, notchWidthPercent)) / 100

  const activeNotches = Math.round((value / 100) * totalNotches)
  const availableWidth = width * (1 - spacing / 100)
  const slotWidth = totalNotches > 0 ? availableWidth / totalNotches : 0
  const gapDen = totalNotches - 1 > 0 ? totalNotches - 1 : 1
  const gapWidth = (width * (spacing / 100)) / gapDen

  const notches: ComputedNotch[] = Array.from({ length: totalNotches }, (_, i) => {
    const xCenter = i * (slotWidth + gapWidth) + slotWidth / 2
    const halfWidth = (slotWidth * widthFactor) / 2

    let x1: number
    let y1: number
    let x2: number
    let y2: number
    let x3: number
    let y3: number
    let x4: number
    let y4: number

    if (uniformWidth) {
      const halfHeight = notchDepth / 2
      x1 = xCenter - halfWidth
      y1 = centerY - halfHeight
      x2 = xCenter + halfWidth
      y2 = centerY - halfHeight
      x3 = xCenter + halfWidth
      y3 = centerY + halfHeight
      x4 = xCenter - halfWidth
      y4 = centerY + halfHeight
    } else {
      x1 = xCenter - halfWidth
      y1 = centerY - outerOffset
      x2 = xCenter + halfWidth
      y2 = centerY - outerOffset
      const innerHalfWidth = halfWidth * (innerOffset / outerOffset)
      x3 = xCenter + innerHalfWidth
      y3 = centerY + outerOffset
      x4 = xCenter - innerHalfWidth
      y4 = centerY + outerOffset
    }

    return {
      index: i,
      points: { x1, y1, x2, y2, x3, y3, x4, y4 },
      isActive: i < activeNotches,
      gradientColor: gradientColorOf(props, state, i),
      xCenter,
      yCenter: centerY
    }
  })

  const { resolveBgFill, resolveActiveFill } = resolvers(props, state, true)

  const label =
    centerValue == null
      ? null
      : GaugeLabelShell(h, {
          key: `${props.key}-label`,
          align: labelAlign,
          centerValue,
          defaultLabel,
          formatOptions,
          prefix,
          suffix
        })

  const track = h.div
    .attr("class", "relative w-full")
    .style({ height: `${height}px`, width: `${width}px` })
    .children(
      notchSvg(h, {
        id: h.id("gauge", props.key),
        notches,
        width,
        height,
        notchCornerRadius,
        cornerDepth: cornerVerticalDepth,
        geometryScrubbing,
        notchTransition,
        stagger,
        defsChildren: state.defsChildren,
        useThemePaletteGradient: state.useThemePaletteGradient,
        themeActiveGradientId: state.themeActiveGradientId,
        resolvedInactiveFillOpacity: state.resolvedInactiveFillOpacity,
        resolvedActiveFillOpacity: state.resolvedActiveFillOpacity,
        resolveBgFill,
        resolveActiveFill
      })
    )

  return GaugeLabelLayout(h, { align: labelAlign, label, placement: labelPlacement, children: track })
}

function gaugeInner(h: AnyH, props: GaugeInnerProps) {
  return props.orientation === "linear" ? gaugeLinearInner(h, props) : gaugeArcInner(h, props)
}

interface ShellSpec {
  readonly props: GaugeProps
}

const Shell = Html.component({
  name: "GaugeShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Schema.Struct({ width: Schema.Number, height: Schema.Number }),
  message: GaugeMessage
}).make({
  init: () => ({ width: 0, height: 0 }),
  update: {
    Resized: ($, { width, height }) => {
      return ($.model.width === width && $.model.height === height ? $.model : $.evolve({ width, height }))
    }
  },
  view: (h, model) => {
    const {
      width: widthProp,
      height: heightProp,
      className,
      minWidth,
      orientation = "arc",
      linearHeight,
      ...props
    } = (h.props.spec as ShellSpec).props
    const isLinear = orientation === "linear"
    const resolvedMinWidth = minWidth ?? (isLinear ? 200 : 300)
    const resolvedLinearHeight = linearHeight ?? DEFAULT_LINEAR_GAUGE_HEIGHT
    const onSize = (size: { width: number; height: number }) =>
      GaugeMessage.Resized({ width: size.width, height: size.height })

    if (isLinear) {
      if (widthProp != null) {
        return h.div
          .attr("class", cn("relative w-full max-w-full", className))
          .style({ width: `${widthProp}px` })
          .children(
            gaugeInner(h, { ...props, height: heightProp ?? resolvedLinearHeight, orientation: "linear", width: widthProp })
          )
      }
      return h.div.attr("class", cn("relative w-full min-w-0 max-w-full", className)).children(
        h.div
          .attr("class", "w-full min-w-0")
          .style({ height: `${resolvedLinearHeight}px`, minWidth: `${resolvedMinWidth}px` })
          .children(
            parentSize(h, {
              debounceTime: 10,
              onSize,
              children:
                model.width > 0
                  ? gaugeInner(h, {
                      ...props,
                      height: resolvedLinearHeight,
                      orientation: "linear",
                      width: model.width
                    })
                  : null
            })
          )
      )
    }

    if (widthProp != null && heightProp != null) {
      return h.div
        .attr("class", cn("relative inline-flex max-w-full", className))
        .children(gaugeInner(h, { ...props, height: heightProp, orientation: "arc", width: widthProp }))
    }

    return h.div
      .attr("class", cn("relative w-full max-w-full", className))
      .style({ minWidth: `${resolvedMinWidth}px` })
      .children(
        h.div.attr("class", "mx-auto aspect-[21/16] w-full max-w-[35rem]").children(
          parentSize(h, {
            debounceTime: 10,
            onSize,
            children:
              model.width > 0 && model.height > 0
                ? gaugeInner(h, { ...props, height: model.height, orientation: "arc", width: model.width })
                : null
          })
        )
      )
  }
})

/**
 * `Gauge(h, { key, value, centerValue?, orientation?, ... })`: a notched arc or
 * linear gauge. Gradient/pattern defs go in `children` (`ChartDefs(...)`).
 */
export function Gauge(h: AnyH, props: GaugeProps) {
  return (Shell as any)(h, { key: props.key, props: { spec: { props } } })
}

export default Gauge

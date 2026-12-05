import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { geoMercator, geoPath } from "d3-geo"
import type { FeatureCollection, GeoJSON, Geometry } from "geojson"
import type { Transition } from "@/lib/motion"
import { reactTaskCommand } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import type { AnyH, Margin } from "../chart-context"
import { flat } from "../chart-keys"
import { parentSize } from "../chart-parent-size"
import { DelayedTooltipMount } from "../delayed-tooltip-mount"
import {
  type ChoroplethChild,
  type ChoroplethCtx,
  type ChoroplethFeature,
  type ChoroplethFeatureProperties,
  type ChoroplethMsg,
  type ChoroplethTooltipData,
  ChoroplethProvider,
  type TransformMatrix
} from "./choropleth-context"
import { ChoroplethZoomMount, identityMatrix, matrixToString } from "./choropleth-zoom"

export interface ChoroplethChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** GeoJSON FeatureCollection data */
  data: FeatureCollection<Geometry, ChoroplethFeatureProperties>
  /** Chart margins */
  margin?: Partial<Margin> | undefined
  /** Animation duration in milliseconds. Default: 800 */
  animationDuration?: number | undefined
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition?: Transition | undefined
  /** Signature of motion URL state: triggers enter replay when it changes. */
  revealSignature?: string | undefined
  /** Aspect ratio as "width / height". Default: "16 / 9" */
  aspectRatio?: string | undefined
  /** Projection scale. If not provided, auto-calculated based on width */
  scale?: number | undefined
  /** Center coordinates [longitude, latitude]. Default: [0, 20] */
  center?: [number, number] | undefined
  /** Translate offset [x, y]. If not provided, auto-calculated to center */
  translate?: [number, number] | undefined
  /** Enable zoom and pan. Default: false */
  zoomEnabled?: boolean | undefined
  /** Minimum zoom scale. Default: 0.5 */
  zoomMin?: number | undefined
  /** Maximum zoom scale. Default: 4 */
  zoomMax?: number | undefined
  /** Initial zoom transform */
  initialZoom?: TransformMatrix | undefined
  /** Additional class name for the container */
  className?: string | undefined
  /** Child components (ChoroplethFeature, ChoroplethGraticule, ChoroplethTooltip) */
  children: ReadonlyArray<ChoroplethChild | null | undefined | false>
}

const DEFAULT_MARGIN: Margin = { top: 0, right: 0, bottom: 0, left: 0 }

interface ChoroplethSpec {
  id: string
  data: FeatureCollection<Geometry, ChoroplethFeatureProperties>
  margin: Margin
  animationDuration: number
  enterTransition: Transition | undefined
  revealSignature: string
  aspectRatio: string
  scale: number | undefined
  center: [number, number]
  translate: [number, number] | undefined
  zoomEnabled: boolean
  zoomMin: number
  zoomMax: number
  initialZoom: TransformMatrix
  className: string
  children: ReadonlyArray<ChoroplethChild | null | undefined | false>
}

// -----------------------------------------------------------------------------
// Geometry: visx `<Mercator>` over d3-geo
// -----------------------------------------------------------------------------

interface Geometries {
  projection: ReturnType<typeof geoMercator>
  path: ReturnType<typeof geoPath>
  featurePaths: (string | null)[]
}

// The paths depend on the data and the projection only: keep the last result per data.
const geometryCache = new WeakMap<object, { key: string; value: Geometries }>()

function geometriesFor(
  data: FeatureCollection<Geometry, ChoroplethFeatureProperties>,
  projectionKey: string,
  scale: number,
  translate: [number, number],
  center: [number, number]
): Geometries {
  const cached = geometryCache.get(data)
  if (cached && cached.key === projectionKey) return cached.value
  // `Projection` applies `scale`, `translate` and `center` when set.
  const projection = geoMercator()
  if (scale) projection.scale(scale)
  projection.translate(translate)
  projection.center(center)
  const path = geoPath().projection(projection)
  const value: Geometries = {
    projection,
    path,
    featurePaths: data.features.map((feature) => path(feature) ?? null)
  }
  geometryCache.set(data, { key: projectionKey, value })
  return value
}

// -----------------------------------------------------------------------------
// Messages and model
// -----------------------------------------------------------------------------

const ChoroplethMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  /** `animationDuration` / `revealSignature` changed (React derives this during render). */
  InputsChanged: { animationDuration: Schema.Number, revealSignature: Schema.String },
  /** `animationDuration` passed since the last reveal. */
  Loaded: {},
  /** The enter layer of `epoch` reached progress 1. */
  EnterCompleted: { epoch: Schema.Number },
  /** The pointer entered a feature or left a feature or the svg: applied a task later (`HoverApplied`), as React renders it. */
  FeatureEntered: { index: Schema.Number, x: Schema.Number, y: Schema.Number },
  FeatureLeft: {},
  /** The pointer left the svg. */
  SvgLeft: {},
  HoverApplied: { hover: Schema.NullOr(Schema.Struct({ index: Schema.Number, x: Schema.Number, y: Schema.Number })) },
  /** The delayed tooltip data changed (`"null"` hides). */
  TooltipDisplay: { tip: Schema.String },
  ZoomChanged: { matrix: Schema.Any, dragging: Schema.Boolean }
})
type ChoroplethMessage = typeof ChoroplethMessage.Type

const HoverTask = reactTaskCommand(
  "ChoroplethHoverTask",
  { hover: Schema.NullOr(Schema.Struct({ index: Schema.Number, x: Schema.Number, y: Schema.Number })) },
  ({ hover }) => ChoroplethMessage.HoverApplied({ hover })
)

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  isLoaded: Schema.Boolean,
  revealEpoch: Schema.Number,
  enterEpoch: Schema.Number,
  prevDuration: Schema.Number,
  prevSignature: Schema.String,
  hover: Schema.Any,
  tipDisplay: Schema.Any,
  tipLast: Schema.Any,
  zoomMatrix: Schema.Any,
  dragging: Schema.Boolean
})
type Model = typeof Model.Type

interface HoverPoint {
  index: number
  x: number
  y: number
}

// -----------------------------------------------------------------------------
// The clock: the reveal timer
// -----------------------------------------------------------------------------

/**
 * `ChoroplethChartInner`'s effect: after `animationDuration` the reveal is
 * loaded (the timer restarts when the duration or signature changes). It
 * reports those inputs too, as React notices a change during render.
 */
const ClockMount = Mount.makeStream(
  "ChoroplethClock",
  { args: { duration: Schema.Number, signature: Schema.String } },
  (_node: Element, args: { duration: number; signature: string }, changes) =>
    Stream.callback<ChoroplethMessage>(
      Effect.fnUntraced(function*(queue) {
        let timer: ReturnType<typeof setTimeout> | undefined
        let sent = ""
        const apply = (a: { duration: number; signature: string }) => {
          const inputs = `${a.duration}|${a.signature}`
          if (inputs === sent) return
          sent = inputs
          Queue.offerUnsafe(
            queue,
            ChoroplethMessage.InputsChanged({ animationDuration: a.duration, revealSignature: a.signature })
          )
          if (timer !== undefined) clearTimeout(timer)
          timer = setTimeout(() => Queue.offerUnsafe(queue, ChoroplethMessage.Loaded()), a.duration)
        }
        apply(args)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearTimeout(timer)))
        yield* Stream.runForEach(changes, (next: { duration: number; signature: string }) => Effect.sync(() => apply(next)))
      })
    )
)

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

export const ChoroplethChartShell = Html.component({
  name: "ChoroplethChartShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Model,
  message: ChoroplethMessage
}).make({
  init: ($) => {
    const spec = $.props.spec as ChoroplethSpec
    return {
      width: 0,
      height: 0,
      isLoaded: false,
      revealEpoch: 1,
      enterEpoch: 0,
      prevDuration: spec.animationDuration,
      prevSignature: spec.revealSignature,
      hover: null,
      tipDisplay: null,
      tipLast: null,
      zoomMatrix: spec.initialZoom,
      dragging: false
    }
  },
  update: {
    Resized: ($, { width, height }) =>
      $.model.width === width && $.model.height === height ? $.model : $.evolve({ width, height }),

    InputsChanged: ($, { animationDuration, revealSignature }) => {
      const model = $.model
      if (model.prevDuration === animationDuration && model.prevSignature === revealSignature) return model
      return $.evolve({
        prevDuration: animationDuration,
        prevSignature: revealSignature,
        revealEpoch: model.revealEpoch + 1,
        isLoaded: false
      })
    },

    Loaded: ($) => $.evolve({ isLoaded: true }),

    EnterCompleted: ($, { epoch }) => $.evolve({ enterEpoch: epoch }),

    FeatureEntered: ($, { index, x, y }) => $.run(HoverTask.make({ hover: { index, x, y } })),

    FeatureLeft: ($) => $.run(HoverTask.make({ hover: null })),

    SvgLeft: ($) => $.run(HoverTask.make({ hover: null })),

    HoverApplied: ($, { hover }) =>
      hover === null
        ? $.model.hover === null ? $.model : $.evolve({ hover: null })
        : $.evolve({ hover: hover satisfies HoverPoint }),

    TooltipDisplay: ($, { tip }) => {
      if (tip === "null") return $.model.tipDisplay === null ? $.model : $.evolve({ tipDisplay: null })
      const data = JSON.parse(tip) as HoverPoint
      return $.evolve({ tipDisplay: data, tipLast: data })
    },

    ZoomChanged: ($, { matrix, dragging }) => $.evolve({ zoomMatrix: matrix, dragging })
  },

  view: (h, model) => {
    const spec = h.props.spec as ChoroplethSpec
    return h.div
      .attr("class", cn("relative w-full", spec.className))
      .style({ aspectRatio: spec.aspectRatio })
      .children(
        parentSize(h, {
          debounceTime: 10,
          onSize: (size) => ChoroplethMessage.Resized({ width: size.width, height: size.height }),
          children: model.width > 0 && model.height > 0 ? chartInner(h, spec, model) : null
        })
      )
  }
})

const tipOf = (hover: HoverPoint | null) => (hover ? JSON.stringify({ index: hover.index, x: hover.x, y: hover.y }) : "null")

function chartInner(h: AnyH, spec: ChoroplethSpec, model: Model) {
  const { width, height, margin } = { width: model.width, height: model.height, margin: spec.margin }
  if (width < 10 || height < 10) return null

  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom
  const scale = spec.scale ?? (innerWidth / 630) * 100
  const translate: [number, number] = spec.translate ?? [
    innerWidth / 2 + margin.left,
    innerHeight / 2 + margin.top + 50
  ]
  const projectionKey = JSON.stringify({ scale, translate, center: spec.center })
  const geo = geometriesFor(spec.data, projectionKey, scale, translate, spec.center)
  const { projection, path } = geo

  const features = spec.data.features as ChoroplethFeature[]
  const children = flat(spec.children) as ChoroplethChild[]

  const toTooltipData = (point: HoverPoint | null): ChoroplethTooltipData | null => {
    if (!point) return null
    const feature = features[point.index]
    return feature ? { featureIndex: point.index, x: point.x, y: point.y, feature } : null
  }
  const hover = model.hover as HoverPoint | null
  const zoom = spec.zoomEnabled
    ? { transformMatrix: model.zoomMatrix as TransformMatrix, isDragging: model.dragging }
    : null

  const ctx: ChoroplethCtx = {
    id: h.id("choropleth", spec.id),
    features,
    featureCollection: spec.data,
    featurePaths: geo.featurePaths,
    pathGenerator: (feature: ChoroplethFeature) => path(feature) ?? undefined,
    rawPathGenerator: (g: GeoJSON) => path(g),
    projectPoint: (coords) => {
      const projected = projection(coords)
      return projected ? (projected as [number, number]) : null
    },
    projectionKey,
    width,
    height,
    innerWidth,
    innerHeight,
    margin,
    isLoaded: model.isLoaded,
    animationDuration: spec.animationDuration,
    enterTransition: spec.enterTransition,
    revealEpoch: model.revealEpoch,
    enterComplete: model.enterEpoch === model.revealEpoch,
    hoveredFeatureIndex: hover ? hover.index : null,
    tooltipData: toTooltipData(hover),
    tooltipDisplay: toTooltipData(model.tipDisplay as HoverPoint | null),
    tooltipLast: toTooltipData(model.tipLast as HoverPoint | null),
    zoom,
    msg: ChoroplethMessage as unknown as ChoroplethMsg
  }

  // `ChoroplethProvider`: a child's `render` can call `useChoropleth()`.
  const plot = ChoroplethProvider(ctx, () =>
    children.flatMap((child, i) => (child.render ? flat(child.render(h, ctx, i)) : []))
  )
  const overlays = ChoroplethProvider(ctx, () =>
    children.flatMap((child) => (child.overlay ? flat(child.overlay(h, ctx)) : []))
  )
  const tooltipChild = children.find((child) => child.tooltip)

  const group = h.g.style({ transition: model.dragging && zoom ? "none" : "transform 0.18s ease-out" })
  const zoomGroup = zoom ? group.attr("transform", matrixToString(zoom.transformMatrix)) : group
  const content = tooltipChild?.tooltip
    ? zoomGroup.onMount(
        DelayedTooltipMount({ tip: tipOf(hover), showDelay: 0, hideDelay: tooltipChild.tooltip.hideDelay }).pipe(
          Mount.map(({ tip }) => ChoroplethMessage.TooltipDisplay({ tip }) as never)
        )
      )
    : zoomGroup

  const svg = h.svg
    .attrs({ "aria-hidden": "true", height: String(height), width: String(width) })
    .style({
      contain: "layout style paint",
      cursor: zoom?.isDragging ? "grabbing" : "grab",
      touchAction: "none"
    })
    .on("pointerleave", ChoroplethMessage.SvgLeft() as never)
  const zoomed = spec.zoomEnabled
    ? svg.onMount(
        ChoroplethZoomMount({
          min: spec.zoomMin,
          max: spec.zoomMax,
          width,
          height,
          initial: JSON.stringify(spec.initialZoom),
          renders: JSON.stringify([
            model.isLoaded,
            model.revealEpoch,
            model.enterEpoch,
            model.tipDisplay,
            model.tipLast
          ]),
          hover: JSON.stringify(model.hover)
        }).pipe(Mount.map((report) => ChoroplethMessage.ZoomChanged({ matrix: report.matrix, dragging: report.dragging }) as never))
      )
    : svg

  return h.div
    .attr("class", "relative h-full w-full")
    .onMount(
      ClockMount({ duration: spec.animationDuration, signature: spec.revealSignature }).pipe(Mount.map((m) => m as never))
    )
    .children(zoomed.children(content.children(plot as never)), overlays as never)
}

/**
 * `ChoroplethChart(h, { key, data, children: [ChoroplethGraticule(), ChoroplethFeature({ getFeatureColor }), ChoroplethTooltip()] })`.
 * `data` is a GeoJSON FeatureCollection; the chart projects it with a Mercator
 * projection (`scale`, `center`, `translate`) and, with `zoomEnabled`, zooms
 * with the wheel and pans by dragging.
 */
export function ChoroplethChart(h: AnyH, props: ChoroplethChartProps) {
  const spec: ChoroplethSpec = {
    id: props.key,
    data: props.data,
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    animationDuration: props.animationDuration ?? 800,
    enterTransition: props.enterTransition,
    revealSignature: props.revealSignature ?? "",
    aspectRatio: props.aspectRatio ?? "16 / 9",
    scale: props.scale,
    center: props.center ?? [0, 20],
    translate: props.translate,
    zoomEnabled: props.zoomEnabled ?? false,
    zoomMin: props.zoomMin ?? 0.5,
    zoomMax: props.zoomMax ?? 4,
    initialZoom: props.initialZoom ?? identityMatrix(),
    className: props.className ?? "",
    children: props.children
  }
  return ChoroplethChartShell(h, { key: props.key, props: { spec } } as never)
}

ChoroplethChart.displayName = "ChoroplethChart"

export default ChoroplethChart

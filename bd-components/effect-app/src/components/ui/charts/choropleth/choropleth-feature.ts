import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { geoCentroid } from "d3-geo"
import type { Transition } from "@/lib/motion"
import type { AnyH } from "../chart-context"
import { flat } from "../chart-keys"
import { animateMountProgress } from "../use-mount-progress"
import {
  type ChoroplethChild,
  type ChoroplethCtx,
  type ChoroplethFeature as ChoroplethFeatureType,
  defaultChoroplethColors
} from "./choropleth-context"

export interface ChoroplethFeatureProps {
  fill?: string | undefined
  stroke?: string | undefined
  strokeWidth?: number | undefined
  fadedOpacity?: number | undefined
  getFeatureColor?: ((feature: ChoroplethFeatureType, index: number) => string) | undefined
  /** Pattern definitions (SVG builders) rendered inside `<defs>`. */
  patterns?: unknown
  getFeaturePattern?: ((feature: ChoroplethFeatureType, index: number) => string | null | undefined) | undefined
}

interface FeatureRecord {
  index: number
  path: string
  fill: string
  feature: ChoroplethFeatureType
  centroid: { x: number; y: number } | null
}

const BASE_OPACITY = 0.85

function resolveFeatureFill(
  feature: ChoroplethFeatureType,
  index: number,
  fill: string | undefined,
  getFeatureColor: ChoroplethFeatureProps["getFeatureColor"],
  getFeaturePattern: ChoroplethFeatureProps["getFeaturePattern"]
): string {
  const patternId = getFeaturePattern?.(feature, index)
  if (patternId) return `url(#${patternId})`
  if (fill) return fill
  if (getFeatureColor) return getFeatureColor(feature, index)
  return defaultChoroplethColors[index % defaultChoroplethColors.length] ?? "var(--chart-1)"
}

// Centroids depend on the features and the projection only: keep the last result per feature list.
const centroidCache = new WeakMap<object, { key: string; value: ({ x: number; y: number } | null)[] }>()

function featureCentroids(ctx: ChoroplethCtx): ({ x: number; y: number } | null)[] {
  const key = `${ctx.projectionKey}|${ctx.width}x${ctx.height}`
  const cached = centroidCache.get(ctx.features)
  if (cached && cached.key === key) return cached.value
  const value = ctx.features.map((feature) => {
    try {
      const centroid = geoCentroid(feature)
      if (centroid && !Number.isNaN(centroid[0]) && !Number.isNaN(centroid[1])) {
        const projected = ctx.projectPoint(centroid as [number, number])
        if (projected) {
          const padding = 60
          return {
            x: Math.max(padding, Math.min(ctx.width - padding, projected[0])),
            y: Math.max(padding, Math.min(ctx.height - padding, projected[1]))
          }
        }
      }
    } catch {
      // Some geometries may not have valid centroids
    }
    return null
  })
  centroidCache.set(ctx.features, { key, value })
  return value
}

/** What `EnterFeatureLayer` reports: its enter progress reached 1. */
export interface ChoroplethEnterDone {
  epoch: number
}

/**
 * The enter layer's opacity (`useMountProgress` into `useTransform`): the
 * layer's `opacity` follows the mount progress times the base opacity, and the
 * mount reports when the progress reaches 1 (`useEnterComplete`). The `g` it
 * sits on emits a constant first-paint `opacity`: the mount owns it from then on.
 */
const EnterProgressMount = Mount.makeStream(
  "ChoroplethEnterProgress",
  { args: { epoch: Schema.Number, transition: Schema.String } },
  (node: Element, args: { epoch: number; transition: string }) =>
    Stream.callback<ChoroplethEnterDone>(
      Effect.fnUntraced(function*(queue) {
        const transition = JSON.parse(args.transition) as Transition | null
        const stop = animateMountProgress({
          enterTransition: transition ?? undefined,
          delaySeconds: 0,
          onUpdate: (progress) => node.setAttribute("opacity", String(progress * BASE_OPACITY)),
          onComplete: () => Queue.offerUnsafe(queue, { epoch: args.epoch })
        })
        yield* Effect.addFinalizer(() => Effect.sync(stop))
        yield* Effect.never
      })
    )
)

const featurePath = (
  h: AnyH,
  ctx: ChoroplethCtx,
  record: FeatureRecord,
  key: string,
  stroke: string,
  strokeWidth: number
) =>
  h.path
    .key(key)
    .attrs({
      class: "cursor-pointer",
      d: record.path,
      fill: record.fill,
      stroke,
      "stroke-width": String(strokeWidth)
    })
    .on(
      "pointerenter",
      ctx.msg.FeatureEntered({ index: record.index, x: record.centroid?.x ?? ctx.width / 2, y: record.centroid?.y ?? ctx.height / 2 }) as never
    )
    .on("pointerleave", ctx.msg.FeatureLeft() as never)

/**
 * `StaticFeatureLayer`: the paths at rest. Hovering swaps the one `g` for a
 * dimmed `g` plus the highlighted path (a different tree shape, so React
 * remounts; the keys here do the same).
 */
function staticLayer(
  h: AnyH,
  ctx: ChoroplethCtx,
  records: FeatureRecord[],
  stroke: string,
  strokeWidth: number,
  dimOpacity: number
) {
  const hoveredIndex = ctx.hoveredFeatureIndex
  if (hoveredIndex === null) {
    return h.g
      .key("static-base")
      .attr("opacity", String(BASE_OPACITY))
      .children(records.map((record) => featurePath(h, ctx, record, `base-${record.index}`, stroke, strokeWidth)))
  }
  const highlighted = records.find((record) => record.index === hoveredIndex)
  return [
    h.g
      .key("static-dim")
      .attr("opacity", String(dimOpacity))
      .style({ transition: "opacity 0.18s ease-out" })
      .children(
        records
          .filter((record) => record.index !== hoveredIndex)
          .map((record) => featurePath(h, ctx, record, `base-${record.index}`, stroke, strokeWidth))
      ),
    highlighted
      ? featurePath(h, ctx, highlighted, `highlight-${highlighted.index}`, stroke, strokeWidth)
          .attr("opacity", "1")
          .style({ transition: "opacity 0.18s ease-out" })
      : null
  ]
}

/** `EnterFeatureLayer`: the paths fading in with the enter transition. */
function enterLayer(h: AnyH, ctx: ChoroplethCtx, records: FeatureRecord[], stroke: string, strokeWidth: number) {
  return h.g
    .key(`enter-${ctx.revealEpoch}`)
    .attr("opacity", "0")
    .onMount(
      EnterProgressMount({
        epoch: ctx.revealEpoch,
        transition: JSON.stringify(ctx.enterTransition ?? null)
      }).pipe(Mount.map((done) => ctx.msg.EnterCompleted(done) as never))
    )
    .children(records.map((record) => featurePath(h, ctx, record, `enter-${record.index}`, stroke, strokeWidth)))
}

/**
 * `ChoroplethFeature({ getFeatureColor?, fill?, stroke?, fadedOpacity?, patterns?, getFeaturePattern? })`:
 * the filled regions, with the enter fade and the hover dimming.
 */
export function ChoroplethFeature({
  fill,
  stroke = "var(--background)",
  strokeWidth = 0.5,
  fadedOpacity = 0.4,
  getFeatureColor,
  patterns,
  getFeaturePattern
}: ChoroplethFeatureProps = {}): ChoroplethChild {
  return {
    kind: "ChoroplethFeature",
    render: (h, ctx) => {
      const centroids = featureCentroids(ctx)
      const records: FeatureRecord[] = []
      for (let index = 0; index < ctx.features.length; index++) {
        const feature = ctx.features[index]
        if (!feature) continue
        const path = ctx.featurePaths[index] ?? ctx.pathGenerator(feature)
        if (!path) continue
        records.push({
          index,
          path,
          fill: resolveFeatureFill(feature, index, fill, getFeatureColor, getFeaturePattern),
          feature,
          centroid: centroids[index] ?? null
        })
      }
      const layer =
        ctx.isLoaded || ctx.enterComplete
          ? staticLayer(h, ctx, records, stroke, strokeWidth, fadedOpacity)
          : enterLayer(h, ctx, records, stroke, strokeWidth)
      return h.g
        .attr("class", "choropleth-features")
        .children(flat([patterns ? h.defs.key("patterns").children(flat(patterns) as never) : null, layer]) as never)
    }
  }
}

ChoroplethFeature.displayName = "ChoroplethFeature"

export default ChoroplethFeature

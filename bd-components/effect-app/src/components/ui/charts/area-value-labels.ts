import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { AreaProps } from "./area"
import {
  type AreaLabelBox,
  evenlySpacedLabelIndices,
  layoutAreaValueLabels,
  resolveAreaValueLabelCount,
  resolveSharedAreaValueLabelCount
} from "./area-value-label-layout"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars, yScaleFor } from "./chart-context"
import { valueLabelFmt } from "./chart-formatters"
import { keyed } from "./chart-keys"
import { attrsOf } from "./chart-motion"
import { fadeGradientStops, resolveFadeSides, viewportFadeGradientAttrs } from "./fade-edges"

interface Label {
  index: number
  seriesIndex: number
  x: number
  y: number
  text: string
}

function resolveLabels(ctx: ChartCtx, series: AreaProps[]): Label[] {
  const { data, xScale, xAccessor, innerWidth, chartPhase } = ctx
  if (!["revealing", "ready", "exitingReady"].includes(chartPhase)) return []
  const visible = data
    .map((datum, index) => ({ datum, index, x: xScale(xAccessor(datum)) as number }))
    .filter(({ x }) => Number.isFinite(x) && x >= 0 && x <= innerWidth)
  const visibleSeries = series
    .map((area, seriesIndex) => ({
      area,
      seriesIndex,
      points: visible.filter(
        ({ datum }) => typeof datum[area.dataKey] === "number" && Number.isFinite(datum[area.dataKey])
      )
    }))
    .filter(({ area }) => area.showValue)
  const counts = visibleSeries.map(({ area, points }) =>
    resolveAreaValueLabelCount(points.length, innerWidth, area.valueLabelMinCount, area.valueLabelMaxCount)
  )
  const sharedCount = resolveSharedAreaValueLabelCount(counts)
  return visibleSeries.flatMap(({ area, seriesIndex, points }, i) => {
    // Series that resolve to 0 (e.g. `valueLabelMaxCount={0}`) stay hidden;
    // the rest share the smallest non-zero count so labels line up.
    const count = Math.min(sharedCount, counts[i] ?? 0)
    if (count === 0) return []
    const indices = evenlySpacedLabelIndices(points.length, count)
    return indices.flatMap((position) => {
      const point = position == null ? undefined : points[position]
      if (!point) return []
      const { datum, index, x } = point
      const value = datum[area.dataKey] as number
      const scale = yScaleFor(ctx, area.yAxisId)
      const y = scale(value) as number
      if (!Number.isFinite(y)) return []
      return [{ index, seriesIndex, x, y, text: area.valueLabelFormatter?.(value) ?? valueLabelFmt(value) }]
    })
  })
}

/**
 * `useLayoutEffect` of the original: measure each label's box, place the
 * boxes with `layoutAreaValueLabels`, translate the `<text>`s that fit and
 * show them. The text elements render hidden and untransformed every time, so
 * the renderer never overwrites what this writes.
 */
const LabelLayoutMount = Mount.make(
  "AreaValueLabelLayout",
  { args: { labels: Schema.String, innerWidth: Schema.Number, innerHeight: Schema.Number } },
  (layer: SVGGElement, args, changes) =>
    Effect.gen(function*() {
      let current = args
      let active = true
      const arrange = () => {
        if (!active) return
        const labels = JSON.parse(current.labels) as Label[]
        const elements = Array.from(layer.querySelectorAll("text"))
        const boxes: AreaLabelBox[] = labels.map((label, index) => {
          const bounds = elements[index]?.getBBox()
          return { ...label, width: bounds?.width ?? 0, height: bounds?.height ?? 0 }
        })
        for (const element of elements) element.style.visibility = "hidden"
        for (const box of layoutAreaValueLabels(boxes, current.innerWidth, current.innerHeight)) {
          const element = elements[box.source]
          if (!element) continue
          // Measure at the origin so font ascent, Persian digits and custom formats are respected.
          const bounds = element.getBBox()
          element.setAttribute(
            "transform",
            `translate(${box.x - bounds.x - bounds.width / 2}, ${box.y - bounds.y - bounds.height / 2})`
          )
          element.style.visibility = "visible"
        }
      }
      arrange()
      // Font loading changes glyph widths; remeasure before deciding collisions.
      document.fonts.ready.then(arrange)
      document.fonts.addEventListener("loadingdone", arrange)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          active = false
          document.fonts.removeEventListener("loadingdone", arrange)
        })
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          current = next
          arrange()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

function render(h: AnyH, ctx: ChartCtx, series: AreaProps[]) {
  // Labels are opt-in: charts without `showValue` render no extra layer.
  if (!series.some((area) => area.showValue)) return null
  const { innerWidth, innerHeight } = ctx
  const id = `${ctx.id}-value-labels`
  const labels = resolveLabels(ctx, series)

  const defs = series.flatMap((area, index) =>
    area.fadeValueLabels
      ? [
          h.g.key(`${area.dataKey}`).children(
            h.linearGradient
              .attr("id", `${id}-${index}`)
              .attrs(attrsOf(viewportFadeGradientAttrs(innerWidth)))
              .children(
                fadeGradientStops(resolveFadeSides(area.fadeEdges ?? false)).map((stop) =>
                  h.stop.attrs({ offset: String(stop.offset), "stop-color": "white", "stop-opacity": String(stop.opacity) })
                )
              ),
            h.mask
              .attrs({
                height: String(innerHeight),
                id: `${id}-${index}-mask`,
                maskUnits: "userSpaceOnUse",
                width: String(innerWidth),
                x: "0",
                y: "0"
              })
              .children(
                h.rect.attrs({ fill: `url(#${id}-${index})`, height: String(innerHeight), width: String(innerWidth) })
              )
          )
        ]
      : []
  )

  return h.g
    .attr("pointer-events", "none")
    .onMount(
      LabelLayoutMount({ labels: JSON.stringify(labels), innerWidth, innerHeight }).pipe(Mount.map((m) => m as never))
    )
    .children(
      h.defs.children(defs),
      labels.flatMap((label) => {
        const area = series[label.seriesIndex]
        if (!area) return []
        const fill =
          area.valueLabelColor ??
          area.stroke ??
          (area.fill?.startsWith("url(") ? undefined : area.fill) ??
          chartCssVars.linePrimary
        return [
          h.g
            .attrs(area.fadeValueLabels ? { mask: `url(#${id}-${label.seriesIndex}-mask)` } : {})
            .key(`${label.seriesIndex}-${label.index}`)
            .children(
              h.el("text")
                .attrs({
                  class: "font-medium text-[0.625rem]",
                  ...(fill === undefined ? {} : { fill }),
                  style: "visibility: hidden; paint-order: stroke; stroke: var(--background); stroke-width: 3px;",
                  x: "0",
                  y: "0"
                })
                .children(label.text)
            )
        ]
      })
    )
}

/** One final layer keeps later area fills from painting over earlier labels. */
export function AreaValueLabels(series: AreaProps[]): ChartChild {
  return {
    kind: "AreaValueLabels",
    // No classification in the original: it lands in the pre-overlay (reveal-clipped) layer.
    layer: "pre",
    render: (h, ctx) => keyed("area-value-labels", render(h, ctx, series))
  }
}

export default AreaValueLabels

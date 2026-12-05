import { animate } from "motion"
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { reducedMotion, type Transition } from "@/lib/motion"
import { reactTaskCommand } from "@/lib/react-task"
import type { AnyH } from "./chart-context"
import { flat } from "./chart-keys"
import { anchor } from "./radial-motion"
import { radarEnter } from "./radar-motion"
import {
  type ArcDatum,
  buildArcs,
  buildHoverGrowTargets,
  buildSunburstEnterTiming,
  defaultSunburstGrowPadding,
  type Focus,
  maxHoverSegmentThickness
} from "./sunburst"
import {
  defaultSunburstColors,
  opacityForRelativeDepth,
  type SunburstChild,
  type SunburstCtx
} from "./sunburst-context"
import type { SunburstNode } from "./sunburst-data"

export type { ArcDatum, Focus } from "./sunburst"
export type { SunburstNode } from "./sunburst-data"

const DEFAULT_HOVER_POP = 8

export interface SunburstChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  data: SunburstNode
  size?: number | undefined
  /** Bump to replay the initialization animation. */
  playKey?: number | undefined
  className?: string | undefined
  /** Controlled focus node id for drill-down. */
  focusId?: string | undefined
  /** The owner's message when focus changes via segment click or breadcrumb. */
  onFocusChange?: ((focusId: string) => unknown) | undefined
  /** Controlled hover: arc index in the arcs array. */
  hoveredIndex?: number | null | undefined
  /** The owner's message when hover changes (controlled or not). */
  onHoverChange?: ((index: number | null) => unknown) | undefined
  hoverPop?: number | undefined
  /** Inset reserved for hover growth; defaults from layout depth and hoverPop. */
  padding?: number | undefined
  enterTransition?: Transition | undefined
  enterStaggerScale?: number | undefined
  children: ReadonlyArray<SunburstChild | null | undefined | false>
}

const Message = UiSchema.TaggedEnum({
  /** The pointer entered or left an arc: applied a task later (`HoverApplied`), as React renders it. */
  Hovered: { index: Schema.NullOr(Schema.Number) },
  HoverApplied: { index: Schema.NullOr(Schema.Number) },
  ZoomTo: { id: Schema.String },
  ZoomFrame: { gen: Schema.Number, t: Schema.Number, done: Schema.Boolean },
  GrowFrame: { reset: Schema.Number, grow: Schema.Record(Schema.String, Schema.Number) }
})

const HoverTask = reactTaskCommand("SunburstHoverTask", { index: Schema.NullOr(Schema.Number) }, ({ index }) =>
  Message.HoverApplied({ index }))

const Events = UiSchema.TaggedEnum({
  HoverChanged: { index: Schema.NullOr(Schema.Number) },
  FocusChanged: { id: Schema.String }
})

// -----------------------------------------------------------------------------
// The tweens (`animate` driving React state in the original)
// -----------------------------------------------------------------------------

interface DriverSpec {
  readonly zoomGen: number
  readonly zoomRun: boolean
  readonly reset: number
  readonly growKey: string
  readonly targets: Readonly<Record<string, number>>
  readonly reduced: boolean
}

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * Runs the zoom tween (0 -> 1 over 0.75s) when `zoomGen` changes, and the
 * hover-grow tween (from the current amounts to the new targets over 0.42s)
 * when `growKey` changes; each frame goes to the chart as a message, as
 * `setZoomT` / `setGrow` did.
 */
const Driver = Mount.makeStream(
  "SunburstTweens",
  { args: { spec: Schema.String } },
  (_node: Element, args, changes) =>
    Stream.callback<typeof Message.Type>(
      Effect.fnUntraced(function*(queue) {
        let zoomGen = 0
        let reset = 0
        let growKey: string | null = null
        let current = new Map<string, number>()
        let stopZoom: (() => void) | undefined
        let stopGrow: (() => void) | undefined

        const apply = (json: string) => {
          const spec = JSON.parse(json) as DriverSpec
          if (spec.zoomGen !== zoomGen) {
            zoomGen = spec.zoomGen
            stopZoom?.()
            stopZoom = undefined
            if (spec.zoomRun) {
              const gen = zoomGen
              const controls = animate(0, 1, {
                duration: 0.75,
                ease: EASE as never,
                onUpdate: (t) => Queue.offerUnsafe(queue, Message.ZoomFrame({ gen, t, done: false })),
                onComplete: () => Queue.offerUnsafe(queue, Message.ZoomFrame({ gen, t: 1, done: true }))
              })
              stopZoom = () => controls.stop()
            }
          }
          if (spec.reset !== reset) {
            reset = spec.reset
            stopGrow?.()
            stopGrow = undefined
            current = new Map()
            growKey = null
          }
          if (spec.growKey !== growKey) {
            growKey = spec.growKey
            const targets = new Map(Object.entries(spec.targets))
            const starts = new Map(current)
            const ids = new Set<string>([...starts.keys(), ...targets.keys()])
            stopGrow?.()
            stopGrow = undefined
            // Reduced motion: the chart reads the targets directly (no tween state).
            if (spec.reduced) {
              current = targets
              return
            }
            if (ids.size === 0) return
            const gen = reset
            const controls = animate(0, 1, {
              duration: 0.42,
              ease: EASE as never,
              onUpdate: (p) => {
                const next = new Map<string, number>()
                for (const id of ids) {
                  const start = starts.get(id) ?? 0
                  const target = targets.get(id) ?? 0
                  const val = start + (target - start) * p
                  if (val > 0.01) next.set(id, val)
                }
                current = next
                Queue.offerUnsafe(queue, Message.GrowFrame({ reset: gen, grow: Object.fromEntries(next) }))
              }
            })
            stopGrow = () => controls.stop()
          }
        }

        apply(args.spec)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            stopZoom?.()
            stopGrow?.()
          })
        )
        yield* Stream.runForEach(changes, (next: { spec: string }) => Effect.sync(() => apply(next.spec)))
      })
    )
)

// -----------------------------------------------------------------------------
// The chart
// -----------------------------------------------------------------------------

interface ShellSpec {
  readonly props: SunburstChartProps
}

const layoutCache = new WeakMap<SunburstNode, ReturnType<typeof buildArcs>>()
const layoutOf = (data: SunburstNode) => {
  let layout = layoutCache.get(data)
  if (layout === undefined) {
    layout = buildArcs(data)
    layoutCache.set(data, layout)
  }
  return layout
}

/** Inner rings last so parent segments win hit testing at ring boundaries. */
function sortSegments(segments: SunburstChild[], arcs: ArcDatum[]): SunburstChild[] {
  return [...segments].sort((a, b) => {
    const arcA = arcs[a.index ?? 0]
    const arcB = arcs[b.index ?? 0]
    const depthA = arcA?.depth ?? 0
    const depthB = arcB?.depth ?? 0
    if (depthA !== depthB) return depthB - depthA
    return (b.index ?? 0) - (a.index ?? 0)
  })
}

const Shell = Html.component({
  name: "SunburstShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Schema.Struct({
    hovered: Schema.NullOr(Schema.Number),
    focusId: Schema.String,
    prevFocusId: Schema.String,
    zoomT: Schema.Number,
    zoomGen: Schema.Number,
    zoomTarget: Schema.String,
    growReset: Schema.Number,
    grow: Schema.Record(Schema.String, Schema.Number)
  }),
  message: Message,
  events: Events
}).make({
  init: ($) => {
    const rootId = (($.props.spec as ShellSpec).props.data as SunburstNode).name
    return {
      hovered: null,
      focusId: rootId,
      prevFocusId: rootId,
      zoomT: 1,
      zoomGen: 0,
      zoomTarget: rootId,
      growReset: 0,
      grow: {}
    }
  },
  update: {
    Hovered: ($, { index }) => $.run(HoverTask.make({ index })),
    HoverApplied: ($, { index }) =>
      ($.props.spec as ShellSpec).props.hoveredIndex === undefined
        ? $.model.hovered === index
          ? $.model
          : $.evolve({ hovered: index }).emit(Events.HoverChanged({ index }))
        : $.emit(Events.HoverChanged({ index })),
    ZoomTo: ($, { id }) => {
      const props = ($.props.spec as ShellSpec).props
      const focusId = props.focusId ?? $.model.focusId
      if (id === focusId) return $.model
      const hoverControlled = props.hoveredIndex !== undefined
      const focusControlled = props.focusId !== undefined
      let next = $.evolve({
        ...(hoverControlled ? {} : { hovered: null }),
        ...(focusControlled ? {} : { focusId: id }),
        grow: {},
        growReset: $.model.growReset + 1,
        prevFocusId: focusId,
        zoomGen: $.model.zoomGen + 1,
        zoomTarget: id,
        zoomT: reducedMotion() ? 1 : 0
      })
      if (hoverControlled) next = next.emit(Events.HoverChanged({ index: null }))
      if (focusControlled) next = next.emit(Events.FocusChanged({ id }))
      return next
    },
    ZoomFrame: ($, { gen, t, done }) =>
      gen !== $.model.zoomGen
        ? $.model
        : done
        ? $.evolve({ zoomT: 1, prevFocusId: $.model.zoomTarget })
        : $.evolve({ zoomT: t }),
    GrowFrame: ($, { reset, grow }) => (reset !== $.model.growReset ? $.model : $.evolve({ grow }))
  },
  view: (h, model) => {
    const { props } = h.props.spec as ShellSpec
    const {
      data,
      size = 520,
      playKey = 0,
      hoverPop = DEFAULT_HOVER_POP,
      padding: paddingProp,
      enterTransition,
      enterStaggerScale = 1
    } = props
    const fullRadius = size / 2
    const { arcs, maxDepth, focusById, rootId } = layoutOf(data)

    const growPadding = paddingProp ?? defaultSunburstGrowPadding(maxDepth, size, hoverPop)
    const radius = Math.max(8, fullRadius - growPadding)

    // Reduced motion skips the enter animation and hover-grow tweens.
    const prefersReducedMotion = reducedMotion()
    const skipEnterAnimation = prefersReducedMotion

    const focusId = props.focusId !== undefined ? props.focusId : model.focusId
    const hoveredArcIndex = props.hoveredIndex !== undefined ? props.hoveredIndex : model.hovered
    const hoveredArc = hoveredArcIndex != null ? (arcs[hoveredArcIndex] ?? null) : null

    const rootFocus = focusById.get(rootId)
    const focus = focusById.get(focusId) ?? rootFocus
    const prevFocus = focusById.get(model.prevFocusId) ?? focus
    if (!(focus && prevFocus)) return h.div

    const enterTiming = buildSunburstEnterTiming(arcs, enterStaggerScale)

    const isDescendant = (d: ArcDatum, ancestorId: string) => d.id === ancestorId || d.id.startsWith(`${ancestorId} / `)
    const isOnHoverPath = (d: ArcDatum, hoveredId: string) => d.id === hoveredId || hoveredId.startsWith(`${d.id} / `)
    const isRelated = (d: ArcDatum) => {
      if (!hoveredArc) return true
      return isDescendant(d, hoveredArc.id) || hoveredArc.id.startsWith(`${d.id} / `)
    }

    const growTargets =
      hoveredArc && focus
        ? buildHoverGrowTargets(arcs, hoveredArc, focus, maxDepth, radius, hoverPop, isOnHoverPath)
        : new Map<string, number>()
    const displayedGrow: ReadonlyMap<string, number> = prefersReducedMotion
      ? growTargets
      : new Map(Object.entries(model.grow))

    const getColor = (categoryIndex: number, nodeColor?: string) => {
      if (nodeColor) return nodeColor
      return defaultSunburstColors[categoryIndex % defaultSunburstColors.length] as string
    }
    const getFill = (arcIndex: number, fillOverride?: string, colorOverride?: string) => {
      if (fillOverride) return fillOverride
      const arc = arcs[arcIndex]
      if (!arc) return defaultSunburstColors[0] as string
      return colorOverride ?? arc.fill ?? arc.color ?? getColor(arc.categoryIndex)
    }
    const getFillOpacity = (relativeDepth: number, override?: number) => override ?? opacityForRelativeDepth(relativeDepth)
    const growAmountForArc = (arcId: string) => displayedGrow.get(arcId) ?? 0
    const maxExpandedThickness = maxHoverSegmentThickness(maxDepth, radius, hoverPop)

    const ctx: SunburstCtx = {
      id: h.id("sunburst", props.key),
      data,
      arcs,
      focusById,
      rootId,
      maxDepth,
      radius,
      size,
      focus,
      prevFocus,
      focusId,
      zoomT: model.zoomT,
      enterTiming,
      skipEnterAnimation,
      growAmountForArc,
      getColor,
      getFill,
      getFillOpacity,
      isRelated,
      isDescendant,
      enterTransition,
      enterStaggerScale,
      playKey,
      hoverPop,
      maxExpandedThickness,
      hoveredArcIndex,
      hoveredArc,
      msg: {
        Hovered: (p: { index: number | null }) => Message.Hovered(p),
        ZoomTo: (p: { id: string }) => Message.ZoomTo(p)
      } as never
    }

    const children = props.children.filter(Boolean) as SunburstChild[]
    const render = (child: SunburstChild, index: number) => (child.render ? flat(child.render(h, ctx, index)) : [])
    const defs = children.flatMap((child, i) => (child.layer === "defs" ? render(child, i) : []))
    const top = children.flatMap((child, i) => (child.layer === "top" ? render(child, i) : []))
    const bottom = children.flatMap((child, i) => (child.layer === "bottom" ? render(child, i) : []))
    const svgChildren = children.filter((child) => child.layer === "svg")
    const segments = svgChildren.filter((child) => child.kind === "SunburstSegment")
    const others = svgChildren.filter((child) => child.kind !== "SunburstSegment")
    const ordered = [...sortSegments(segments, arcs), ...others]
    const drawn = ordered.flatMap((child) => render(child, children.indexOf(child)))

    const growKey = `${hoveredArc?.id ?? ""}|${focus.id}|${JSON.stringify([...growTargets.entries()])}`
    const driver: DriverSpec = {
      zoomGen: model.zoomGen,
      zoomRun: !reducedMotion() && model.zoomGen > 0,
      reset: model.growReset,
      growKey,
      targets: Object.fromEntries(growTargets),
      reduced: prefersReducedMotion
    }

    const svgFirst = anchor(`${ctx.id}:svg`, () => ({ opacity: 0 }))

    return h.div
      .attrs(props.className ? { class: props.className } : {})
      .style({ maxWidth: "100%", width: `${size}px` })
      .onMount(Driver({ spec: JSON.stringify(driver) }).pipe(Mount.map((m) => m as never)))
      .children(
        top,
        h.div
          .attr("class", "mx-auto w-full")
          .style({ aspectRatio: "1 / 1", maxWidth: `${size}px` })
          .children(
            h.svg
              .attrs({
                "aria-label": `Sunburst chart of ${data.name}`,
                role: "img",
                viewBox: `${-fullRadius} ${-fullRadius} ${size} ${size}`,
                width: "100%"
              })
              .style({ display: "block", overflow: "visible", opacity: String(svgFirst.opacity) })
              .onMount(
                radarEnter({
                  initial: { opacity: 0 },
                  animate: { opacity: 1 },
                  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
                })
              )
              .on("pointerleave", Message.Hovered({ index: null }) as never)
              .children(defs.length > 0 ? h.defs.children(defs) : null, drawn)
          ),
        bottom
      )
  }
})

/**
 * `SunburstChart(h, { key, data, size?, children: [SunburstSegment({ index }), SunburstLabels(), ...] })`.
 * Hover and focus are controlled with `hoveredIndex` / `focusId` (and
 * `onHoverChange` / `onFocusChange` return the owner's messages) or kept by
 * the chart.
 */
export function SunburstChart(h: AnyH, props: SunburstChartProps) {
  return (Shell as any)(h, {
    key: props.key,
    props: { spec: { props } },
    onEmit: {
      HoverChanged: ({ index }: { index: number | null }) => props.onHoverChange?.(index),
      FocusChanged: ({ id }: { id: string }) => props.onFocusChange?.(id)
    }
  })
}

export default SunburstChart

/**
 * `ChartLegendHoverProvider` / `useChartLegendHover`: the hovered legend item
 * shared between a `ChartLegend` and the chart.
 *
 * React publishes the index through a context; here a stateful component holds
 * it and hands the content a `ChartLegendHover` value. Pass `hover.hoveredIndex`
 * to the chart (`legendHoveredIndex`) and `hover` to the legend
 * (`ChartLegend(h, { hover })`), whose items it binds with `pointerenter` and
 * `pointerleave` (Effect UI has no `mouseenter` / `mouseleave`).
 *
 * Like `Legend`'s own state it is uncontrolled by default; with `hoveredIndex`
 * set it only reports `onHoverChange` and shows the prop (the original's
 * controlled provider).
 *
 * ```ts
 * ChartLegendHoverProvider(h, {
 *   key: "sales",
 *   view: (hover) =>
 *     h.div.children(
 *       LineChart(h, { key: "sales-chart", data, legendHoveredIndex: hover.hoveredIndex, children: [...] }),
 *       ChartLegend(h, { items, hover })
 *     )
 * })
 * ```
 */
import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { reactTaskCommand } from "@/lib/react-task"

const HoverMessage = UiSchema.TaggedEnum({
  /** The pointer entered or left an item: applied a task later (`HoverApplied`), as React renders it. */
  Entered: { index: Schema.Number },
  Left: {},
  HoverApplied: { index: Schema.NullOr(Schema.Number) }
})

const HoverTask = reactTaskCommand("ChartLegendHoverTask", { index: Schema.NullOr(Schema.Number) }, ({ index }) =>
  HoverMessage.HoverApplied({ index }))

export const ChartLegendHoverEvents = UiSchema.TaggedEnum({
  HoverChanged: { index: Schema.NullOr(Schema.Number) }
})

/** The hover state component: its `parts` are the hovered index and the item binding. */
export const ChartLegendHoverState = Html.component({
  name: "ChartLegendHover",
  props: Schema.Struct({
    hoveredIndex: Schema.optional(Schema.NullOr(Schema.Number)),
    defaultHoveredIndex: Schema.optional(Schema.NullOr(Schema.Number))
  }),
  model: Schema.Struct({ hovered: Schema.NullOr(Schema.Number) }),
  message: HoverMessage,
  events: ChartLegendHoverEvents
}).make({
  init: ($) => ({ hovered: $.props.defaultHoveredIndex ?? null }),
  update: {
    Entered: ($, { index }) => $.run(HoverTask.make({ index })),
    Left: ($) => $.run(HoverTask.make({ index: null })),
    HoverApplied: ($, { index }) =>
      $.props.hoveredIndex === undefined
        ? $.evolve({ hovered: index }).emit(ChartLegendHoverEvents.HoverChanged({ index }))
        : $.emit(ChartLegendHoverEvents.HoverChanged({ index }))
  },
  parts: (p, model) => ({
    hoveredIndex: p.props.hoveredIndex !== undefined ? p.props.hoveredIndex : model.hovered,
    /** Binds one legend item's element: hover enter and leave. */
    item: p.part((b: any, index: number) =>
      b.on("pointerenter", HoverMessage.Entered({ index })).on("pointerleave", HoverMessage.Left())
    )
  })
})

type StateParts = Parameters<Parameters<typeof ChartLegendHoverState>[1]["view"]>[0]

/** What a legend or a chart reads from the provider. */
export interface ChartLegendHover {
  /** The legend item the pointer is over, or `null`. Pass it to the chart as `legendHoveredIndex`. */
  readonly hoveredIndex: number | null
  /** Adds the hover handlers for item `index` to an element builder (`ChartLegend`'s `hover` option calls it). */
  readonly item: StateParts["item"]
}

export const NO_LEGEND_HOVER: ChartLegendHover = { hoveredIndex: null, item: ((b: unknown) => b) as never }

export interface ChartLegendHoverProviderOptions<M, C> {
  /** Tells two providers in one view apart (unique across the page). */
  readonly key: string
  /** Controlled hovered index; leave out for state the provider keeps. */
  readonly hoveredIndex?: number | null | undefined
  readonly defaultHoveredIndex?: number | null | undefined
  /** The owner's message when the hovered item changes. */
  readonly onHoverChange?: ((index: number | null) => M | undefined) | undefined
  readonly view: (hover: ChartLegendHover) => C
}

/** `ChartLegendHoverProvider`: holds the hovered index for its `view`. */
export const ChartLegendHoverProvider = <M, C extends View.Content<M, any>>(
  h: Html.H<M>,
  options: ChartLegendHoverProviderOptions<M, C>
) =>
  ChartLegendHoverState(h, {
    key: options.key,
    props: {
      ...(options.hoveredIndex === undefined ? {} : { hoveredIndex: options.hoveredIndex }),
      ...(options.defaultHoveredIndex === undefined ? {} : { defaultHoveredIndex: options.defaultHoveredIndex })
    },
    onEmit: { HoverChanged: ({ index }: { index: number | null }) => options.onHoverChange?.(index) },
    view: (parts: StateParts) => options.view({ hoveredIndex: parts.hoveredIndex, item: parts.item })
  } as never)

/**
 * Private helper for the pie, ring and radar charts: the part of their React
 * components that is the same. A stateful component that measures its box
 * (`ParentSize`, or a fixed `size`), keeps the hovered index (controlled with
 * `hoveredIndex` and `onHoverChange`, or its own) and asks `spec.build` for the
 * chart's content.
 *
 * `build` runs in this component's view, so the handlers it attaches with
 * `msg.Hovered({ index })` reach this component.
 */
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { reactTaskCommand } from "@/lib/react-task"
import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import { parentSize } from "./chart-parent-size"

export const RadialMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  /** The pointer entered or left a shape: applied a task later (`HoverApplied`), as React renders it. */
  Hovered: { index: Schema.NullOr(Schema.Number) },
  HoverApplied: { index: Schema.NullOr(Schema.Number) }
})

const HoverTask = reactTaskCommand("RadialHoverTask", { index: Schema.NullOr(Schema.Number) }, ({ index }) =>
  RadialMessage.HoverApplied({ index }))

export const RadialEvents = UiSchema.TaggedEnum({
  HoverChanged: { index: Schema.NullOr(Schema.Number) }
})

export interface RadialBuildInput {
  readonly width: number
  readonly height: number
  readonly hoveredIndex: number | null
  readonly msg: typeof RadialMessage
}

export interface RadialShellSpec {
  readonly fixedSize: number | undefined
  readonly className: string
  /** `undefined`: uncontrolled. */
  readonly hoveredIndex: number | null | undefined
  readonly build: (h: AnyH, input: RadialBuildInput) => unknown
}

export const RadialShell = Html.component({
  name: "RadialShell",
  props: Schema.Struct({ spec: Schema.Any }),
  model: Schema.Struct({ width: Schema.Number, height: Schema.Number, hovered: Schema.NullOr(Schema.Number) }),
  message: RadialMessage,
  events: RadialEvents
}).make({
  init: ($) => {
    const fixed = ($.props.spec as RadialShellSpec).fixedSize
    return { width: fixed ?? 0, height: fixed ?? 0, hovered: null }
  },
  update: {
    Resized: ($, { width, height }) =>
      $.model.width === width && $.model.height === height ? $.model : $.evolve({ width, height }),
    Hovered: ($, { index }) => $.run(HoverTask.make({ index })),
    HoverApplied: ($, { index }) =>
      ($.props.spec as RadialShellSpec).hoveredIndex === undefined
        ? $.evolve({ hovered: index }).emit(RadialEvents.HoverChanged({ index }))
        : $.emit(RadialEvents.HoverChanged({ index }))
  },
  view: (h, model) => {
    const spec = h.props.spec as RadialShellSpec
    const hoveredIndex = spec.hoveredIndex !== undefined ? spec.hoveredIndex : model.hovered
    const content = (width: number, height: number) =>
      spec.build(h, { width, height, hoveredIndex, msg: RadialMessage })
    // If fixed size is provided, use it directly.
    if (spec.fixedSize) {
      return h.div
        .attr("class", cn("relative flex items-center justify-center", spec.className))
        .style({ width: `${spec.fixedSize}px`, height: `${spec.fixedSize}px` })
        .children(content(spec.fixedSize, spec.fixedSize) as never)
    }
    // Otherwise use ParentSize for responsive sizing.
    return h.div.attr("class", cn("relative aspect-square w-full", spec.className)).children(
      parentSize(h, {
        debounceTime: 10,
        onSize: (size) => RadialMessage.Resized({ width: size.width, height: size.height }),
        children: model.width > 0 || model.height > 0 ? content(model.width, model.height) : null
      })
    )
  }
})

/** The shell with its events mapped to the owner's `onHoverChange`. */
export const radialShell = (
  h: AnyH,
  options: { key: string; spec: RadialShellSpec; onHoverChange?: ((index: number | null) => unknown) | undefined }
) =>
  RadialShell(h, {
    key: options.key,
    props: { spec: options.spec },
    onEmit: { HoverChanged: ({ index }: { index: number | null }) => options.onHoverChange?.(index) }
  } as never)

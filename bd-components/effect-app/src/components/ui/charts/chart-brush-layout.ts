import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { cn } from "@/lib/utils"
import type { ChartBrushSelection } from "./chart-brush"
import type { AnyH } from "./chart-context"
import { resolveBrushTrackXExtent } from "./filter-data-by-x-domain"

export interface ChartBrushLayoutState {
  xDomain: [Date, Date] | undefined
  xDomainSlotCount: number | undefined
  brushSelection: ChartBrushSelection | null
  /** Pass to `ChartBrush`'s `onSelectionChange`; returns the layout's message. */
  onBrushSelectionChange: (selection: ChartBrushSelection | null) => unknown
}

export interface ChartBrushLayoutProps {
  /** Unique across the page: the layout keeps the selection in its own state. */
  key: string
  /** Full dataset backing the brush strip and main chart. */
  data: Record<string, unknown>[]
  xDataKey?: string
  /** Extends the brush track max beyond the last data row (e.g. projection horizon). */
  xExtentMax?: Date
  /** When false, children render without brush zoom state. */
  enabled: boolean
  /** Fixed height of the brush strip in pixels. */
  height: number
  /** When true, the main chart area hugs content instead of growing to fill space. */
  fitMainContent?: boolean
  className?: string
  /**
   * The main chart. Written with the layout's `h`: the charts inside are
   * components of their own, so their events reach the layout through
   * `layout.onBrushSelectionChange`.
   */
  children: (h: AnyH, layout: ChartBrushLayoutState) => unknown
  /** Mini chart + brush handles rendered below the main chart when `enabled`. */
  brushStrip?: (h: AnyH, layout: ChartBrushLayoutState) => unknown
}

type Config = Omit<ChartBrushLayoutProps, "key">

function createXAccessor(xDataKey: string) {
  return (d: Record<string, unknown>): Date => {
    const value = d[xDataKey]
    return value instanceof Date ? value : new Date(value as string | number)
  }
}

const fullExtentOf = (config: Config) =>
  resolveBrushTrackXExtent(config.data, createXAccessor(config.xDataKey ?? "date"), config.xExtentMax)

const Message = UiSchema.TaggedEnum({
  /** The track extent changed (or the first report): the selection becomes the whole extent. */
  ExtentChanged: {},
  Selected: { selection: Schema.Any }
})

/**
 * `useEffect` on `fullExtent`: reports the extent on mount and when it changes,
 * which resets the selection to it.
 */
const ExtentSync = Mount.makeStream(
  "ChartBrushExtent",
  { args: { start: Schema.Number, end: Schema.Number } },
  (_node: Element, _args, changes) =>
    Stream.callback<typeof Message.Type>(
      Effect.fnUntraced(function*(queue) {
        Queue.offerUnsafe(queue, Message.ExtentChanged())
        yield* Stream.runForEach(changes, () => Effect.sync(() => Queue.offerUnsafe(queue, Message.ExtentChanged())))
      })
    )
)

const Layout = Html.component({
  name: "ChartBrushLayout",
  props: Schema.Struct({ config: Schema.Any }),
  model: Schema.Struct({ selection: Schema.Any }),
  message: Message
}).make({
  init: () => ({ selection: null }),
  update: {
    ExtentChanged: ($) => {
      const full = fullExtentOf($.props.config as Config)
      return $.evolve({ selection: full ? { start: full[0], end: full[1] } : null })
    },
    Selected: ($, { selection }) => {
      if (selection === null) {
        const full = fullExtentOf($.props.config as Config)
        return full ? $.evolve({ selection: { start: full[0], end: full[1] } }) : $.model
      }
      return $.evolve({ selection })
    }
  },
  view: (h, model) => {
    const config = h.props.config as Config
    const { data, enabled, height, fitMainContent = false, className, children, brushStrip } = config
    const brushSelection = model.selection as ChartBrushSelection | null
    const full = fullExtentOf(config)
    const layout: ChartBrushLayoutState = {
      xDomain: enabled && brushSelection ? ([brushSelection.start, brushSelection.end] as [Date, Date]) : undefined,
      xDomainSlotCount: enabled ? data.length : undefined,
      brushSelection,
      onBrushSelectionChange: (selection) => Message.Selected({ selection })
    }
    return h.div
      .attr("class", cn("flex size-full min-h-0 min-w-0 flex-col", fitMainContent ? "justify-start gap-1" : "gap-3", className))
      .onMount(
        ExtentSync({ start: full?.[0].getTime() ?? 0, end: full?.[1].getTime() ?? 0 }).pipe(Mount.map((m) => m as never))
      )
      .children(
        h.div
          .attr("class", cn("min-h-0 min-w-0", fitMainContent ? "shrink-0" : "flex-1"))
          .key("main")
          .children(children(h as never, layout) as never),
        enabled && brushStrip
          ? h.div
              .attr("class", "min-h-0 shrink-0")
              .style({ height: `${height}px` })
              .key("strip")
              .children(brushStrip(h as never, layout) as never)
          : null
      )
  }
})

/**
 * `ChartBrushLayout(h, { key, data, enabled, height, children, brushStrip })`:
 * the main chart above a brush strip, wired to one selection.
 */
export function ChartBrushLayout(h: AnyH, options: ChartBrushLayoutProps) {
  const { key, ...config } = options
  return Layout(h, { key, props: { config } } as never)
}

export default ChartBrushLayout

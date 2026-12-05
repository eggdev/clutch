/**
 * The stateful chart: measures its container, runs the entry animation,
 * tracks the pointer and keyboard for the tooltip, and measures the legend
 * and tooltip boxes. It is recharts' `ResponsiveContainer` plus
 * `CategoricalChart` state.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import type { ChartElement } from "./types.ts"
import {
  type ChartState,
  computeChart,
  getTooltipData,
  getTooltipDataAtIndex,
  type LegendBox,
  type TooltipData
} from "./compute.ts"
import { isNumber } from "./numeric.ts"
import { getLegendEntries, makeStore, renderChart, type Store, type TooltipView } from "./render.ts"

type Any = any

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

interface MeasuredEvent {
  readonly width: number
  readonly height: number
  readonly fontSize: string
  readonly letterSpacing: string
}

/** The container's size (ResponsiveContainer) and the font its text inherits. */
const Resize = Mount.makeStream(
  "ChartResize",
  { args: {} },
  (node: HTMLElement) =>
    Stream.callback<MeasuredEvent>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const emit = (width: number, height: number) => {
            const style = getComputedStyle(node)
            Queue.offerUnsafe(queue, {
              width: Math.round(width),
              height: Math.round(height),
              fontSize: style.fontSize,
              letterSpacing: style.letterSpacing
            })
          }
          let observer: ResizeObserver | undefined
          let frame = 0
          let cancelled = false
          // Text is measured once and cached, so the first measure waits for
          // the page's fonts: a width taken in the fallback font would stay.
          const start = () => {
            if (cancelled) return
            const rect = node.getBoundingClientRect()
            emit(rect.width, rect.height)
            observer = new ResizeObserver((entries) => {
              const { width, height } = entries[0]!.contentRect
              emit(width, height)
            })
            observer.observe(node)
          }
          frame = requestAnimationFrame(() => {
            const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
            if (fonts === undefined) start()
            else void fonts.ready.then(start, start)
          })
          return {
            dispose: () => {
              cancelled = true
              cancelAnimationFrame(frame)
              observer?.disconnect()
            }
          }
        }),
        (handle) => Effect.sync(() => handle.dispose())
      )
    )
)

type ChartEvent =
  | { readonly t: "pointer"; readonly kind: "enter" | "move" | "leave"; readonly x: number; readonly y: number }
  | { readonly t: "focus" }
  | { readonly t: "key"; readonly key: string }
  | { readonly t: "frame"; readonly key: string; readonly elapsed: number }

const domEvents = (node: HTMLElement) =>
  Stream.callback<ChartEvent>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const offer = (event: ChartEvent) => Queue.offerUnsafe(queue, event)
        const position = (e: MouseEvent) => {
          const rect = node.getBoundingClientRect()
          return { x: Math.round(e.clientX - rect.left), y: Math.round(e.clientY - rect.top) }
        }
        const onEnter = (e: MouseEvent) => offer({ t: "pointer", kind: "enter", ...position(e) })
        const onMove = (e: MouseEvent) => offer({ t: "pointer", kind: "move", ...position(e) })
        const onLeave = (e: MouseEvent) => offer({ t: "pointer", kind: "leave", ...position(e) })
        const onFocus = () => offer({ t: "focus" })
        const onKey = (e: KeyboardEvent) => offer({ t: "key", key: e.key })
        const onDocumentKey = (e: KeyboardEvent) => {
          if (e.key === "Escape") offer({ t: "key", key: "Escape" })
        }
        node.addEventListener("mouseenter", onEnter)
        node.addEventListener("mousemove", onMove)
        node.addEventListener("mouseleave", onLeave)
        node.addEventListener("focusin", onFocus)
        node.addEventListener("keydown", onKey)
        document.addEventListener("keydown", onDocumentKey)
        return () => {
          node.removeEventListener("mouseenter", onEnter)
          node.removeEventListener("mousemove", onMove)
          node.removeEventListener("mouseleave", onLeave)
          node.removeEventListener("focusin", onFocus)
          node.removeEventListener("keydown", onKey)
          document.removeEventListener("keydown", onDocumentKey)
        }
      }),
      (off) => Effect.sync(off)
    )
  )

/**
 * react-smooth's `Animate`: wait two frames, then step from 0 to `total`
 * milliseconds, one message per frame.
 */
const frames = (key: string, total: number) =>
  total <= 0
    ? Stream.empty
    : Stream.callback<ChartEvent>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          let id = 0
          let begin = -1
          let skip = 2
          let cancelled = false
          const tick = (now: number) => {
            if (cancelled) return
            if (skip > 0) {
              skip--
              id = requestAnimationFrame(tick)
              return
            }
            if (begin < 0) begin = now
            const elapsed = now - begin
            Queue.offerUnsafe(queue, { t: "frame", key, elapsed: Math.min(elapsed, total) })
            if (elapsed < total) id = requestAnimationFrame(tick)
          }
          id = requestAnimationFrame(tick)
          return () => {
            cancelled = true
            cancelAnimationFrame(id)
          }
        }),
        (cancel) => Effect.sync(cancel)
      )
    )

/** Pointer, keyboard and frame events of the chart wrapper. */
const Interact = Mount.makeStream(
  "ChartInteract",
  { args: { key: Schema.String, total: Schema.Number } },
  (node: HTMLElement, _args, changes) =>
    Stream.merge(domEvents(node), Stream.switchMap(changes, ({ key, total }) => frames(key, total)))
)

interface BoxEvent {
  readonly width: number
  readonly height: number
}

const boxMount = (name: string, measure: (node: HTMLElement) => BoxEvent) =>
  Mount.makeStream(
    name,
    { args: {} },
    (node: HTMLElement) =>
      Stream.callback<BoxEvent>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const emit = () => Queue.offerUnsafe(queue, measure(node))
            emit()
            const observer = new ResizeObserver(emit)
            observer.observe(node)
            return observer
          }),
          (observer) => Effect.sync(() => observer.disconnect())
        )
      )
  )

/** recharts `Legend.getBBox`: the wrapper's offset size. */
const LegendBox = boxMount("ChartLegendBox", (node) => ({ width: node.offsetWidth, height: node.offsetHeight }))
/**
 * recharts `TooltipBoundingBox.updateBBox`: the wrapper's bounding rect,
 * measured when the wrapper mounts and again after each render that leaves
 * the tooltip active. `active` is what the DOM shows when it was measured, so
 * a measure of the collapsed content that arrives after the tooltip became
 * active again is not taken for the active tooltip's size.
 */
const TooltipBox = Mount.makeStream(
  "ChartTooltipBox",
  { args: { active: Schema.Boolean } },
  (node: HTMLElement, _args, changes) =>
    Stream.switchMap(changes, ({ active }) =>
      Stream.callback<BoxEvent & { readonly active: boolean }>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const emit = () => {
              const box = node.getBoundingClientRect()
              Queue.offerUnsafe(queue, { width: box.width, height: box.height, active })
            }
            emit()
            const observer = new ResizeObserver(emit)
            observer.observe(node)
            return observer
          }),
          (observer) => Effect.sync(() => observer.disconnect())
        )
      )
    )
)

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

const Msg = UiSchema.TaggedEnum({
  Measured: { width: Schema.Number, height: Schema.Number, fontSize: Schema.String, letterSpacing: Schema.String },
  Pointer: { kind: Schema.Literals(["enter", "move", "leave"]), x: Schema.Number, y: Schema.Number },
  Focused: { at: Schema.Number },
  Key: { key: Schema.String },
  Frame: { key: Schema.String, elapsed: Schema.Number },
  LegendSized: { width: Schema.Number, height: Schema.Number },
  TooltipSized: { width: Schema.Number, height: Schema.Number, active: Schema.Boolean },
  LegendEvent: { kind: Schema.Literals(["click", "enter", "leave"]), index: Schema.Number }
})

/** What the chart tells its parent: an event of a legend item (the `onClick`, `onMouseEnter`, `onMouseLeave` of `Legend`). */
export const ChartEvents = UiSchema.TaggedEnum({
  LegendEvent: { kind: Schema.Literals(["click", "enter", "leave"]), index: Schema.Number, entry: Schema.Any }
})

const Model = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  fontSize: Schema.String,
  letterSpacing: Schema.String,
  hoverMode: Schema.Literals(["none", "pointer"]),
  active: Schema.Boolean,
  x: Schema.Number,
  y: Schema.Number,
  kbIndex: Schema.Number,
  dismissed: Schema.Boolean,
  dismissedX: Schema.Number,
  dismissedY: Schema.Number,
  legendW: Schema.Number,
  legendH: Schema.Number,
  tooltipW: Schema.Number,
  tooltipH: Schema.Number,
  animKey: Schema.String,
  elapsed: Schema.Number
})
type Model = Schema.Schema.Type<typeof Model>

const stores = new Map<string, Store>()
const storeOf = (uid: string): Store => {
  let s = stores.get(uid)
  if (!s) {
    s = makeStore()
    stores.set(uid, s)
  }
  return s
}

// A short hash of the chart's data, cached by array identity.
const dataHashes = new WeakMap<object, string>()
const hashString = (text: string) => {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}
const dataHash = (data: ReadonlyArray<unknown> | undefined) => {
  if (!data) return ""
  let s = dataHashes.get(data)
  if (s === undefined) {
    s = hashString(JSON.stringify(data))
    dataHashes.set(data, s)
  }
  return s
}

/** recharts' `updateId`: bumps on data, size, layout, stack offset or margin changes. */
const animationIdOf = (chart: ChartElement, width: number, height: number) => {
  const p = chart.props
  return [dataHash(p.data), width, height, p.layout ?? "horizontal", p.stackOffset ?? "none", JSON.stringify(p.margin ?? null)].join("|")
}

interface Computed {
  readonly chart: ChartElement
  readonly width: number
  readonly height: number
  readonly legendW: number
  readonly legendH: number
  readonly state: ChartState
}

const stateOf = (store: Store & { computed?: Computed }, chart: ChartElement, model: Model): ChartState => {
  const legendBox: LegendBox | null = model.legendW >= 0 && model.legendH >= 0 ? { width: model.legendW, height: model.legendH } : null
  const c = store.computed
  if (c && c.chart === chart && c.width === model.width && c.height === model.height && c.legendW === model.legendW && c.legendH === model.legendH) {
    return c.state
  }
  const state = computeChart(chart, model.width, model.height, legendBox)
  store.computed = { chart, width: model.width, height: model.height, legendW: model.legendW, legendH: model.legendH, state }
  store.state = state
  return state
}

const tooltipElOf = (state: ChartState) => state.children.find((c) => c.$ === "Tooltip")

const tooltipViewOf = (state: ChartState, model: Model): TooltipView => {
  let data: TooltipData | null = null
  let active = false
  if (model.hoverMode === "pointer") {
    data = getTooltipData(state, model.x, model.y)
    active = model.active && data !== null
  } else {
    const defaultIndex = tooltipElOf(state)?.props.defaultIndex
    if (typeof defaultIndex === "number" && defaultIndex >= 0 && defaultIndex <= state.tooltipTicks.length - 1) {
      data = getTooltipDataAtIndex(state, defaultIndex, (state.offset.top + state.height) / 2)
      active = data !== null
    }
  }
  const dismissed = !!(
    model.dismissed && data && data.activeCoordinate.x === model.dismissedX && data.activeCoordinate.y === model.dismissedY
  )
  return { active, data, dismissed, box: { width: model.tooltipW, height: model.tooltipH } }
}

const currentState = (uid: string): ChartState | null => storeOf(uid).state

const spoof = (state: ChartState, index: number) => {
  const tick = state.tooltipTicks[index]
  if (!tick) return null
  return { x: Math.round(tick.coordinate), y: Math.round(state.offset.top + state.height / 2) }
}

export const Chart = Html.component({
  name: "Chart",
  props: Schema.Struct({ uid: Schema.String, chart: Schema.Any, config: Schema.Any }),
  model: Model,
  message: Msg,
  events: ChartEvents
}).make({
  init: () => ({
    width: 0,
    height: 0,
    fontSize: "",
    letterSpacing: "",
    hoverMode: "none" as const,
    active: false,
    x: 0,
    y: 0,
    kbIndex: 0,
    dismissed: false,
    dismissedX: 0,
    dismissedY: 0,
    legendW: -1,
    legendH: -1,
    tooltipW: -1,
    tooltipH: -1,
    animKey: "",
    elapsed: -1
  }),
  update: {
    Measured: ($, { width, height, fontSize, letterSpacing }) =>
      $.model.width === width && $.model.height === height && $.model.fontSize === fontSize && $.model.letterSpacing === letterSpacing
        ? $.model
        : $.evolve({ width, height, fontSize, letterSpacing }),
    Pointer: ($, { kind, x, y }) => {
      const m = $.model
      if (kind === "leave") return m.active ? $.evolve({ active: false }) : $.model
      const state = currentState($.props.uid)
      if (!state) return $.model
      if (getTooltipData(state, x, y) === null) return m.active ? $.evolve({ active: false }) : $.model
      if (m.active && m.hoverMode === "pointer" && m.x === x && m.y === y) return $.model
      return $.evolve({ hoverMode: "pointer", active: true, x, y })
    },
    Focused: ($) => {
      const state = currentState($.props.uid)
      if (!state || !state.props.accessibilityLayer || state.props.layout !== "horizontal") return $.model
      const at = spoof(state, Math.min(Math.max($.model.kbIndex, 0), state.tooltipTicks.length - 1))
      return at ? $.evolve({ hoverMode: "pointer", active: true, x: at.x, y: at.y }) : $.model
    },
    Key: ($, { key }) => {
      const state = currentState($.props.uid)
      if (!state) return $.model
      if (key === "Escape") {
        const view = tooltipViewOf(state, $.model)
        if (!view.data) return $.model
        return $.evolve({ dismissed: true, dismissedX: view.data.activeCoordinate.x, dismissedY: view.data.activeCoordinate.y })
      }
      if (!state.props.accessibilityLayer || state.props.layout !== "horizontal" || state.tooltipTicks.length === 0) return $.model
      const last = state.tooltipTicks.length - 1
      let index = Math.min(Math.max($.model.kbIndex, 0), last)
      if (key === "ArrowRight") index = Math.min(index + 1, last)
      else if (key === "ArrowLeft") index = Math.max(index - 1, 0)
      else return $.model
      const at = spoof(state, index)
      return at ? $.evolve({ kbIndex: index, hoverMode: "pointer", active: true, x: at.x, y: at.y }) : $.model
    },
    Frame: ($, { key, elapsed }) =>
      $.model.animKey === key && $.model.elapsed === elapsed ? $.model : $.evolve({ animKey: key, elapsed }),
    LegendSized: ($, { width, height }) =>
      Math.abs(width - $.model.legendW) > 1 || Math.abs(height - $.model.legendH) > 1
        ? $.evolve({ legendW: width, legendH: height })
        : $.model,
    LegendEvent: ($, { kind, index }) => {
      const state = currentState($.props.uid)
      const entry = state ? getLegendEntries(state)[index] : undefined
      return entry === undefined ? $.model : $.emit(ChartEvents.LegendEvent({ kind, index, entry }))
    },
    // recharts measures the wrapper when it mounts and again only while the tooltip is active.
    TooltipSized: ($, { width, height, active }) => {
      if ($.model.tooltipW >= 0 && !active) return $.model
      return Math.abs(width - $.model.tooltipW) > 1 || Math.abs(height - $.model.tooltipH) > 1
        ? $.evolve({ tooltipW: width, tooltipH: height })
        : $.model
    }
  },
  view: (h, model) => {
    const hh = h as Any
    const { uid, chart, config } = hh.props as { uid: string; chart: ChartElement; config: Any }
    const root = hh.div
      .attrs({ class: "recharts-responsive-container", style: "width:100%;height:100%;min-width:0" })
      .onMount(
        Resize({}).pipe(
          Mount.map((m: MeasuredEvent) =>
            Msg.Measured({ width: m.width, height: m.height, fontSize: m.fontSize, letterSpacing: m.letterSpacing })
          )
        )
      )
    if (model.width <= 0 || model.height <= 0) return root
    const store = storeOf(uid)
    const state = stateOf(store, chart, model)
    store.state = state
    const animationId = animationIdOf(chart, model.width, model.height)
    const total = state.formattedItems.reduce((max, fi) => {
      const p = fi.item.props
      return p.isAnimationActive ? Math.max(max, (p.animationBegin ?? 0) + p.animationDuration) : max
    }, 0)
    const elapsed = model.animKey === animationId && model.elapsed >= 0 ? model.elapsed : null
    const rendered = renderChart({
      h: hh,
      uid,
      state,
      config,
      font: { fontSize: model.fontSize, letterSpacing: model.letterSpacing },
      elapsed,
      animationId,
      tooltip: tooltipViewOf(state, model),
      store,
      legendBox: model.legendW >= 0 ? { width: model.legendW, height: model.legendH } : null,
      legendEvent: (kind, index) => Msg.LegendEvent({ kind, index }),
      hooks: {
        legend: (b: Any) => b.onMount(LegendBox({}).pipe(Mount.map((m: BoxEvent) => Msg.LegendSized(m)))),
        tooltip: (b: Any, active: boolean) =>
          b.onMount(TooltipBox({ active }).pipe(Mount.map((m: BoxEvent & { active: boolean }) => Msg.TooltipSized(m))))
      }
    })
    const toMessage = (ev: ChartEvent) => {
      switch (ev.t) {
        case "pointer":
          return Msg.Pointer({ kind: ev.kind, x: ev.x, y: ev.y })
        case "focus":
          return Msg.Focused({ at: 0 })
        case "key":
          return Msg.Key({ key: ev.key })
        case "frame":
          return Msg.Frame({ key: ev.key, elapsed: ev.elapsed })
      }
    }
    const wrapper = hh.div
      .attrs({
        class: ["recharts-wrapper", chart.props.className].filter(Boolean).join(" "),
        style: `position: relative; cursor: default; width: 100%; height: 100%; max-height: ${model.height}px; max-width: ${model.width}px;`
      })
      .onMount(Interact({ key: animationId, total }).pipe(Mount.map(toMessage)))
      .children(rendered.svg, rendered.legend, rendered.tooltip)
    return root.children(wrapper)
  }
})


// Market terminal: a watchlist whose prices tick on their own, a candlestick chart
// you can zoom by dragging across it, by ctrl-wheel or by the keys, and a market or
// limit order form that checks its input before it lets you place an order.
//
// All prices and names are made up. The prices tick once a second from an Effect
// stream (a schedule in a mount); the Live switch pauses it.
import { Effect, Schedule, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Candlestick } from "@/components/ui/charts/candlestick"
import { CandlestickChart, type OHLCDataPoint } from "@/components/ui/charts/candlestick-chart"
import type { AnyH, ChartChild } from "@/components/ui/charts/chart-context"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { define, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import ZoomInNode from "lucide/dist/esm/icons/zoom-in.js"
import ZoomOutNode from "lucide/dist/esm/icons/zoom-out.js"
import { ChartBridge, clamp, fmtUsd2, RangePicker, rng } from "./_metrics"
import { RollingNumber } from "./_roll"

const ZoomInIcon = define("zoom-in", ZoomInNode)
const ZoomOutIcon = define("zoom-out", ZoomOutNode)

const GREEN = "oklch(0.8 0.14 152)"
const CORAL = "oklch(0.78 0.12 40)"
const PURPLE = "oklch(0.76 0.13 295)"

// -----------------------------------------------------------------------------
// Sample data
// -----------------------------------------------------------------------------

const L = 250
const MIN_WINDOW = 8
const RANGES: ReadonlyArray<readonly [string, number]> = [
  ["1M", 22],
  ["3M", 65],
  ["6M", 130],
  ["1Y", 250]
]

interface Spec {
  readonly id: string
  readonly short: string
  readonly long: string
  readonly price: number
  /** Today's change, in percent: it fixes the previous close. */
  readonly pct: number
  readonly seed: number
  readonly volume: number
  readonly anchors: ReadonlyArray<readonly [number, number]>
  readonly sigma: number
  readonly open: number | null
  readonly high: number | null
  readonly low: number | null
}

const generic = (p: number, k: number): ReadonlyArray<readonly [number, number]> => [
  [0, p * (0.84 + 0.02 * k)],
  [80, p * (0.93 - 0.02 * k)],
  [160, p * (0.9 + 0.03 * k)],
  [220, p * (1.03 - 0.02 * k)],
  [249, p]
]

const SPECS: ReadonlyArray<Spec> = [
  {
    id: "FERN",
    short: "Fernhill Health",
    long: "Fernhill Health, Northbridge exchange",
    price: 182.85,
    pct: -0.2346,
    seed: 7,
    volume: 49.6,
    sigma: 0.0075,
    open: 183.43,
    high: 184.2,
    low: 182.85,
    anchors: [
      [0, 138], [60, 146], [120, 156], [165, 166], [185, 171.3], [190, 171.4], [196, 172.7], [202, 173], [206, 173.2],
      [210, 172.4], [213, 175], [216, 176.4], [218, 177.7], [221, 178], [225, 178.3], [227, 179.6], [231, 181.4],
      [232, 184], [234, 184.3], [236, 184], [238, 182.8], [240, 182.2], [243, 183.2], [246, 182.8], [249, 182.85]
    ]
  },
  { id: "MDBK", short: "Meadowbrook Care", long: "Meadowbrook Care", price: 58.28, pct: 0.53, seed: 19, volume: 12.4, sigma: 0.011, open: null, high: null, low: null, anchors: generic(58.28, 0) },
  { id: "ORCD", short: "Orchard Diagnostics", long: "Orchard Diagnostics", price: 31.15, pct: 1.2, seed: 31, volume: 8.1, sigma: 0.013, open: null, high: null, low: null, anchors: generic(31.15, 1) },
  { id: "QYSD", short: "Quayside Dental", long: "Quayside Dental", price: 104.81, pct: -1.38, seed: 43, volume: 6.7, sigma: 0.012, open: null, high: null, low: null, anchors: generic(104.81, -1) },
  { id: "NGLB", short: "Northgate Labs", long: "Northgate Labs", price: 13.9, pct: -0.81, seed: 57, volume: 3.3, sigma: 0.015, open: null, high: null, low: null, anchors: generic(13.9, 2) }
]

const round2 = (n: number) => Math.round(n * 100) / 100

interface Candle {
  readonly date: Date
  readonly open: number
  readonly high: number
  readonly low: number
  readonly close: number
  readonly volume: number
}

interface Book {
  readonly spec: Spec
  readonly prev: number
  readonly candles: ReadonlyArray<Candle>
}

const END = new Date(2025, 9, 31)
/** One candle a day, the last L days up to and including Oct 31. */
const DATES: ReadonlyArray<Date> = Array.from({ length: L }, (_, i) => new Date(END.getFullYear(), END.getMonth(), END.getDate() - (L - 1 - i)))

const trend = (anchors: ReadonlyArray<readonly [number, number]>, i: number) => {
  for (let k = 1; k < anchors.length; k++) {
    const [x1, y1] = anchors[k]!
    const [x0, y0] = anchors[k - 1]!
    if (i <= x1) return y0 + ((y1 - y0) * (i - x0)) / (x1 - x0 || 1)
  }
  return anchors[anchors.length - 1]![1]
}

const build = (spec: Spec): Book => {
  const next = rng(spec.seed * 7919)
  const prev = round2(spec.price / (1 + spec.pct / 100))
  const closes: number[] = []
  let wobble = 0
  for (let i = 0; i < L; i++) {
    const base = trend(spec.anchors, i)
    wobble = wobble * 0.55 + (next() - 0.5) * 2 * spec.sigma * base
    closes.push(round2(i >= L - 2 ? (i === L - 1 ? spec.price : prev) : base + wobble))
  }
  const candles: Candle[] = closes.map((close, i) => {
    const before = i === 0 ? close * 0.998 : closes[i - 1]!
    const last = i === L - 1
    const open = last ? (spec.open ?? round2(prev * 1.001)) : round2(before + (next() - 0.5) * spec.sigma * close * 0.5)
    const reach = spec.sigma * close
    const high = last ? (spec.high ?? round2(Math.max(open, close) * 1.003)) : round2(Math.max(open, close) + next() * reach * 0.8)
    const low = last ? (spec.low ?? round2(Math.min(open, close) * 0.997)) : round2(Math.min(open, close) - next() * reach * 0.8)
    const move = Math.abs(close - open) / (spec.sigma * close)
    const volume = last ? spec.volume : spec.volume * (0.62 + 0.55 * next()) * (1 + 0.18 * Math.min(move, 3))
    return { date: DATES[i]!, open, high, low, close, volume }
  })
  return { spec, prev, candles }
}

const books: ReadonlyArray<Book> = SPECS.map(build)

const money = (n: number) => `$${n.toFixed(2)}`
const millions = (n: number) => `${n.toFixed(1)}M`
const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })

/** A sparkline's starting history: a short wobble that ends at the current price. */
const startHistory = (b: Book) => {
  const next = rng(b.spec.seed * 31)
  const out: number[] = []
  let v = b.prev
  for (let i = 0; i < 30; i++) {
    v += (next() - 0.5) * 0.012 * b.spec.price + (b.spec.price - v) * 0.06
    out.push(v)
  }
  out.push(b.spec.price)
  return out.map(round2)
}

// -----------------------------------------------------------------------------
// Chart pieces
// -----------------------------------------------------------------------------

interface Row extends OHLCDataPoint {
  readonly volume: number
  readonly ma10: number | null
  readonly ma40: number | null
}

const niceTicks = (lo: number, hi: number) => {
  const raw = (hi - lo) / 2.5
  const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100]
  const step = steps.find((s) => s >= raw) ?? 100
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(Math.round(v * 100) / 100)
  return out
}

const PLOT = { top: 12, right: 56, bottom: 100, left: 0 } as const
const VOLUME_GAP = 30
const VOLUME_HEIGHT = 48

/** Grid lines, the moving averages and the dashed line at the hovered close, inside the plot. */
const PricePlot = (o: { readonly ma10: boolean; readonly ma40: boolean }): ChartChild => ({
  kind: "PricePlot",
  layer: "pre",
  render: (h: AnyH, ctx) => {
    const [lo, hi] = ctx.yScale.domain() as [number, number]
    const y = (v: number) => ctx.yScale(v) ?? 0
    const line = (key: string, field: "ma10" | "ma40", stroke: string) => {
      let d = ""
      ctx.data.forEach((row, i) => {
        const v = row[field] as number | null
        if (v === null) return
        d += `${d === "" ? "M" : "L"} ${(ctx.xScale(ctx.xAccessor(row)) ?? 0).toFixed(2)} ${y(v).toFixed(2)} `
      })
      return d === ""
        ? null
        : h.path.key(key).attrs({ d, fill: "none", stroke, "stroke-width": "1.5", "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": `url(#${ctx.id}-plot-clip)` })
    }
    const tip = ctx.tooltipData
    const hovered = tip === null ? undefined : ctx.data[tip.index]
    return h.g.key("price-plot").children(
      h.el("clipPath").attrs({ id: `${ctx.id}-plot-clip` }).key("clip").children(
        h.rect.attrs({ x: "-2", y: "-4", width: String(ctx.innerWidth + 4), height: String(ctx.innerHeight + 8) }).key("r")
      ),
      ...niceTicks(lo, hi).map((t) =>
        h.line.key(`grid-${t}`).attrs({ x1: "0", x2: String(ctx.innerWidth), y1: String(y(t)), y2: String(y(t)), stroke: "var(--border)", "stroke-width": "1" })
      ),
      o.ma40 ? line("ma40", "ma40", PURPLE) : null,
      o.ma10 ? line("ma10", "ma10", GREEN) : null,
      hovered
        ? h.line.key("hover-close").attrs({
          x1: "0",
          x2: String(ctx.innerWidth),
          y1: String(y(hovered.close as number)),
          y2: String(y(hovered.close as number)),
          stroke: "var(--muted-foreground)",
          "stroke-width": "1",
          "stroke-dasharray": "3 3",
          "stroke-opacity": "0.7"
        })
        : null
    )
  }
})

/** Axis labels, the last price tag, the volume bars and the dates under them. */
const PriceFurniture = (o: { readonly last: number }): ChartChild => ({
  kind: "PriceFurniture",
  layer: "post",
  overlay: (h: AnyH, ctx) => {
    const [lo, hi] = ctx.yScale.domain() as [number, number]
    const top = ctx.margin.top
    const right = ctx.margin.left + ctx.innerWidth
    const baseline = top + ctx.innerHeight + VOLUME_GAP
    const rows = ctx.data as unknown as ReadonlyArray<Row>
    const maxVolume = Math.max(...rows.map((r) => r.volume), 1)
    const slot = ctx.columnWidth
    const width = Math.max(1, Math.min(slot * 0.62, 14))
    const hovered = ctx.tooltipData?.index ?? -1
    const lastY = ctx.yScale(o.last) ?? 0
    const labels = rows.length === 0 ? [] : [0, Math.floor((rows.length - 1) / 2), rows.length - 1]
    return h.div.key("furniture").attr("class", "pointer-events-none absolute inset-0 text-xs tabular-nums text-muted-foreground").attr("aria-hidden", "true").children(
      ...niceTicks(lo, hi).map((t) =>
        h.span.key(`tick-${t}`).attr("class", "absolute -translate-y-1/2 leading-none").style({ left: `${right + 10}px`, top: `${top + (ctx.yScale(t) ?? 0)}px` }).children(String(t))
      ),
      h.span
        .key("last")
        .attr("class", "absolute -translate-y-1/2 rounded-md bg-foreground px-2 py-1 text-xs font-medium leading-none text-background")
        .style({ left: `${right + 6}px`, top: `${top + lastY}px` })
        .children(o.last.toFixed(2)),
      h.svg
        .key("volume")
        .attr("class", "absolute left-0")
        .attrs({ width: String(ctx.width), height: String(VOLUME_HEIGHT) })
        .style({ top: `${baseline - VOLUME_HEIGHT}px` })
        .children(
          ...rows.map((r, i) => {
            const bar = Math.max(1, (r.volume / maxVolume) * VOLUME_HEIGHT)
            const up = r.close >= r.open
            return h.rect.key(`v-${i}`).attrs({
              x: String((ctx.xScale(r.date) ?? 0) + ctx.margin.left - width / 2),
              y: String(VOLUME_HEIGHT - bar),
              width: String(width),
              height: String(bar),
              rx: "1",
              fill: up ? GREEN : CORAL,
              "fill-opacity": hovered < 0 ? "0.38" : hovered === i ? "0.8" : "0.2"
            })
          })
        ),
      ...labels.map((i, k) =>
        h.span
          .key(`x-${i}`)
          .attr("class", cn("absolute leading-none", k === 0 ? "" : k === 2 ? "-translate-x-full" : "-translate-x-1/2"))
          .style({ left: `${ctx.margin.left + (ctx.xScale(rows[i]!.date) ?? 0) + (k === 0 ? -slot / 2 : k === 2 ? slot / 2 : 0)}px`, top: `${baseline + 10}px` })
          .children(monthDay.format(rows[i]!.date))
      )
    )
  }
})

// -----------------------------------------------------------------------------
// Behaviors
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Ticked: {},
  Lived: { on: Schema.Boolean },
  Selected: { symbol: Schema.String },
  Ranged: { win: Schema.Number },
  Zoomed: { factor: Schema.Number, anchor: Schema.Number },
  Panned: { by: Schema.Number },
  ZoomedTo: { from: Schema.Number, to: Schema.Number },
  Averaged: { which: Schema.String },
  Hovered: { index: Schema.Number },
  Sided: { side: Schema.String },
  Kinded: { kind: Schema.String },
  TypedShares: { value: Schema.String },
  TypedLimit: { value: Schema.String },
  Placed: {}
})

/** One tick a second while live. Changing `live` restarts or stops the schedule. */
const Ticker = Mount.makeStream(
  "MarketTicker",
  { args: { live: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.concat(Stream.make(first), changes).pipe(
      Stream.switchMap(({ live }) =>
        live ? Stream.fromSchedule(Schedule.spaced("1 second")).pipe(Stream.map(() => Message.Ticked())) : Stream.empty
      )
    )
)

/** A price pill flashes green or coral when its price moves. */
const Flash = behavior("MarketFlash", { tick: Schema.Number, move: Schema.Number }, ({ node, args }) => {
  if (args.move === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const color = args.move > 0 ? GREEN : CORAL
  const a = node.animate(
    [{ backgroundColor: `color-mix(in oklch, ${color} 38%, transparent)` }, { backgroundColor: `color-mix(in oklch, ${color} 12%, transparent)` }],
    { duration: 650, easing: "ease-out" }
  )
  return () => a.cancel()
})

/**
 * Zoom on the chart: drag across it to pick a span, ctrl or command with the wheel
 * (or the wheel alone once the chart has focus) to zoom at the pointer, the wheel
 * sideways to pan, and + - 0 and page up and down from the keyboard.
 */
const Interact = behavior(
  "MarketInteract",
  { shown: Schema.Number, start: Schema.Number, left: Schema.Number, right: Schema.Number },
  ({ node, args, send }) => {
    const msg = (m: typeof Message.Type) => send(m as never)
    const plot = () => {
      const box = node.getBoundingClientRect()
      return { box, left: box.left + args.left, width: Math.max(1, box.width - args.left - args.right) }
    }
    let band: HTMLElement | null = null
    let from = 0
    let startX = 0
    let moved = false
    const indexAt = (x: number) => {
      const p = plot()
      return clamp(Math.floor(((x - p.left) / p.width) * args.shown), 0, args.shown - 1)
    }
    const hideBand = () => {
      band?.remove()
      band = null
    }
    const onMove = (e: PointerEvent) => {
      if (Math.abs(e.clientX - startX) > 6) moved = true
      if (!moved) return
      const p = plot()
      const a = Math.min(startX, e.clientX)
      const b = Math.max(startX, e.clientX)
      if (band === null) {
        band = document.createElement("div")
        band.setAttribute("data-zoom-band", "")
        band.style.cssText = "position:fixed;z-index:50;pointer-events:none;border:1px solid var(--primary);background:color-mix(in oklch, var(--primary) 18%, transparent);border-radius:4px"
        document.body.append(band)
      }
      band.style.left = `${clamp(a, p.left, p.left + p.width)}px`
      band.style.width = `${clamp(b, p.left, p.left + p.width) - clamp(a, p.left, p.left + p.width)}px`
      band.style.top = `${p.box.top + 8}px`
      band.style.height = `${Math.max(0, p.box.height - 8)}px`
    }
    const onUp = (e: PointerEvent) => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      hideBand()
      if (!moved) return
      const a = indexAt(Math.min(startX, e.clientX))
      const b = indexAt(Math.max(startX, e.clientX))
      if (b - a + 1 >= MIN_WINDOW) msg(Message.ZoomedTo({ from: args.start + a, to: args.start + b + 1 }))
    }
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target instanceof Element && e.target.closest("button, a, input"))) return
      const p = plot()
      if (e.clientX < p.left || e.clientX > p.left + p.width) return
      from = indexAt(e.clientX)
      void from
      startX = e.clientX
      moved = false
      window.addEventListener("pointermove", onMove)
      window.addEventListener("pointerup", onUp)
    }
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        msg(Message.Panned({ by: Math.sign(e.deltaX) * Math.max(1, Math.round(args.shown * 0.06)) }))
        return
      }
      const focused = node.contains(document.activeElement)
      if (!(e.ctrlKey || e.metaKey || focused)) return
      e.preventDefault()
      const p = plot()
      msg(Message.Zoomed({ factor: e.deltaY < 0 ? 0.85 : 1 / 0.85, anchor: clamp((e.clientX - p.left) / p.width, 0, 1) }))
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLInputElement) return
      const pan = Math.max(1, Math.round(args.shown * 0.2))
      switch (e.key) {
        case "+":
        case "=":
          msg(Message.Zoomed({ factor: 0.7, anchor: 0.5 }))
          break
        case "-":
        case "_":
          msg(Message.Zoomed({ factor: 1 / 0.7, anchor: 0.5 }))
          break
        case "PageUp":
          msg(Message.Panned({ by: -pan }))
          break
        case "PageDown":
          msg(Message.Panned({ by: pan }))
          break
        case "0":
          msg(Message.Ranged({ win: 65 }))
          break
        default:
          return
      }
      e.preventDefault()
    }
    node.addEventListener("pointerdown", onDown)
    node.addEventListener("wheel", onWheel, { passive: false })
    node.addEventListener("keydown", onKey)
    return () => {
      node.removeEventListener("pointerdown", onDown)
      node.removeEventListener("wheel", onWheel)
      node.removeEventListener("keydown", onKey)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      hideBand()
    }
  }
)

// -----------------------------------------------------------------------------
// Orders
// -----------------------------------------------------------------------------

const OrderShape = Schema.Struct({
  id: Schema.Number,
  side: Schema.String,
  symbol: Schema.String,
  shares: Schema.Number,
  price: Schema.Number,
  kind: Schema.String,
  status: Schema.String
})

const MAX_SHARES = 100000

const sharesError = (text: string): string | null => {
  if (text.trim() === "") return "Enter a number of shares."
  const n = Number(text)
  if (!Number.isFinite(n)) return "Shares must be a number."
  if (!Number.isInteger(n)) return "Shares must be a whole number."
  if (n < 1) return "Shares must be at least 1."
  if (n > MAX_SHARES) return "Orders are limited to 100,000 shares."
  return null
}

const limitError = (text: string): string | null => {
  if (text.trim() === "") return "Enter a limit price."
  const n = Number(text)
  if (!Number.isFinite(n)) return "The limit price must be a number."
  if (n <= 0) return "The limit price must be above zero."
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim())) return "Use at most two decimal places."
  return null
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const symbolIndex = (id: string) => Math.max(0, SPECS.findIndex((s) => s.id === id))

const WATCH_BORDER = "border-border"
const fieldLabel = "text-xs text-muted-foreground"

const sparkline = (h: AnyH, values: ReadonlyArray<number>, color: string) => {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo || 1
  const d = values.map((v, i) => `${i === 0 ? "M" : "L"} ${((i / (values.length - 1)) * 64).toFixed(1)} ${(22 - ((v - lo) / span) * 20 - 1).toFixed(1)}`).join(" ")
  return h.svg
    .attrs({ viewBox: "0 0 64 22", width: "64", height: "22", "aria-hidden": "true" })
    .attr("class", "shrink-0 overflow-visible")
    .children(h.path.attrs({ d, fill: "none", stroke: color, "stroke-width": "1.5", "stroke-linejoin": "round", "stroke-linecap": "round" }))
}

export const MarketTerminal = Html.component({
  name: "MarketTerminal",
  model: Schema.Struct({
    symbol: Schema.String,
    win: Schema.Number,
    off: Schema.Number,
    ma10: Schema.Boolean,
    ma40: Schema.Boolean,
    hover: Schema.Number,
    live: Schema.Boolean,
    tick: Schema.Number,
    prices: Schema.Array(Schema.Number),
    highs: Schema.Array(Schema.Number),
    lows: Schema.Array(Schema.Number),
    moves: Schema.Array(Schema.Number),
    history: Schema.Array(Schema.Array(Schema.Number)),
    side: Schema.String,
    kind: Schema.String,
    shares: Schema.String,
    limit: Schema.String,
    orders: Schema.Array(OrderShape),
    nextId: Schema.Number,
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    symbol: "FERN",
    win: 65,
    off: 0,
    ma10: true,
    ma40: true,
    hover: -1,
    live: true,
    tick: 0,
    prices: books.map((b) => b.spec.price),
    highs: books.map((b) => b.candles[L - 1]!.high),
    lows: books.map((b) => b.candles[L - 1]!.low),
    moves: books.map(() => 0),
    history: books.map(startHistory),
    side: "buy",
    kind: "market",
    shares: "10",
    limit: "182.85",
    orders: [],
    nextId: 1,
    notice: ""
  }),
  update: {
    Ticked: ($) => {
      const m = $.model
      const tick = m.tick + 1
      const prices: number[] = []
      const moves: number[] = []
      const highs: number[] = []
      const lows: number[] = []
      const history: number[][] = []
      books.forEach((b, i) => {
        const old = m.prices[i]!
        const r = rng(tick * 7919 + i * 104729 + 13)()
        const next = clamp(round2(old * (1 + (r - 0.5) * 0.0018 + ((b.spec.price - old) / b.spec.price) * 0.03)), b.spec.price * 0.8, b.spec.price * 1.2)
        prices.push(next)
        moves.push(next > old ? 1 : next < old ? -1 : 0)
        highs.push(Math.max(m.highs[i]!, next))
        lows.push(Math.min(m.lows[i]!, next))
        history.push([...m.history[i]!.slice(-39), next])
      })
      let notice = m.notice
      const orders = m.orders.map((o) => {
        if (o.status !== "Open") return o
        const p = prices[symbolIndex(o.symbol)]!
        const hit = o.side === "buy" ? p <= o.price : p >= o.price
        if (!hit) return o
        notice = `${cap(o.side)} order for ${o.shares} ${o.symbol} filled at ${money(p)}.`
        return { ...o, status: "Filled" }
      })
      return $.evolve({ tick, prices, moves, highs, lows, history, orders, notice })
    },
    Lived: ($, { on }) => $.evolve({ live: on }),
    Selected: ($, { symbol }) =>
      $.evolve({
        symbol,
        hover: -1,
        limit: $.model.kind === "limit" ? $.model.prices[symbolIndex(symbol)]!.toFixed(2) : $.model.limit
      }),
    Ranged: ($, { win }) => $.evolve({ win, off: 0, hover: -1 }),
    Zoomed: ($, { factor, anchor }) => {
      const win = clamp(Math.round($.model.win * factor), MIN_WINDOW, L)
      if (win === $.model.win) return $
      const start = L - $.model.off - $.model.win
      const pivot = start + anchor * $.model.win
      const nextStart = clamp(Math.round(pivot - anchor * win), 0, L - win)
      return $.evolve({ win, off: L - (nextStart + win), hover: -1 })
    },
    Panned: ($, { by }) => {
      const start = clamp(L - $.model.off - $.model.win + by, 0, L - $.model.win)
      return $.evolve({ off: L - (start + $.model.win), hover: -1 })
    },
    ZoomedTo: ($, { from, to }) => {
      const a = clamp(from, 0, L - MIN_WINDOW)
      const b = clamp(to, a + MIN_WINDOW, L)
      return $.evolve({ win: b - a, off: L - b, hover: -1 })
    },
    Averaged: ($, { which }) => (which === "10" ? $.evolve({ ma10: !$.model.ma10 }) : $.evolve({ ma40: !$.model.ma40 })),
    Hovered: ($, { index }) => $.evolve({ hover: index }),
    Sided: ($, { side }) => $.evolve({ side }),
    Kinded: ($, { kind }) =>
      $.evolve({ kind, limit: kind === "limit" ? $.model.prices[symbolIndex($.model.symbol)]!.toFixed(2) : $.model.limit }),
    TypedShares: ($, { value }) => $.evolve({ shares: value }),
    TypedLimit: ($, { value }) => $.evolve({ limit: value }),
    Placed: ($) => {
      const m = $.model
      if (sharesError(m.shares) !== null || (m.kind === "limit" && limitError(m.limit) !== null)) return $
      const shares = Number(m.shares)
      const price = m.prices[symbolIndex(m.symbol)]!
      const limit = Number(m.limit)
      const fills = m.kind === "market" || (m.side === "buy" ? limit >= price : limit <= price)
      const order = {
        id: m.nextId,
        side: m.side,
        symbol: m.symbol,
        shares,
        price: m.kind === "market" || fills ? price : limit,
        kind: m.kind,
        status: fills ? "Filled" : "Open"
      }
      return $.evolve({
        orders: [order, ...m.orders].slice(0, 8),
        nextId: m.nextId + 1,
        notice: `${cap(m.side)} order for ${shares} ${m.symbol} placed.`
      })
    }
  },
  view: (h, model) => {
    const si = symbolIndex(model.symbol)
    const book = books[si]!
    const price = model.prices[si]!
    const change = price - book.prev
    const pct = (change / book.prev) * 100
    const up = change >= 0
    const tone = up ? GREEN : CORAL
    const sign = change < 0 ? "-" : "+"
    const day = book.candles[L - 1]!

    // The candles, with today's candle following the live price.
    const closes = book.candles.map((c, i) => (i === L - 1 ? price : c.close))
    const start = L - model.off - model.win
    const end = L - model.off
    const avg = (n: number, i: number) => {
      if (i < n - 1) return null
      let s = 0
      for (let k = i - n + 1; k <= i; k++) s += closes[k]!
      return s / n
    }
    const rows: Row[] = []
    for (let i = start; i < end; i++) {
      const c = book.candles[i]!
      rows.push(
        i === L - 1
          ? { date: c.date, open: c.open, high: model.highs[si]!, low: model.lows[si]!, close: price, volume: c.volume + model.tick * 0.02, ma10: avg(10, i), ma40: avg(40, i) }
          : { date: c.date, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume, ma10: avg(10, i), ma40: avg(40, i) }
      )
    }
    const shown = model.hover >= 0 && model.hover < rows.length ? model.hover : rows.length - 1
    const read = rows[shown]!
    const readIndex = start + shown
    const readPrev = readIndex > 0 ? (readIndex === L ? book.prev : closes[readIndex - 1]!) : read.open
    const readPct = ((read.close - readPrev) / readPrev) * 100
    const activeRange = RANGES.find(([, n]) => n === model.win && model.off === 0)?.[0] ?? ""

    // Order form.
    const sErr = sharesError(model.shares)
    const lErr = model.kind === "limit" ? limitError(model.limit) : null
    const valid = sErr === null && lErr === null
    const unit = model.kind === "limit" ? (lErr === null ? Number(model.limit) : 0) : price
    const total = sErr === null ? Number(model.shares) * unit : 0

    const pill = (label: string, on: boolean, color: string, which: string) =>
      h.button
        .key(`avg-${which}`)
        .attr("type", "button")
        .attr("aria-pressed", on ? "true" : "false")
        .attr(
          "class",
          cn(
            "inline-flex h-10 items-center gap-2.5 rounded-full border border-border px-4 text-sm outline-none motion-safe:transition-colors focus-visible:ring-2 focus-visible:ring-ring/60",
            on ? "text-foreground" : "text-muted-foreground"
          )
        )
        .on("click", Message.Averaged({ which }))
        .children(h.span.attr("aria-hidden", "true").attr("class", "size-2.5 rounded-full").style({ background: on ? color : "transparent", border: `1.5px solid ${color}` }), label)

    const iconButton = (label: string, icon: typeof ZoomInIcon, message: ReturnType<typeof Message.Zoomed>, disabled: boolean) =>
      Button(h, { variant: "ghost", size: "icon", disabled })
        .key(label)
        .attr("aria-label", label)
        .class("size-9 rounded-lg text-muted-foreground")
        .on("click", message)
        .children(Icon(h, icon, { className: "size-4" }))

    const stat = (label: string, value: string) =>
      h.div.attr("class", "flex flex-col gap-0.5").children(h.span.attr("class", "text-xs leading-4 text-muted-foreground").children(label), h.span.attr("class", "text-xs font-medium leading-4 tabular-nums text-foreground").children(value))

    const watchRow = (b: Book, i: number) => {
      const p = model.prices[i]!
      const ch = ((p - b.prev) / b.prev) * 100
      const upRow = ch >= 0
      const selected = b.spec.id === model.symbol
      const col = upRow ? GREEN : CORAL
      return h.li.key(b.spec.id).children(
        h.button
          .attr("type", "button")
          .attr("aria-pressed", selected ? "true" : "false")
          .attr("aria-label", `${b.spec.id}, ${b.spec.short}, ${money(p)}, ${ch >= 0 ? "up" : "down"} ${Math.abs(ch).toFixed(2)} percent`)
          .attr(
            "class",
            cn(
              "grid w-full grid-cols-[minmax(0,1fr)_4rem_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none motion-safe:transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/60",
              selected && "bg-muted/60"
            )
          )
          .on("click", Message.Selected({ symbol: b.spec.id }))
          .children(
            h.span.attr("class", "min-w-0").children(
              h.span.attr("class", "block text-sm font-medium leading-5 text-foreground").children(b.spec.id),
              h.span.attr("class", "block truncate text-xs leading-4 text-muted-foreground").children(b.spec.short)
            ),
            sparkline(h, model.history[i]!, col),
            h.span.attr("class", "flex flex-col items-end gap-0.5").children(
              h.span
                .key(`pill-${b.spec.id}`)
                .attr("class", "rounded-md px-1.5 py-0.5 text-sm font-medium leading-5 text-foreground")
                .style({ background: `color-mix(in oklch, ${col} 12%, transparent)` })
                .onMount(Flash({ tick: model.tick, move: model.moves[i]! }))
                .children(RollingNumber(h, { key: `w-${b.spec.id}`, text: money(p) })),
              h.span.attr("class", "text-xs leading-4 tabular-nums").style({ color: col }).children(`${ch < 0 ? "-" : "+"}${Math.abs(ch).toFixed(2)}%`)
            )
          )
      )
    }

    return h.section
      .attr("aria-labelledby", "market-title")
      .attr("class", "w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .onMount(Ticker({ live: model.live }).pipe(Mount.map((m) => m as never)))
      .children(
        h.header.attr("class", "flex items-start justify-between gap-6 border-b border-border px-5 py-4").children(
          h.div.attr("class", "min-w-0").children(
            h.h2.attr("id", "market-title").attr("class", "flex items-baseline gap-2 text-sm leading-5").children(
              h.span.attr("class", "text-base font-semibold text-foreground").children(book.spec.id),
              h.span.attr("class", "truncate text-muted-foreground").children(book.spec.long)
            ),
            h.p.attr("class", "mt-1 flex items-baseline gap-3").children(
              RollingNumber(h, { key: "mt-price", text: money(price), className: "text-3xl font-semibold leading-9 text-foreground" }),
              h.span.attr("class", "text-sm tabular-nums").style({ color: tone }).children(
                h.span.attr("class", "sr-only").children(up ? "Up " : "Down "),
                `${sign}${Math.abs(change).toFixed(2)} (${sign}${Math.abs(pct).toFixed(2)}%) today`
              )
            ),
            h.div.attr("class", "mt-3 flex gap-6").children(
              stat("Open", money(day.open)),
              stat("High", money(model.highs[si]!)),
              stat("Low", money(model.lows[si]!)),
              stat("Volume", millions(day.volume + model.tick * 0.02))
            )
          ),
          h.label
            .attr("class", "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded-full border border-border pl-3.5 pr-2 text-sm text-foreground")
            .children(
              h.span.attr("aria-hidden", "true").attr("class", cn("size-1.5 rounded-full", model.live ? "" : "bg-muted-foreground")).style(model.live ? { background: GREEN } : {}),
              "Live",
              Switch(h, { key: "market-live", checked: model.live, onCheckedChange: (on: boolean) => Message.Lived({ on }), attrs: { "aria-label": "Live prices" } })
            )
        ),
        h.p.attr("role", "status").attr("class", "sr-only").children(model.notice),
        h.div.attr("class", "grid grid-cols-[1fr_19rem]").children(
          h.div.attr("class", "min-w-0 px-5 pb-5 pt-5").children(
            h.div.attr("class", "flex flex-wrap items-center justify-between gap-3").children(
              RangePicker(h, {
                key: "market-range",
                label: "Range",
                options: RANGES.map(([value]) => ({ value, label: value })),
                value: activeRange,
                onChange: (value) => Message.Ranged({ win: RANGES.find(([v]) => v === value)![1] })
              }),
              h.div.attr("class", "flex items-center gap-2").children(
                pill("10 day average", model.ma10, GREEN, "10"),
                pill("40 day average", model.ma40, PURPLE, "40"),
                iconButton("Zoom in", ZoomInIcon, Message.Zoomed({ factor: 0.7, anchor: 0.5 }), model.win <= MIN_WINDOW),
                iconButton("Zoom out", ZoomOutIcon, Message.Zoomed({ factor: 1 / 0.7, anchor: 0.5 }), model.win >= L)
              )
            ),
            h.p.attr("class", "mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground").attr("data-readout", "").children(
              h.span.attr("class", "font-medium text-foreground").children(monthDay.format(read.date)),
              h.span.children("Open ", h.span.attr("class", "text-foreground").children(money(read.open))),
              h.span.children("High ", h.span.attr("class", "text-foreground").children(money(read.high))),
              h.span.children("Low ", h.span.attr("class", "text-foreground").children(money(read.low))),
              h.span.children("Close ", h.span.attr("class", "text-foreground").children(money(read.close))),
              h.span.children("Volume ", h.span.attr("class", "text-foreground").children(millions(read.volume))),
              h.span.style({ color: readPct >= 0 ? GREEN : CORAL }).children(`${readPct < 0 ? "-" : "+"}${Math.abs(readPct).toFixed(2)}%`)
            ),
            h.div
              .attr("class", "relative mt-3 select-none")
              .attr("data-chart", "")
              .onMount(Interact({ shown: rows.length, start, left: PLOT.left, right: PLOT.right }).pipe(Mount.map((m) => m as never)))
              .children(
                CandlestickChart(h, {
                  key: "market-candles",
                  data: rows,
                  aspectRatio: "1.45 / 1",
                  margin: PLOT,
                  animationDuration: 0,
                  children: [
                    PricePlot({ ma10: model.ma10, ma40: model.ma40 }),
                    Candlestick({ animate: false, positiveFill: GREEN, negativeFill: CORAL }),
                    PriceFurniture({ last: rows[rows.length - 1]!.close }),
                    ChartBridge({
                      label: `Candlestick chart for ${book.spec.id}. Left and right arrows move along the candles, plus and minus zoom, page up and page down pan, zero resets. Drag across the chart to zoom to a span.`,
                      onEvent: (event) => (event.type === "hover" ? Message.Hovered({ index: event.index ?? -1 }) : undefined),
                      announce: (point) => `${monthDay.format(point.date as Date)}, close ${money(point.close as number)}`
                    })
                  ]
                })
              )
          ),
          h.div.attr("class", "flex min-w-0 flex-col border-l border-border px-5 pb-5 pt-5").children(
            h.h3.attr("class", "text-sm font-medium text-foreground").children("Watchlist"),
            h.ul.attr("class", "-mx-3 mt-3 flex flex-col").children(...books.map(watchRow)),
            h.form
              .attr("class", cn("mt-4 flex flex-col gap-4 border-t pt-4", WATCH_BORDER))
              .attr("novalidate", "")
              .on("submit", Message.Placed(), { preventDefault: true })
              .children(
                h.h3.attr("class", "text-sm font-medium text-foreground").children(`Order ${model.symbol}`),
                RangePicker(h, {
                  key: "market-side",
                  label: "Side",
                  options: [
                    { value: "buy", label: "Buy" },
                    { value: "sell", label: "Sell" }
                  ],
                  value: model.side,
                  onChange: (side) => Message.Sided({ side })
                }),
                RangePicker(h, {
                  key: "market-kind",
                  label: "Order type",
                  options: [
                    { value: "market", label: "Market" },
                    { value: "limit", label: "Limit" }
                  ],
                  value: model.kind,
                  onChange: (kind) => Message.Kinded({ kind })
                }),
                h.div.attr("class", "grid grid-cols-2 gap-4").children(
                  h.div.attr("class", "flex flex-col gap-1.5").children(
                    h.label.attr("for", "market-shares").attr("class", fieldLabel).children("Shares"),
                    Input(h, { className: "h-10 bg-background text-base tabular-nums" })
                      .attr("id", "market-shares")
                      .attr("type", "text")
                      .attr("inputmode", "numeric")
                      .attr("autocomplete", "off")
                      .attr("aria-invalid", sErr === null ? undefined : "true")
                      .attr("aria-describedby", sErr === null ? undefined : "market-shares-error")
                      .value(model.shares)
                      .on("input", ({ value }: { readonly value: string }) => Message.TypedShares({ value }))
                  ),
                  h.div.attr("class", "flex flex-col gap-1.5").children(
                    h.label.attr("for", "market-price").attr("class", fieldLabel).children(model.kind === "limit" ? "Limit price" : "Market price"),
                    model.kind === "limit"
                      ? Input(h, { className: "h-10 bg-background text-base tabular-nums" })
                        .attr("id", "market-price")
                        .attr("type", "text")
                        .attr("inputmode", "decimal")
                        .attr("autocomplete", "off")
                        .attr("aria-invalid", lErr === null ? undefined : "true")
                        .attr("aria-describedby", lErr === null ? undefined : "market-limit-error")
                        .value(model.limit)
                        .on("input", ({ value }: { readonly value: string }) => Message.TypedLimit({ value }))
                      : h.output.attr("id", "market-price").attr("class", "flex h-10 items-center text-sm font-medium text-foreground").children(RollingNumber(h, { key: "mt-market-price", text: money(price) }))
                  )
                ),
                sErr === null ? null : h.p.attr("id", "market-shares-error").attr("role", "alert").attr("class", "-mt-2 text-xs").style({ color: CORAL }).children(sErr),
                lErr === null ? null : h.p.attr("id", "market-limit-error").attr("role", "alert").attr("class", "-mt-2 text-xs").style({ color: CORAL }).children(lErr),
                h.p.attr("class", "flex items-baseline justify-between text-sm").children(
                  h.span.attr("class", "text-muted-foreground").children("Estimated total"),
                  h.span.attr("class", "font-medium text-foreground").children(RollingNumber(h, { key: "mt-total", text: fmtUsd2(total) }))
                ),
                Button(h, { disabled: !valid }).attr("type", "submit").class("h-10 w-full").children(`Place ${model.side} order`)
              ),
            h.div.attr("class", "mt-5").children(
              h.h3.attr("class", "text-sm font-medium text-foreground").children("Orders"),
              model.orders.length === 0
                ? h.p.attr("class", "mt-2 text-sm text-muted-foreground").children("No orders yet. Place one above.")
                : h.ul.attr("class", "mt-2 flex flex-col gap-2").children(
                  ...model.orders.map((o) =>
                    h.li
                      .key(`order-${o.id}`)
                      .attr("class", "flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5")
                      .children(
                        h.span.attr("class", "min-w-0").children(
                          h.span.attr("class", "block text-sm font-medium leading-5 text-foreground").children(`${cap(o.side)} ${o.shares} ${o.symbol}`),
                          h.span.attr("class", "block text-xs leading-4 tabular-nums text-muted-foreground").children(`${o.kind === "limit" && o.status === "Open" ? "Limit " : "At "}${money(o.price)}`)
                        ),
                        h.span
                          .attr("class", "rounded-full px-2 py-0.5 text-xs font-medium")
                          .style({
                            background: `color-mix(in oklch, ${o.status === "Filled" ? GREEN : PURPLE} 16%, transparent)`,
                            color: o.status === "Filled" ? GREEN : PURPLE
                          })
                          .children(o.status)
                      )
                  )
                )
            )
          )
        )
      )
  }
})

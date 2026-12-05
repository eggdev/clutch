import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Calendar, Icon, Minus, Plus, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { cents, ClockIcon, MaximizeIcon, plural, usd, usd0 } from "./_shop"

// Seat map: a curved lecture hall of 300 seats. Filter by price tier, zoom and
// drag the map, choose up to six seats, and hold them for ten minutes while
// you book. The hold is a real countdown from a clock tick, not a fixed label.

export type TierId = "front" | "middle" | "side" | "upper"

export const TIERS: ReadonlyArray<{
  readonly id: TierId
  readonly name: string
  readonly price: number
  readonly dot: string
  readonly fill: string
}> = [
  { id: "front", name: "Front", price: 48, dot: "bg-blue-400", fill: "fill-blue-400" },
  { id: "middle", name: "Middle", price: 36, dot: "bg-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]", fill: "fill-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]" },
  { id: "side", name: "Side", price: 24, dot: "bg-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]", fill: "fill-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]" },
  { id: "upper", name: "Upper", price: 18, dot: "bg-violet-300", fill: "fill-violet-300" }
]

const tierOf = (id: TierId) => TIERS.find((t) => t.id === id)!

export const MAX_SEATS = 6
export const HOLD_MS = 10 * 60 * 1000
export const FEE = 1.5

// ----- The hall ----------------------------------------------------------------

type Base = "open" | "sold" | "hold"

interface RowSpec {
  readonly row: string
  /** Seats in the left, centre and right block. */
  readonly blocks: readonly [number, number, number]
  /** The distance along the row between blocks (the aisle). */
  readonly gap: number
  /** One letter a seat: o open, s sold, h held by someone else. */
  readonly seats: string
}

const ROWS: ReadonlyArray<RowSpec> = [
  { row: "A", blocks: [5, 4, 5], gap: 12.79, seats: "sosssoosoossoo" },
  { row: "B", blocks: [5, 5, 5], gap: 18.47, seats: "ooooohoooooooos" },
  { row: "C", blocks: [6, 5, 6], gap: 24.15, seats: "hossosoooooosooss" },
  { row: "D", blocks: [7, 6, 7], gap: 18.82, seats: "sooooooosssoossososs" },
  { row: "E", blocks: [8, 7, 8], gap: 13.5, seats: "ooossooooossossoooosooo" },
  { row: "F", blocks: [8, 7, 8], gap: 30.18, seats: "soosssshoosooohoohshhso" },
  { row: "G", blocks: [9, 8, 9], gap: 24.86, seats: "hsssooooossssoohooohoosoho" },
  { row: "H", blocks: [10, 8, 10], gap: 30.54, seats: "soohooohssooososoooshosohoso" },
  { row: "I", blocks: [11, 9, 11], gap: 25.2, seats: "sosoosooosooooooosooooooossoooo" },
  { row: "J", blocks: [11, 10, 11], gap: 30.88, seats: "ssosooosoosossooooosooosoosooooh" },
  { row: "K", blocks: [12, 10, 12], gap: 36.56, seats: "soososooohssohsoooosooooossssososo" },
  { row: "L", blocks: [13, 11, 13], gap: 31.25, seats: "osososoososoosoosossoososososoohosooo" }
]

/** Row H's four wheelchair spaces. */
const WHEELCHAIR: ReadonlySet<string> = new Set(["H11", "H12", "H17", "H18"])

const PITCH = 22
const CENTRE = { x: 500, y: 20 }

export interface Seat {
  readonly id: string
  readonly row: string
  readonly rowIndex: number
  readonly col: number
  readonly n: number
  readonly x: number
  readonly y: number
  readonly angle: number
  readonly tier: TierId
  readonly wheelchair: boolean
  readonly base: Base
}

const buildSeats = (): ReadonlyArray<Seat> => {
  const out: Array<Seat> = []
  ROWS.forEach((spec, rowIndex) => {
    const radius = 140 + 26 * rowIndex
    const count = spec.blocks[0] + spec.blocks[1] + spec.blocks[2]
    let at = -((count - 1) * PITCH + 2 * (spec.gap - PITCH)) / 2
    let n = 0
    spec.blocks.forEach((size, block) => {
      for (let i = 0; i < size; i++) {
        const angle = at / radius
        const letter = spec.seats[n] ?? "o"
        n += 1
        const id = `${spec.row}${n}`
        out.push({
          id,
          row: spec.row,
          rowIndex,
          col: n - 1,
          n,
          x: CENTRE.x + radius * Math.sin(angle),
          y: CENTRE.y + radius * Math.cos(angle),
          angle,
          tier: rowIndex >= 8 ? "upper" : block === 1 ? (rowIndex < 4 ? "front" : "middle") : "side",
          wheelchair: WHEELCHAIR.has(id),
          base: letter === "s" ? "sold" : letter === "h" ? "hold" : "open"
        })
        at += PITCH
      }
      at += spec.gap - PITCH
    })
  })
  return out
}

export const SEATS = buildSeats()
const SEAT_BY_ID: ReadonlyMap<string, Seat> = new Map(SEATS.map((s) => [s.id, s]))
const ROW_SEATS: ReadonlyArray<ReadonlyArray<Seat>> = ROWS.map((spec) => SEATS.filter((s) => s.row === spec.row))

const seatName = (s: Seat) => (s.wheelchair ? `Row ${s.row}, wheelchair space ${s.n}` : `Row ${s.row}, seat ${s.n}`)

// ----- The map's view box ----------------------------------------------------------

const FULL = { x: 120, y: 24, w: 760, h: 460 }
const ZOOM_STEP = 1.6
const MAX_ZOOM = 4

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

const view = (zoom: number, cx: number, cy: number) => {
  const w = FULL.w / zoom
  const h = FULL.h / zoom
  const x = clamp(cx - w / 2, FULL.x, FULL.x + FULL.w - w)
  const y = clamp(cy - h / 2, FULL.y, FULL.y + FULL.h - h)
  return { x, y, w, h }
}

const viewBox = (zoom: number, cx: number, cy: number) => {
  const v = view(zoom, cx, cy)
  return `${v.x} ${v.y} ${v.w} ${v.h}`
}

/** The zoom and centre that fit every seat of one tier. */
const fitTier = (tier: TierId) => {
  const seats = SEATS.filter((s) => s.tier === tier)
  const xs = seats.map((s) => s.x)
  const ys = seats.map((s) => s.y)
  const x0 = Math.min(...xs) - 40
  const x1 = Math.max(...xs) + 40
  const y0 = Math.min(...ys) - 40
  const y1 = Math.max(...ys) + 40
  return {
    zoom: clamp(Math.min(FULL.w / (x1 - x0), FULL.h / (y1 - y0)), 1, MAX_ZOOM),
    cx: (x0 + x1) / 2,
    cy: (y0 + y1) / 2
  }
}

// ----- Messages ---------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  ToggledSeat: { id: Schema.String },
  SeatKey: { id: Schema.String, key: Schema.String },
  Hovered: { id: Schema.String },
  Unhovered: {},
  RemovedSeat: { id: Schema.String },
  PickedTier: { tier: Schema.String },
  Zoomed: { factor: Schema.Number },
  ResetView: {},
  PannedTo: { cx: Schema.Number, cy: Schema.Number },
  Ticked: { now: Schema.Number },
  Booked: {}
})

const NAV_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]

/** The next seat to focus for an arrow key, Home or End, or the same seat. */
const neighbour = (seat: Seat, key: string): Seat => {
  const row = ROW_SEATS[seat.rowIndex]!
  switch (key) {
    case "ArrowLeft":
      return row[Math.max(0, seat.col - 1)]!
    case "ArrowRight":
      return row[Math.min(row.length - 1, seat.col + 1)]!
    case "Home":
      return row[0]!
    case "End":
      return row[row.length - 1]!
    default: {
      const next = ROW_SEATS[seat.rowIndex + (key === "ArrowUp" ? -1 : 1)]
      if (next === undefined) return seat
      return next.reduce((best, s) => (Math.abs(s.angle - seat.angle) < Math.abs(best.angle - seat.angle) ? s : best))
    }
  }
}

// ----- Mounts -------------------------------------------------------------------------

/**
 * The map's pointer and keyboard work that the SVG itself cannot take: it moves
 * focus to the seat the model chose after an arrow key, keeps arrow keys and
 * Space from scrolling the page, pans the view box while the pointer drags
 * (reporting the end of the drag once) and swallows the click that ends a drag.
 */
const MapPointer = behavior("SeatMapPointer", { focus: Schema.String, tick: Schema.Number }, ({ node, args, send }) => {
  const last = Number(node.dataset.tick ?? "0")
  node.dataset.tick = String(args.tick)
  const frames: Array<number> = []
  if (args.tick !== last) {
    frames.push(
      requestAnimationFrame(() => node.querySelector<SVGElement>(`[data-seat="${args.focus}"]`)?.focus())
    )
  }
  const svg = node.querySelector("svg")
  let pointer = -1
  let startX = 0
  let startY = 0
  let origin = { x: 0, y: 0, w: 0, h: 0 }
  let dragging = false
  let swallow = false
  const readBox = () => {
    const [x = 0, y = 0, w = 1, h = 1] = (svg?.getAttribute("viewBox") ?? "").split(" ").map(Number)
    return { x, y, w, h }
  }
  const onDown = (event: PointerEvent) => {
    if (svg === null || (event.pointerType === "mouse" && event.button !== 0)) return
    pointer = event.pointerId
    startX = event.clientX
    startY = event.clientY
    origin = readBox()
  }
  const onMove = (event: PointerEvent) => {
    if (svg === null || event.pointerId !== pointer) return
    const dx = event.clientX - startX
    const dy = event.clientY - startY
    if (!dragging) {
      if (Math.hypot(dx, dy) < 5) return
      dragging = true
      node.setPointerCapture(event.pointerId)
    }
    const perPixel = origin.w / Math.max(1, svg.getBoundingClientRect().width)
    const x = clamp(origin.x - dx * perPixel, FULL.x, FULL.x + FULL.w - origin.w)
    const y = clamp(origin.y - dy * perPixel, FULL.y, FULL.y + FULL.h - origin.h)
    svg.setAttribute("viewBox", `${x} ${y} ${origin.w} ${origin.h}`)
  }
  const onUp = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    pointer = -1
    if (!dragging) return
    dragging = false
    swallow = true
    setTimeout(() => (swallow = false), 0)
    const box = readBox()
    send(Message.PannedTo({ cx: box.x + box.w / 2, cy: box.y + box.h / 2 }) as never)
  }
  const onClick = (event: MouseEvent) => {
    if (!swallow) return
    swallow = false
    event.stopPropagation()
    event.preventDefault()
  }
  const onKey = (event: KeyboardEvent) => {
    if (!(event.target instanceof Element) || !event.target.hasAttribute("data-seat")) return
    if (NAV_KEYS.includes(event.key) || event.key === " ") event.preventDefault()
  }
  node.addEventListener("pointerdown", onDown)
  node.addEventListener("pointermove", onMove)
  node.addEventListener("pointerup", onUp)
  node.addEventListener("pointercancel", onUp)
  node.addEventListener("click", onClick, true)
  node.addEventListener("keydown", onKey)
  return () => {
    frames.forEach(cancelAnimationFrame)
    node.removeEventListener("pointerdown", onDown)
    node.removeEventListener("pointermove", onMove)
    node.removeEventListener("pointerup", onUp)
    node.removeEventListener("pointercancel", onUp)
    node.removeEventListener("click", onClick, true)
    node.removeEventListener("keydown", onKey)
  }
})

/** While a hold is running, reports the time once a second. */
const HoldClock = behavior("SeatMapHoldClock", { active: Schema.Boolean }, ({ args, send }) => {
  if (!args.active) return undefined
  const id = setInterval(() => send(Message.Ticked({ now: Date.now() }) as never), 1000)
  return () => clearInterval(id)
})

// ----- The block ------------------------------------------------------------------------

const minutes = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`
}

export const SeatMap = Html.component({
  name: "SeatMapBlock",
  model: Schema.Struct({
    tier: Schema.String,
    zoom: Schema.Number,
    cx: Schema.Number,
    cy: Schema.Number,
    picks: Schema.Array(Schema.String),
    taken: Schema.Array(Schema.String),
    focus: Schema.String,
    tick: Schema.Number,
    hover: Schema.String,
    endsAt: Schema.Number,
    now: Schema.Number,
    status: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    tier: "",
    zoom: 1,
    cx: FULL.x + FULL.w / 2,
    cy: FULL.y + FULL.h / 2,
    picks: [],
    taken: [],
    focus: "A7",
    tick: 0,
    hover: "",
    endsAt: 0,
    now: Date.now(),
    status: ""
  }),
  update: {
    ToggledSeat: ($, { id }) => {
      const seat = SEAT_BY_ID.get(id)
      if (seat === undefined) return $.model
      const m = $.model
      if (m.picks.includes(id)) {
        const picks = m.picks.filter((p) => p !== id)
        return $.evolve({ picks, focus: id, status: `Removed ${seatName(seat).toLowerCase()}.`, ...(picks.length === 0 ? { endsAt: 0 } : {}) })
      }
      if (seat.base !== "open" || m.taken.includes(id)) return $.evolve({ focus: id })
      if (m.picks.length >= MAX_SEATS) return $.evolve({ focus: id, status: `You can choose up to ${plural(MAX_SEATS, "seat").replace("6 ", "six ")}.` })
      const now = Date.now()
      return $.evolve({
        picks: [id, ...m.picks],
        focus: id,
        status: `Chose ${seatName(seat).toLowerCase()}.`,
        ...(m.picks.length === 0 ? { endsAt: now + HOLD_MS, now } : {})
      })
    },
    SeatKey: ($, { id, key }) => {
      const seat = SEAT_BY_ID.get(id)
      if (seat === undefined) return $.model
      const next = neighbour(seat, key)
      const v = view($.model.zoom, $.model.cx, $.model.cy)
      const inside = next.x >= v.x + 12 && next.x <= v.x + v.w - 12 && next.y >= v.y + 12 && next.y <= v.y + v.h - 12
      return $.evolve({
        focus: next.id,
        hover: next.id,
        tick: $.model.tick + 1,
        ...(inside ? {} : { cx: next.x, cy: next.y })
      })
    },
    Hovered: ($, { id }) => ($.model.hover === id ? $.model : $.evolve({ hover: id })),
    Unhovered: ($) => ($.model.hover === "" ? $.model : $.evolve({ hover: "" })),
    RemovedSeat: ($, { id }) => {
      const seat = SEAT_BY_ID.get(id)
      const picks = $.model.picks.filter((p) => p !== id)
      return $.evolve({
        picks,
        status: seat === undefined ? "" : `Removed ${seatName(seat).toLowerCase()}.`,
        ...(picks.length === 0 ? { endsAt: 0 } : {})
      })
    },
    PickedTier: ($, { tier }) => {
      if ($.model.tier === tier || tier === "") return $.evolve({ tier: "", zoom: 1, cx: FULL.x + FULL.w / 2, cy: FULL.y + FULL.h / 2 })
      return $.evolve({ tier, ...fitTier(tier as TierId) })
    },
    Zoomed: ($, { factor }) => $.evolve({ zoom: clamp($.model.zoom * factor, 1, MAX_ZOOM) }),
    ResetView: ($) => $.evolve({ zoom: 1, cx: FULL.x + FULL.w / 2, cy: FULL.y + FULL.h / 2 }),
    PannedTo: ($, { cx, cy }) => $.evolve({ cx, cy }),
    Ticked: ($, { now }) => {
      if ($.model.endsAt === 0) return $.evolve({ now })
      if (now < $.model.endsAt) return $.evolve({ now })
      return $.evolve({ now, picks: [], endsAt: 0, status: "Your hold ran out. The seats are open again." })
    },
    Booked: ($) => {
      const n = $.model.picks.length
      if (n === 0) return $.model
      return $.evolve({
        taken: [...$.model.taken, ...$.model.picks],
        picks: [],
        endsAt: 0,
        status: `Booked ${plural(n, "seat")}. The tickets are on their way to your inbox.`
      })
    }
  },
  view: (h, model) => {
    const picked = new Set(model.picks)
    const taken = new Set(model.taken)
    const left = (tier: TierId) =>
      SEATS.filter((s) => s.tier === tier && s.base === "open" && !picked.has(s.id) && !taken.has(s.id)).length

    // Attribute values are strings: the renderer's patch drops a number-valued attribute the first time a sibling changes.
    const shape = (tag: string, attrs: Record<string, string | number>) =>
      (tag === "text" ? (h as any).el("text") : (h as any)[tag]).attrs(
        Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)]))
      )

    const seatNode = (s: Seat) => {
      const chosen = picked.has(s.id)
      const kind: "chosen" | "sold" | "hold" | "open" = chosen ? "chosen" : s.base === "sold" || taken.has(s.id) ? "sold" : s.base === "hold" ? "hold" : "open"
      const tier = tierOf(s.tier)
      const status = { chosen: "chosen", sold: "sold", hold: "on hold for someone else", open: "open" }[kind]
      const label = `${seatName(s)}, ${tier.name}, ${usd0(tier.price)}, ${status}`
      const disabled = kind === "sold" || kind === "hold"
      const dim = model.tier !== "" && model.tier !== s.tier && kind === "open"
      const cls = cn(
        "outline-none motion-safe:transition-opacity focus-visible:stroke-foreground",
        disabled ? "cursor-not-allowed" : "cursor-pointer hover:stroke-foreground",
        kind === "hold" ? "fill-card stroke-muted-foreground" : "stroke-transparent",
        kind === "sold" && "fill-border",
        kind === "chosen" && "fill-foreground",
        kind === "open" && tier.fill,
        dim && "opacity-25"
      )
      const common = {
        "data-seat": s.id,
        role: "checkbox",
        "aria-checked": chosen ? "true" : "false",
        "aria-disabled": disabled ? "true" : "false",
        "aria-label": label,
        tabindex: model.focus === s.id ? "0" : "-1",
        "stroke-width": "3",
        class: cls
      }
      const node =
        s.wheelchair && kind !== "sold"
          ? shape("rect", { ...common, x: s.x - 7, y: s.y - 7, width: 14, height: 14, rx: 3.5 })
          : shape("circle", { ...common, cx: s.x, cy: s.y, r: kind === "sold" ? 5 : 7.5 })
      return node
        .key(s.id)
        .on("click", Message.ToggledSeat({ id: s.id }))
        .on("keydown", ({ key }: { readonly key: string }) => {
          if (key === "Enter" || key === " ") return Message.ToggledSeat({ id: s.id })
          if (NAV_KEYS.includes(key)) return Message.SeatKey({ id: s.id, key })
          if (key === "Escape" && model.hover !== "") return Message.Unhovered()
          return undefined
        })
        .on("mouseenter", Message.Hovered({ id: s.id }))
        .on("mouseleave", Message.Unhovered())
    }

    const checkMark = (s: Seat) =>
      shape("path", {
        "aria-hidden": "true",
        d: `M ${s.x - 3.2} ${s.y + 0.2} l 2.2 2.2 l 4.2 -4.6`,
        fill: "none",
        class: "pointer-events-none stroke-background",
        "stroke-width": "1.8",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }).key(`check-${s.id}`)

    const tooltip = () => {
      const s = SEAT_BY_ID.get(model.hover)
      if (s === undefined) return ""
      const kind = picked.has(s.id) ? "chosen" : s.base === "sold" || taken.has(s.id) ? "sold" : s.base === "hold" ? "on hold" : usd0(tierOf(s.tier).price)
      const text = `${seatName(s)}, ${kind}`
      const w = text.length * 6.4 + 20
      return (h as any).el("g")
        .attrs({ "aria-hidden": "true", class: "pointer-events-none", transform: `translate(${s.x} ${s.y - 16})` })
        .key("tooltip")
        .children(
          shape("rect", { x: -w / 2, y: -26, width: w, height: 22, rx: 6, class: "fill-popover stroke-border", "stroke-width": "1" }),
          shape("text", { y: -11, "text-anchor": "middle", class: "fill-popover-foreground text-xs font-medium" }).children(text)
        )
    }

    const map = (h.svg as any)
      .attrs({
        role: "group",
        "aria-label": "Hall map. Use the arrow keys to move between seats, and Enter or Space to choose one.",
        class: "block h-auto w-full cursor-grab touch-pan-y select-none active:cursor-grabbing",
        viewBox: viewBox(model.zoom, model.cx, model.cy)
      })
      .children(
        (h as any).el("g").children(
          shape("path", {
            d: "M 572.27 100.26 A 108 108 0 0 1 427.73 100.26 L 465.21 58.64 A 52 52 0 0 0 534.79 58.64 Z",
            class: "fill-muted stroke-border",
            "stroke-width": "1"
          }),
          shape("text", { x: 500, y: 108, "text-anchor": "middle", class: "fill-muted-foreground text-xs font-medium" }).children("Stage"),
          shape("text", { "aria-hidden": "true", x: 237, y: 376, "text-anchor": "middle", class: "fill-muted-foreground text-xs" }).children("Left"),
          shape("text", { "aria-hidden": "true", x: 500, y: 478, "text-anchor": "middle", class: "fill-muted-foreground text-xs" }).children("Centre"),
          shape("text", { "aria-hidden": "true", x: 763, y: 376, "text-anchor": "middle", class: "fill-muted-foreground text-xs" }).children("Right"),
          SEATS.map(seatNode),
          model.picks.map((id) => checkMark(SEAT_BY_ID.get(id)!)),
          tooltip()
        )
      )

    const zoomButton = (label: string, icon: any, message: unknown, disabled = false) =>
      Button(h, { variant: "outline", size: "icon-sm" })
        .key(label)
        .attr("aria-label", label)
        .disabled(disabled)
        .on("click", message as never)
        .children(Icon(h, icon, { className: "size-4" }))

    const mapBox = h.div
      .attr("class", "relative overflow-hidden rounded-xl border border-border")
      .onMount(MapPointer({ focus: model.focus, tick: model.tick }))
      .children(
        map,
        h.div
          .attr("role", "group")
          .attr("aria-label", "Zoom")
          .attr("class", "absolute right-2 bottom-2 flex flex-col gap-1")
          .children(
            zoomButton("Zoom in", Plus, Message.Zoomed({ factor: ZOOM_STEP }), model.zoom >= MAX_ZOOM - 0.001),
            zoomButton("Zoom out", Minus, Message.Zoomed({ factor: 1 / ZOOM_STEP }), model.zoom <= 1.001),
            zoomButton("Show the whole hall", MaximizeIcon, Message.ResetView())
          )
      )

    const legend = h.ul
      .attr("aria-label", "Seat key")
      .attr("class", "flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground")
      .children(
        h.li.key("yours").attr("class", "flex items-center gap-1.5").children(
          (h.svg as any).attrs({ "aria-hidden": "true", viewBox: "0 0 16 16", class: "size-4" }).children(
            shape("circle", { cx: 8, cy: 8, r: 7, class: "fill-foreground" }),
            shape("path", { d: "M4.8 8.2l2.2 2.2 4.2-4.6", fill: "none", class: "stroke-background", "stroke-width": "1.8", "stroke-linecap": "round" })
          ),
          "Your seat"
        ),
        h.li.key("hold").attr("class", "flex items-center gap-1.5").children(
          (h.svg as any).attrs({ "aria-hidden": "true", viewBox: "0 0 16 16", class: "size-4" }).children(
            shape("circle", { cx: 8, cy: 8, r: 6, class: "fill-card stroke-muted-foreground", "stroke-width": "2" })
          ),
          "On hold"
        ),
        h.li.key("sold").attr("class", "flex items-center gap-1.5").children(
          (h.svg as any).attrs({ "aria-hidden": "true", viewBox: "0 0 16 16", class: "size-4" }).children(
            shape("circle", { cx: 8, cy: 8, r: 4.5, class: "fill-border" })
          ),
          "Sold"
        ),
        h.li.key("wheelchair").attr("class", "flex items-center gap-1.5").children(
          (h.svg as any).attrs({ "aria-hidden": "true", viewBox: "0 0 16 16", class: "size-4" }).children(
            shape("rect", { x: 1.5, y: 1.5, width: 13, height: 13, rx: 3.5, class: "fill-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]" })
          ),
          "Wheelchair space"
        )
      )

    const lines = model.picks.map((id) => {
      const s = SEAT_BY_ID.get(id)!
      const tier = tierOf(s.tier)
      return h.li.key(id).attr("class", "flex items-center justify-between gap-3 py-2.5 text-sm").children(
        h.span.attr("class", "min-w-0").children(seatName(s), h.span.attr("class", "text-muted-foreground").children(`, ${tier.name}`)),
        h.span.attr("class", "flex shrink-0 items-center gap-2").children(
          h.span.attr("class", "tabular-nums").children(usd(tier.price)),
          Button(h, { variant: "ghost", size: "icon-sm", className: "size-6" })
            .attr("aria-label", `Remove ${seatName(s).toLowerCase()}`)
            .on("click", Message.RemovedSeat({ id }))
            .children(Icon(h, X, { className: "size-3.5" }))
        )
      )
    })

    const subtotal = cents(model.picks.reduce((sum, id) => sum + tierOf(SEAT_BY_ID.get(id)!.tier).price, 0))
    const fee = cents(model.picks.length * FEE)
    const remaining = model.endsAt - model.now

    const panel = h.div.attr("class", "border-t border-border p-4 @3xl:border-l").children(
      h.div.attr("class", "flex flex-col gap-3").children(
        h.div.attr("class", "flex flex-wrap items-center justify-between gap-2").children(
          h.h3
            .attr("class", "text-sm font-medium")
            .children("Your seats ", h.span.attr("class", "font-normal text-muted-foreground").children(`${model.picks.length} of ${MAX_SEATS}`)),
          model.endsAt !== 0
            ? h.span
                .key("hold-timer")
                .attr("role", "timer")
                .attr("class", "flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums")
                .children(Icon(h, ClockIcon, { className: "size-4" }), `Held for ${minutes(remaining)}`)
            : ""
        ),
        model.picks.length === 0
          ? h.p
              .attr("class", "max-w-60 text-sm text-muted-foreground")
              .children("Choose up to six seats on the map. We hold them for ten minutes while you book.")
          : h.ul.attr("aria-label", "Chosen seats").attr("class", "flex flex-col divide-y divide-border border-b border-border").children(lines),
        h.dl.attr("class", "flex flex-col gap-1 text-sm").children(
          h.div.key("fee").attr("class", "flex justify-between").children(
            h.dt.attr("class", "text-muted-foreground").children(`Booking fee, ${usd(FEE)} a seat`),
            h.dd.children(RollingNumber(h, { key: "seat-map-fee", text: usd(fee) }))
          ),
          h.div.key("total").attr("class", "flex items-baseline justify-between").children(
            h.dt.attr("class", "font-medium").children("Total"),
            h.dd.children(RollingNumber(h, { key: "seat-map-total", text: usd(cents(subtotal + fee)), className: "text-lg font-semibold" }))
          )
        ),
        h.p.attr("role", "status").attr("class", "min-h-5 text-sm text-muted-foreground").children(model.status),
        Button(h, { className: "h-9 w-full px-4" })
          .disabled(model.picks.length === 0)
          .on("click", Message.Booked())
          .children(model.picks.length === 0 ? "Choose a seat to book" : `Book ${plural(model.picks.length, "seat")}`)
      )
    )

    return h.section
      .attr("aria-labelledby", "seat-map-title")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(HoldClock({ active: model.endsAt !== 0 }))
      .children(
        h.header.attr("class", "flex items-center gap-3 border-b border-border px-5 py-4").children(
          h.span
            .attr("aria-hidden", "true")
            .attr("class", "grid size-11 shrink-0 place-items-center rounded-xl bg-blue-400/15 text-blue-400")
            .children(Icon(h, Calendar, { className: "size-5" })),
          h.div.attr("class", "min-w-0").children(
            h.h2.attr("id", "seat-map-title").attr("class", "truncate text-base font-semibold").children("Steady hands: a suturing workshop"),
            h.p.attr("class", "text-sm text-muted-foreground").children("Sat Nov 21, 10:00 am, Calder Lecture Theatre, Whitby")
          )
        ),
        h.div.attr("role", "group").attr("aria-label", "Price tiers").attr("class", "flex gap-2 overflow-x-auto px-5 py-3").children(
          TIERS.map((t) =>
            Button(h, { variant: model.tier === t.id ? "secondary" : "outline", size: "sm", className: "shrink-0 gap-1.5 px-3 text-sm font-semibold" })
              .key(t.id)
              .attr("aria-pressed", model.tier === t.id ? "true" : "false")
              .on("click", Message.PickedTier({ tier: t.id }))
              .children(
                h.span.attr("aria-hidden", "true").attr("class", cn("size-2.5 rounded-full", t.dot)),
                t.name,
                h.span.attr("class", "font-normal").children(usd0(t.price)),
                h.span.attr("class", "font-normal text-muted-foreground").children(`${left(t.id)} left`)
              )
          )
        ),
        h.div.attr("class", "grid @3xl:grid-cols-[1fr_19rem]").children(
          h.div.attr("class", "flex min-w-0 flex-col gap-3 border-t border-border p-4").children(mapBox, legend),
          panel
        )
      )
  }
})

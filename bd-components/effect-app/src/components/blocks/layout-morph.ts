import { animate } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Check, Icon, X } from "@/lib/icons"
import { firstStyle, motion, motionEl, reducedMotion, springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { clamp, dataHues, FocusWhen, lerp, Shell, smoothstep } from "./_motion-kit"

// Layout morph: twelve rooms that fly between six layouts (grid, masonry,
// list, stack, carousel, helix). Each card is one element that keeps its
// identity across layouts and springs to its next box, so the move is the
// card travelling, not a cross fade. Opening a card grows that same box into
// its detail and closing shrinks it back onto the card.
//
// On a card: Left and Right change the layout, Up and Down move between
// rooms (Home and End jump to the first and last), Enter opens it. In the
// layout switch the arrow keys move the selection with focus. In an open
// detail Escape closes it and Tab stays inside.

// -----------------------------------------------------------------------------
// Data
// -----------------------------------------------------------------------------

type Art = "bed" | "studio" | "pair" | "lounge" | "price"

interface Room {
  readonly name: string
  readonly building: string
  readonly price: number
  readonly seats: number
  readonly blurb: string
  /** Index into `hues`. */
  readonly hue: number
  readonly art: Art
  /** Height of the masonry card's picture as a multiple of its width. */
  readonly tall: number
}

const hues = dataHues

const rooms: ReadonlyArray<Room> = [
  { name: "Treatment room 1", building: "Harbour Street", price: 18, seats: 2, hue: 0, art: "bed", tall: 1.0833,
    blurb: "A couch, a sink and a window onto the quay. Booked most mornings by physios." },
  { name: "Quiet consult", building: "Mill Lane", price: 14, seats: 3, hue: 3, art: "price", tall: 0.4746,
    blurb: "Two chairs and a low table, with sound proofing for talking therapies." },
  { name: "Movement studio", building: "Northgate", price: 26, seats: 8, hue: 1, art: "studio", tall: 1.1659,
    blurb: "A sprung floor, mats and mirrors for group rehab classes." },
  { name: "Hot desk", building: "Harbour Street", price: 6, seats: 1, hue: 2, art: "price", tall: 0.4333,
    blurb: "A desk by the window for writing up notes between visits." },
  { name: "Consult room 2", building: "Orchard Road", price: 15, seats: 3, hue: 4, art: "pair", tall: 1.1246,
    blurb: "A bright room with a desk and two chairs, close to reception." },
  { name: "Waiting lounge", building: "The Quay", price: 10, seats: 12, hue: 0, art: "lounge", tall: 1.1659,
    blurb: "A lounge for a pop-up clinic day, with its own check-in screen." },
  { name: "Dental bay", building: "Mill Lane", price: 32, seats: 2, hue: 1, art: "price", tall: 0.4333,
    blurb: "A fitted chair and lamp, cleaned and checked between every booking." },
  { name: "Treatment room 3", building: "Northgate", price: 18, seats: 2, hue: 2, art: "bed", tall: 1.1246,
    blurb: "The same set-up as room 1, on the ground floor with step-free access." },
  { name: "Group room", building: "Orchard Road", price: 22, seats: 10, hue: 4, art: "price", tall: 0.5159,
    blurb: "A circle of chairs for support groups and antenatal classes." },
  { name: "Recovery studio", building: "The Quay", price: 24, seats: 6, hue: 3, art: "studio", tall: 1.0833,
    blurb: "A smaller studio with bikes and a balance rail." },
  { name: "Phone booth", building: "Harbour Street", price: 4, seats: 1, hue: 0, art: "price", tall: 0.4746,
    blurb: "A booth for video visits, with a ring light and a good microphone." },
  { name: "Family consult", building: "Mill Lane", price: 16, seats: 5, hue: 1, art: "pair", tall: 1.1659,
    blurb: "Room for a parent, a child and a pushchair, with toys in the corner." }
]

const LAYOUTS = [
  { id: "grid", label: "Grid" },
  { id: "masonry", label: "Masonry" },
  { id: "list", label: "List" },
  { id: "stack", label: "Stack" },
  { id: "carousel", label: "Carousel" },
  { id: "helix", label: "Helix" }
] as const

type LayoutId = (typeof LAYOUTS)[number]["id"]

const layoutIndex = (id: string) => Math.max(0, LAYOUTS.findIndex((l) => l.id === id))

// -----------------------------------------------------------------------------
// Geometry: where each card sits in each layout, in pixels
// -----------------------------------------------------------------------------

const GAP = 12
const TEXT = 62 // the name and the line under it, with padding
const ROW = 60
const ROW_GAP = 8
const STACK = { w: 240, h: 276, top: 16 }
const HELIX = { w: 176, h: 202.4, top: 80, radius: 256 }
const DIALOG_HEIGHT = 416

interface Pose {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly scale: number
  readonly rotate: number
  readonly rotateY: number
  readonly z: number
  readonly opacity: number
  readonly layer: number
}

interface Layout {
  readonly poses: ReadonlyArray<Pose>
  readonly height: number
}

const flat = (x: number, y: number, w: number, h: number, layer = 1): Pose => ({
  x, y, w, h, scale: 1, rotate: 0, rotateY: 0, z: 0, opacity: 1, layer
})

const columnsFor = (width: number) => clamp(Math.floor((width + GAP) / (200 + GAP)), 1, 4)

const layoutOf = (id: string, width: number, active: number): Layout => {
  const n = rooms.length
  const mod = (i: number) => (((i - active) % n) + n) % n
  switch (id) {
    case "masonry": {
      const cols = columnsFor(width)
      const w = (width - (cols - 1) * GAP) / cols
      const bottoms = Array.from({ length: cols }, () => 0)
      const poses = rooms.map((room) => {
        let c = 0
        for (let k = 1; k < cols; k++) if (bottoms[k]! < bottoms[c]! - 0.001) c = k
        const h = TEXT + w * room.tall
        const y = bottoms[c]!
        bottoms[c] = y + h + GAP
        return flat(c * (w + GAP), y, w, h)
      })
      return { poses, height: Math.max(...bottoms) - GAP }
    }
    case "list": {
      const poses = rooms.map((_, i) => flat(0, i * (ROW + ROW_GAP), width, ROW))
      return { poses, height: n * ROW + (n - 1) * ROW_GAP }
    }
    case "stack": {
      const left = (width - STACK.w) / 2
      const poses = rooms.map((_, i) => {
        const d = mod(i)
        return {
          x: left + 8 * d,
          y: STACK.top + 11.2 * d,
          w: STACK.w,
          h: STACK.h,
          scale: 1 - 0.04 * d,
          rotate: (d % 2 === 1 ? -1 : 1) * 1.5 * d,
          rotateY: 0,
          z: 0,
          opacity: d < 5 ? 1 : 0,
          layer: n - d
        }
      })
      return { poses, height: 356 }
    }
    case "carousel": {
      const left = (width - STACK.w) / 2
      const poses = rooms.map((_, i) => {
        const d = i - active
        return {
          x: left + 187.2 * d,
          y: STACK.top,
          w: STACK.w,
          h: STACK.h,
          scale: d === 0 ? 1 : 0.86,
          rotate: 0,
          rotateY: 0,
          z: 0,
          opacity: Math.abs(d) <= 2 ? 1 : 0,
          layer: n - Math.abs(d)
        }
      })
      return { poses, height: 308 }
    }
    case "helix": {
      const left = (width - HELIX.w) / 2
      const poses = rooms.map((_, i) => {
        const d = ((i - active + n / 2) % n + n) % n - n / 2
        const angle = (30 * d * Math.PI) / 180
        return {
          x: left + HELIX.radius * Math.sin(angle),
          y: HELIX.top + 14.4 * d,
          w: HELIX.w,
          h: HELIX.h,
          scale: 1,
          rotate: 0,
          rotateY: 30 * d,
          z: -HELIX.radius * (1 - Math.cos(angle)),
          opacity: Math.abs(d) <= 3 ? 1 : 0,
          layer: Math.round(100 * (1 + Math.cos(angle)))
        }
      })
      return { poses, height: 394.4 }
    }
    default: {
      const cols = columnsFor(width)
      const w = (width - (cols - 1) * GAP) / cols
      const h = w * 1.05
      const poses = rooms.map((_, i) => flat((i % cols) * (w + GAP), Math.floor(i / cols) * (h + GAP), w, h))
      const rows = Math.ceil(n / cols)
      return { poses, height: rows * h + (rows - 1) * GAP }
    }
  }
}

/** The box a card fills on screen: the pose's box, scaled about its centre. */
const boxOf = (id: string, width: number, active: number, index: number): ReadonlyArray<number> => {
  const p = layoutOf(id, width, active).poses[index]!
  const w = p.w * p.scale
  const h = p.h * p.scale
  return [p.x + p.w / 2 - w / 2, p.y + p.h / 2 - h / 2, w, h]
}

// Where the cards start before they fly into the first layout: one pile.
const PILE = { w: 232, h: 244 }
const pile = (i: number): Record<string, number> => ({
  width: PILE.w,
  height: PILE.h,
  x: 0,
  y: 0,
  scale: 1,
  rotate: ((i % 5) - 2) * 0.8,
  rotateY: 0,
  z: 0,
  opacity: 1,
  zIndex: i + 1
})

const target = (p: Pose): Record<string, number> => ({
  width: p.w,
  height: p.h,
  x: p.x,
  y: p.y,
  scale: p.scale,
  rotate: p.rotate,
  rotateY: p.rotateY,
  z: p.z,
  opacity: p.opacity,
  zIndex: p.layer
})

// The cards spring about as fast as the showcase's: half way in a tenth of a
// second, settled in about a third.
const CARD_SPRING = { type: "spring" as const, stiffness: 250, damping: 28 }
const DIALOG_SPRING = { type: "spring" as const, stiffness: 300, damping: 30, restDelta: 0.001, restSpeed: 0.01 }

// -----------------------------------------------------------------------------
// Messages
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Measured: { width: Schema.Number },
  Picked: { layout: Schema.String, focus: Schema.Boolean },
  Stepped: { by: Schema.Number },
  Moved: { to: Schema.Number },
  Opened: { index: Schema.Number },
  CloseRequested: {},
  Closed: {},
  Requested: { index: Schema.Number }
})

// -----------------------------------------------------------------------------
// Behaviors
// -----------------------------------------------------------------------------

/** Reports the gallery's width, now and whenever it changes. */
const GalleryWidth = behavior("LayoutMorphWidth", {}, ({ node, send }) => {
  let last = -1
  const report = () => {
    const width = Math.round(node.clientWidth * 100) / 100
    if (width > 0 && width !== last) {
      last = width
      send(Message.Measured({ width }) as never)
    }
  }
  report()
  const observer = new ResizeObserver(report)
  observer.observe(node)
  return () => observer.disconnect()
})

/**
 * The detail dialog's box: opens from the card's box to the full detail and,
 * when `closing` turns true, back onto the card, then reports `Closed`. One
 * progress value drives the box, the corner radius and how far the info panel
 * has opened. Escape closes, Tab stays inside, focus starts on the close
 * button.
 */
const Dialog = behavior(
  "LayoutMorphDialog",
  {
    left: Schema.Number,
    top: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
    toWidth: Schema.Number,
    toHeight: Schema.Number,
    closing: Schema.Boolean
  },
  ({ node, args, send }) => {
    let current = args
    let p = 0
    let controls: { stop: () => void } | undefined
    let wasClosing = false
    // The card's box is fixed while the dialog is open: closing reads the
    // latest args, opening used the first.
    const origin = { left: args.left, top: args.top, width: args.width, height: args.height }
    const previousFocus = document.activeElement

    const paint = (v: number) => {
      p = v
      const k = clamp(v, 0, 1)
      node.style.left = `${lerp(origin.left, 0, v)}px`
      node.style.top = `${lerp(origin.top, 0, v)}px`
      node.style.width = v >= 1 ? "100%" : `${lerp(origin.width, current.toWidth, v)}px`
      node.style.height = `${lerp(origin.height, current.toHeight, v)}px`
      node.style.borderRadius = `${lerp(12, 16, k)}px`
      node.style.setProperty("--p", String(k))
      node.style.setProperty("--po", String(smoothstep(0.3, 0.75, k)))
    }
    const drive = (to: number, done?: () => void) => {
      controls?.stop()
      if (reducedMotion()) {
        paint(to)
        done?.()
        return
      }
      const handle = animate(p, to, {
        ...DIALOG_SPRING,
        onUpdate: paint,
        onComplete: () => {
          paint(to)
          done?.()
        }
      } as never)
      controls = { stop: () => handle.stop() }
    }

    paint(0)
    drive(1)
    const focusable = () =>
      [...node.querySelectorAll<HTMLElement>("button:not([disabled])")].filter((b) => b.offsetParent !== null || true)
    requestAnimationFrame(() => node.querySelector<HTMLElement>("[data-close]")?.focus())

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        send(Message.CloseRequested() as never)
        return
      }
      if (event.key !== "Tab") return
      const items = focusable()
      if (items.length === 0) return
      const first = items[0]!
      const last = items[items.length - 1]!
      const inside = node.contains(document.activeElement)
      if (!inside) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey)

    const cleanup = () => {
      controls?.stop()
      document.removeEventListener("keydown", onKey)
      void previousFocus
    }
    cleanup.update = (next: typeof args) => {
      current = next
      if (next.closing && !wasClosing) {
        wasClosing = true
        origin.left = next.left
        origin.top = next.top
        origin.width = next.width
        origin.height = next.height
        // Leave the "100%" width: closing starts from the real pixel box.
        node.style.width = `${current.toWidth}px`
        drive(0, () => send(Message.Closed() as never))
      } else if (!next.closing && !wasClosing && p >= 1) {
        node.style.width = "100%"
      }
    }
    return cleanup
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// Drawing
// -----------------------------------------------------------------------------

const svgAttrs = (attrs: Record<string, string>) => attrs as never

/** The room picture: a flat scene in the room's hue. */
const Picture = <M>(h: Html.H<M>, room: Room, className: string) => {
  const mix = (pct: number) => `color-mix(in oklch, var(--hue) ${pct}%, var(--card))`
  const shapes =
    room.art === "bed"
      ? [
          h.rect.key("a").attrs(svgAttrs({ x: "14", y: "48", width: "56", height: "10", rx: "3", fill: "var(--hue)" })),
          h.rect.key("b").attrs(svgAttrs({ x: "14", y: "42", width: "16", height: "8", rx: "3", fill: mix(55) })),
          h.path.key("c").attrs(svgAttrs({ d: "M20 58v12M64 58v12", stroke: "var(--hue)", "stroke-width": "2.5", "stroke-linecap": "round" }))
        ]
      : room.art === "studio"
      ? [
          h.rect.key("a").attrs(svgAttrs({ x: "10", y: "66", width: "32", height: "7", rx: "3", fill: "var(--hue)" })),
          h.rect.key("b").attrs(svgAttrs({ x: "48", y: "66", width: "32", height: "7", rx: "3", fill: mix(55) })),
          h.circle.key("c").attrs(svgAttrs({ cx: "98", cy: "62", r: "10", fill: "var(--hue)" })),
          h.rect.key("d").attrs(svgAttrs({ x: "10", y: "14", width: "4", height: "46", rx: "1", fill: mix(55) }))
        ]
      : room.art === "pair"
      ? [
          h.rect.key("a").attrs(svgAttrs({ x: "16", y: "40", width: "18", height: "22", rx: "4", fill: "var(--hue)" })),
          h.rect.key("b").attrs(svgAttrs({ x: "52", y: "40", width: "18", height: "22", rx: "4", fill: "var(--hue)" })),
          h.rect.key("c").attrs(svgAttrs({ x: "36", y: "56", width: "14", height: "4", rx: "1", fill: mix(55) })),
          h.path.key("d").attrs(svgAttrs({ d: "M38 60v10M48 60v10", stroke: "var(--hue)", "stroke-width": "1.5" }))
        ]
      : [
          h.rect.key("a").attrs(svgAttrs({ x: "10", y: "50", width: "62", height: "9", rx: "3", fill: "var(--hue)" })),
          h.path.key("b").attrs(svgAttrs({ d: "M16 59v11M66 59v11", stroke: "var(--hue)", "stroke-width": "2.5", "stroke-linecap": "round" })),
          h.rect.key("c").attrs(svgAttrs({ x: "88", y: "56", width: "12", height: "14", rx: "2", fill: mix(55) })),
          h.circle.key("d").attrs(svgAttrs({ cx: "94", cy: "48", r: "9", fill: "var(--hue)" }))
        ]
  return h.svg
    .attrs(svgAttrs({ viewBox: "0 0 120 90", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" }))
    .class(className)
    .children(
      h.rect.key("sky").attrs(svgAttrs({ width: "120", height: "90", fill: mix(22) })),
      h.rect.key("floor").attrs(svgAttrs({ x: "0", y: "62", width: "120", height: "28", fill: mix(55), opacity: "0.45" })),
      h.rect.key("window").attrs(svgAttrs({ x: "78", y: "12", width: "28", height: "26", rx: "2", fill: "var(--card)", opacity: "0.8" })),
      h.path.key("frame").attrs(svgAttrs({ d: "M92 12v26M78 25h28", stroke: "var(--hue)", "stroke-width": "1.2", opacity: "0.5" })),
      ...shapes
    )
}

/** A room with no picture shows its price large on a tinted tile. */
const hueStyle = (room: Room) => ({ "--hue": hues[room.hue]! })

const Tile = <M>(h: Html.H<M>, room: Room, className: string, content: string = `$${room.price}`) =>
  h.span
    .class(cn("bg-[color-mix(in_oklch,var(--hue)_15%,transparent)] text-(--hue)", className))
    .children(content)

const hasPicture = (room: Room) => room.art !== "price"

const priceLine = (room: Room) => `$${room.price} an hour`

const CardFace = <M>(h: Html.H<M>, room: Room, list: boolean) =>
  list
    ? h.span.class("flex size-full items-center gap-3 bg-card p-2 text-left").style(hueStyle(room)).children(
        h.span
          .class("relative block h-full w-16 shrink-0 overflow-hidden rounded-md")
          .children(
            hasPicture(room)
              ? Picture(h, room, "size-full")
              : h.span.class("block size-full bg-[color-mix(in_oklch,var(--hue)_15%,var(--card))]")
          ),
        h.span.class("flex min-w-0 flex-1 flex-col text-left").children(
          h.span.class("truncate text-sm font-medium").children(room.name),
          h.span.class("truncate text-xs text-muted-foreground").children(room.building)
        ),
        h.span.class("shrink-0 pr-0 text-sm font-semibold tabular-nums").children(priceLine(room))
      )
    : h.span.class("flex size-full flex-col bg-card text-left").style(hueStyle(room)).children(
        hasPicture(room)
          ? h.span.class("block min-h-0 flex-1 overflow-hidden").children(Picture(h, room, "size-full"))
          : Tile(h, room, "flex flex-1 items-end px-3 pt-3 text-3xl font-semibold tracking-tight tabular-nums"),
        h.span.class("flex flex-col gap-0.5 p-3").children(
          h.span.class("truncate text-sm font-medium").children(room.name),
          h.span
            .class("truncate text-xs text-muted-foreground")
            .children(hasPicture(room) ? `${priceLine(room)}, ${room.building}` : `an hour, ${room.building}`)
        )
      )

const SECTION_ID = "layout-morph-title"

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

export const LayoutMorph = Html.component({
  name: "LayoutMorphBlock",
  model: Schema.Struct({
    layout: Schema.String,
    active: Schema.Number,
    width: Schema.Number,
    /** The open room, or -1. */
    open: Schema.Number,
    closing: Schema.Boolean,
    /** Where the open card sits: left, top, width, height. */
    from: Schema.Array(Schema.Number),
    requested: Schema.Array(Schema.Number),
    status: Schema.String,
    /** Cards wait a beat each when the layout changed, not when it was resized. */
    staggered: Schema.Boolean,
    focusToken: Schema.Number,
    focusSelector: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    layout: "grid",
    active: 0,
    width: 0,
    open: -1,
    closing: false,
    from: [0, 0, 0, 0],
    requested: [],
    status: "",
    staggered: true,
    focusToken: 0,
    focusSelector: ""
  }),
  update: {
    Measured: ($, { width }) => $.evolve({ width, staggered: false }),
    Picked: ($, { layout, focus }) =>
      $.model.layout === layout && !focus
        ? $
        : $.evolve({
            layout,
            staggered: $.model.layout !== layout,
            ...(focus
              ? { focusToken: $.model.focusToken + 1, focusSelector: "[data-layout-radio][aria-checked=true]" }
              : {})
          }),
    Stepped: ($, { by }) =>
      $.evolve({
        layout: LAYOUTS[(layoutIndex($.model.layout) + by + LAYOUTS.length) % LAYOUTS.length]!.id,
        staggered: true
      }),
    Moved: ($, { to }) =>
      $.evolve({
        active: to,
        staggered: false,
        focusToken: $.model.focusToken + 1,
        focusSelector: `[data-room="${to}"]`
      }),
    Opened: ($, { index }) =>
      $.model.open >= 0
        ? $
        : $.evolve({
            open: index,
            closing: false,
            from: boxOf($.model.layout, $.model.width, $.model.active, index),
            active: index,
            staggered: false
          }),
    CloseRequested: ($) =>
      $.model.open < 0 || $.model.closing
        ? $
        : $.evolve({ closing: true, from: boxOf($.model.layout, $.model.width, $.model.active, $.model.open) }),
    Closed: ($) =>
      $.model.open < 0
        ? $
        : $.evolve({
            open: -1,
            closing: false,
            focusToken: $.model.focusToken + 1,
            focusSelector: `[data-room="${$.model.open}"]`
          }),
    Requested: ($, { index }) => {
      const on = $.model.requested.includes(index)
      return $.evolve({
        requested: on ? $.model.requested.filter((i) => i !== index) : [...$.model.requested, index],
        status: on ? `Request for ${rooms[index]!.name} withdrawn.` : `${rooms[index]!.name} requested for tomorrow.`
      })
    }
  },
  view: (h, model) => {
    const reduced = reducedMotion()
    const layout = layoutOf(model.layout, model.width, model.active)
    const list = model.layout === "list"
    const isOpen = model.open >= 0
    const galleryHeight = isOpen ? Math.max(layout.height, DIALOG_HEIGHT) : layout.height
    const clip = model.layout === "stack" || model.layout === "carousel" || model.layout === "helix"
    const wrap = model.layout === "stack" || model.layout === "helix"
    const last = rooms.length - 1
    const move = (to: number) => Message.Moved({ to: clamp(to, 0, last) })
    const step = (by: number) => {
      const next = model.active + by
      return Message.Moved({ to: wrap ? (next + rooms.length) % rooms.length : clamp(next, 0, last) })
    }

    const radios = LAYOUTS.map((l, i) => {
      const selected = model.layout === l.id
      const to = (by: number) => Message.Picked({ layout: LAYOUTS[(i + by + LAYOUTS.length) % LAYOUTS.length]!.id, focus: true })
      const indicator = { layoutId: "layout-morph-pill", transition: springInteraction }
      return h.button
        .key(l.id)
        .attr("type", "button")
        .attr("role", "radio")
        .attr("aria-checked", selected ? "true" : "false")
        .attr("tabindex", selected ? "0" : "-1")
        .attr("data-layout-radio", "")
        .class(
          cn(
            "group relative min-h-11 cursor-pointer touch-manipulation rounded-full px-4 text-sm font-medium outline-none motion-safe:transition-colors motion-safe:duration-200 sm:min-h-9 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-muted",
            selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
          )
        )
        .on("click", Message.Picked({ layout: l.id, focus: false }))
        .on("keydown", ({ key }: { readonly key: string }) =>
          key === "ArrowRight" || key === "ArrowDown"
            ? to(1)
            : key === "ArrowLeft" || key === "ArrowUp"
            ? to(-1)
            : key === "Home"
            ? Message.Picked({ layout: LAYOUTS[0].id, focus: true })
            : key === "End"
            ? Message.Picked({ layout: LAYOUTS[LAYOUTS.length - 1]!.id, focus: true })
            : undefined
        )
        .children(
          selected
            ? h.span
                .key("pill")
                .attr("aria-hidden", "true")
                .class("absolute inset-0 rounded-full bg-card ring-1 ring-border dark:bg-accent dark:ring-foreground/10")
                .style(firstStyle(indicator))
                .onMount(motion(indicator))
            : "",
          h.span.class("relative inline-block motion-safe:transition-transform motion-safe:duration-150 group-active:scale-95").children(l.label)
        )
    })

    const cards = rooms.map((room, i) => {
      const pose = layout.poses[i]!
      const options = {
        initial: pile(i),
        animate: target(pose),
        transition: reduced
          ? { duration: 0 }
          : {
              ...CARD_SPRING,
              delay: model.staggered ? Math.min(i, 11) * 0.02 : 0,
              zIndex: { duration: 0 }
            }
      }
      const active = model.active === i
      return motionEl(h.li.key(`room-${i}`).class("absolute top-0 left-0"), options).children(
        Button(h, { variant: "outline" })
          .class(
            cn(
              "block h-full! w-full! min-h-6 overflow-hidden p-0! whitespace-normal bg-card! font-semibold align-baseline shadow-xs",
              list ? "rounded-lg" : "rounded-xl",
              model.open === i && "opacity-0"
            )
          )
          .attr("tabindex", active ? "0" : "-1")
          .attr("data-room", String(i))
          .attr("aria-label", `${room.name}, ${room.building}, ${priceLine(room)}`)
          .attr("aria-haspopup", "dialog")
          .on("click", Message.Opened({ index: i }))
          .on("keydown", ({ key }: { readonly key: string }) =>
            key === "ArrowLeft"
              ? Message.Stepped({ by: -1 })
              : key === "ArrowRight"
              ? Message.Stepped({ by: 1 })
              : key === "ArrowUp"
              ? step(-1)
              : key === "ArrowDown"
              ? step(1)
              : key === "Home"
              ? move(0)
              : key === "End"
              ? move(last)
              : undefined
          )
          .children(CardFace(h, room, list))
      )
    })

    const room = isOpen ? rooms[model.open]! : undefined
    const requested = room !== undefined && model.requested.includes(model.open)
    const dialog =
      room === undefined
        ? ""
        : h.div
            .key("dialog")
            .attr("role", "dialog")
            .attr("aria-modal", "true")
            .attr("aria-label", room.name)
            .class("absolute z-50 flex flex-col overflow-hidden border border-border bg-card shadow-xl @xl:flex-row")
            .style({
              left: `${model.from[0]}px`,
              top: `${model.from[1]}px`,
              width: `${model.from[2]}px`,
              height: `${model.from[3]}px`,
              borderRadius: "0.75rem",
              zIndex: "50",
              ...hueStyle(room)
            })
            .onMount(
              Dialog({
                left: model.from[0]!,
                top: model.from[1]!,
                width: model.from[2]!,
                height: model.from[3]!,
                toWidth: model.width,
                toHeight: DIALOG_HEIGHT,
                closing: model.closing
              })
            )
            .children(
              h.div
                .class("relative min-h-40 flex-1 overflow-hidden")
                .children(hasPicture(room) ? Picture(h, room, "absolute inset-0 size-full") : Tile(h, room, "absolute inset-0 flex items-end p-5 text-6xl font-semibold tracking-tight tabular-nums")),
              h.div
                .class("flex shrink-0 overflow-hidden @xl:w-[calc(var(--p,1)*18rem)]")
                .style({ opacity: "var(--po, 1)" })
                .children(
                  h.div.class("flex min-w-0 flex-1 flex-col gap-3 p-5 @xl:w-72 @xl:flex-none").children(
                    h.div.class("flex items-start justify-between gap-3").children(
                      h.div.children(
                        h.h3.class("text-lg font-semibold").children(room.name),
                        h.p.class("text-sm text-muted-foreground").children(room.building)
                      ),
                      Button(h, { variant: "ghost", size: "icon" })
                        .class("relative size-9 after:absolute after:top-1/2 after:left-1/2 after:size-10 after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']")
                        .attr("aria-label", "Close")
                        .attr("data-close", "")
                        .on("click", Message.CloseRequested())
                        .children(Icon(h, X, { className: "size-4" }))
                    ),
                    h.p.class("text-sm").children(room.blurb),
                    h.dl.class("grid grid-cols-2 gap-2 text-sm").children(
                      h.dt.key("price-label").class("text-muted-foreground").children("Price"),
                      h.dd.key("price").class("font-medium").children(priceLine(room)),
                      h.dt.key("seats-label").class("text-muted-foreground").children("Seats"),
                      h.dd.key("seats").class("font-medium").children(String(room.seats))
                    ),
                    Button(h, { variant: requested ? "secondary" : "default" })
                      .class(cn("mt-auto h-9 px-4", requested && "text-muted-foreground"))
                      .attr("aria-pressed", requested ? "true" : "false")
                      .on("click", Message.Requested({ index: model.open }))
                      .children(requested ? [Icon(h, Check, { className: "size-4" }), "Requested for tomorrow"] : ["Request this room"]),
                    h.p.attr("role", "status").class("sr-only").children(model.status)
                  )
                )
            )

    return Shell(h, { labelledBy: SECTION_ID })
      .onMount(FocusWhen({ token: model.focusToken, selector: model.focusSelector }))
      .children(
        h.header.class("flex flex-col gap-3 px-5 pt-5").children(
          h.div.class("min-w-0").children(
            h.h2.attr("id", SECTION_ID).class("text-base font-semibold").children("Rooms to book by the hour"),
            h.p
              .class("text-sm text-muted-foreground")
              .children("Twelve rooms across five Fernhill buildings. Pick a layout to see them another way.")
          ),
          h.div
            .class("-mx-1 max-w-full overflow-x-auto scroll-fade-effect-x scrollbar-none px-1 py-1")
            .children(
              h.div
                .attr("role", "radiogroup")
                .attr("aria-label", "Layout")
                .class("inline-flex rounded-full bg-muted p-1")
                .children(...radios)
            )
        ),
        h.div.class("px-5 pt-4 pb-5").children(
          h.div
            .attr("data-gallery", "")
            .class(
              cn(
                "relative w-full perspective-[75rem] motion-safe:transition-[height] motion-safe:duration-500",
                clip && "overflow-hidden"
              )
            )
            .style({ height: `${galleryHeight}px` })
            .onMount(GalleryWidth({}))
            .children(
              h.ul
                .attr("aria-label", `Rooms, ${model.layout} layout`)
                .class("contents")
                .children(...(model.width > 0 ? cards : [])),
              dialog
            ),
          h.p
            .attr("aria-hidden", "true")
            .class("mt-3 text-xs text-muted-foreground")
            .children("On a card, left and right change the layout, up and down move between rooms.")
        )
      )
  }
})

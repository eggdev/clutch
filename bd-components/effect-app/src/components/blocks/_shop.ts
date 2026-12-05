// Private to the Shop blocks (product-listing, product-detail, cart-drawer,
// delivery-tracker, seat-map): the lucide icons they draw, the bag button and
// the star row, the product pictures, and a one-shot timeout mount.
//
// There are no photos: every picture is a small SVG drawn here, tinted from a
// colour. The garment, stool and supply pictures share one drawing recipe (a
// pale tile in the colour, a soft floor shadow, flat shapes with a thin
// outline) so the shop reads as one set.
import { Schema } from "effect"
import type { Html } from "effect/ui/html"
import ChevronRightNode from "lucide/dist/esm/icons/chevron-right.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import ClockNode from "lucide/dist/esm/icons/clock.js"
import FunnelNode from "lucide/dist/esm/icons/funnel.js"
import HeartNode from "lucide/dist/esm/icons/heart.js"
import MapPinNode from "lucide/dist/esm/icons/map-pin.js"
import MaximizeNode from "lucide/dist/esm/icons/maximize.js"
import MessageSquareNode from "lucide/dist/esm/icons/message-square.js"
import PhoneNode from "lucide/dist/esm/icons/phone.js"
import RefreshCwNode from "lucide/dist/esm/icons/refresh-cw.js"
import ShoppingBagNode from "lucide/dist/esm/icons/shopping-bag.js"
import TagNode from "lucide/dist/esm/icons/tag.js"
import Trash2Node from "lucide/dist/esm/icons/trash-2.js"
import TruckNode from "lucide/dist/esm/icons/truck.js"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { define, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"

export { cents, usd, usd0 } from "./_billing"

export const ChevronRightIcon = define("chevron-right", ChevronRightNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const ClockIcon = define("clock", ClockNode)
export const FunnelIcon = define("funnel", FunnelNode)
export const HeartIcon = define("heart", HeartNode)
export const MapPinIcon = define("map-pin", MapPinNode)
export const MaximizeIcon = define("maximize", MaximizeNode)
export const MessageSquareIcon = define("message-square", MessageSquareNode)
export const PhoneIcon = define("phone", PhoneNode)
export const RefreshCwIcon = define("refresh-cw", RefreshCwNode)
export const ShoppingBagIcon = define("shopping-bag", ShoppingBagNode)
export const TagIcon = define("tag", TagNode)
export const Trash2Icon = define("trash-2", Trash2Node)
export const TruckIcon = define("truck", TruckNode)

/** `1 item`, `3 items`. */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// ----- Data colours ----------------------------------------------------------
// The app's `chart-*` tokens are tints of the primary, so the shop's data hues
// (tier dots, review bars, the delivery green) are Tailwind palette classes.

export const HUE = {
  blue: { dot: "bg-sky-400", fill: "fill-sky-400", text: "text-sky-400", bar: "bg-sky-400", soft: "bg-sky-400/15" },
  green: { dot: "bg-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]", fill: "fill-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]", text: "text-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]", bar: "bg-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]", soft: "bg-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]/15" },
  orange: { dot: "bg-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]", fill: "fill-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]", text: "text-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]", bar: "bg-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]", soft: "bg-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]/15" },
  violet: { dot: "bg-violet-400", fill: "fill-violet-400", text: "text-violet-400", bar: "bg-violet-400", soft: "bg-violet-400/15" },
  pink: { dot: "bg-pink-400", fill: "fill-pink-400", text: "text-pink-400", bar: "bg-pink-400", soft: "bg-pink-400/15" }
} as const

// ----- Bag button -------------------------------------------------------------

/** The "Bag, 3 items" button in the shop headers: a bag icon and a rolling count. */
export const BagButton = <M>(h: Html.H<M>, options: { readonly count: number; readonly key: string }) =>
  Button(h, { variant: "ghost", size: "sm", className: "gap-1.5 px-3 text-sm font-semibold text-foreground" })
    .attr("aria-label", `Bag, ${plural(options.count, "item")}`)
    .children(
      Icon(h, ShoppingBagIcon, { className: "size-4" }),
      RollingNumber(h, { key: `${options.key}-bag`, text: String(options.count) })
    )

// ----- Stars -------------------------------------------------------------------

const STAR_PATH = "M8 1.5l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.1l-3.9 2.2.9-4.3-3.2-3 4.3-.5Z"

const starSvg = <M>(h: Html.H<M>, fill: boolean, className: string) =>
  (h.svg as any)
    .attrs({ viewBox: "0 0 16 16", "aria-hidden": "true", class: className })
    .children(
      (h.path as any).attrs({
        d: STAR_PATH,
        fill: fill ? "currentColor" : "none",
        stroke: "currentColor",
        "stroke-width": "1"
      })
    )

/** Five stars, filled to `value` out of five (a fifth star can be part filled). Text colour sets the hue. */
export const Stars = <M>(h: Html.H<M>, options: { readonly value: number; readonly key: string; readonly className?: string }) =>
  h.span
    .key(options.key)
    .attr("class", cn("inline-flex items-center gap-0.5 text-orange-400", options.className))
    .children(
      h.span.key("label").attr("class", "sr-only").children(`Rated ${options.value} out of 5`),
      [0, 1, 2, 3, 4].map((i) => {
        const share = Math.max(0, Math.min(1, options.value - i))
        return h.span.key(`star-${i}`).attr("aria-hidden", "true").attr("class", "relative inline-block size-3.5").children(
          starSvg(h, false, "absolute inset-0 size-3.5"),
          share > 0
            ? h.span
                .key("fill")
                .attr("class", "absolute inset-y-0 left-0 overflow-hidden")
                .style({ width: `${share * 100}%` })
                .children(starSvg(h, true, "size-3.5 max-w-none"))
            : ""
        )
      })
    )

// ----- A timeout that follows a counter -----------------------------------------

/**
 * Sends `message` once, `ms` after `token` last changed. `token` 0 means
 * nothing is pending. Bump the token to start (or restart) the wait; the pending
 * timer is cancelled when the token changes again or the element goes.
 */
export const makeTimeout = (name: string, message: unknown) =>
  behavior(name, { token: Schema.Number, ms: Schema.Number }, ({ args, send }) => {
    if (args.token === 0) return undefined
    const id = setTimeout(() => send(message as never), args.ms)
    return () => clearTimeout(id)
  })

// ----- Pictures -------------------------------------------------------------------

type Attrs = Readonly<Record<string, string>>
type Part = readonly [tag: "path" | "rect" | "circle" | "ellipse", attrs: Attrs]

const shapeOf = <M>(h: Html.H<M>, tag: string, attrs: Attrs, ...children: ReadonlyArray<unknown>) =>
  (h as any)[tag].attrs(attrs).children(...children)

const darker = (c: string) => `color-mix(in oklch, ${c} 78%, oklch(0.2 0 0))`
const paler = (c: string) => `color-mix(in oklch, ${c} 60%, oklch(1 0 0))`
const tile = (c: string) => `color-mix(in oklch, ${c} 14%, oklch(0.97 0.006 80))`

/** `C` is the colour, `D` a darker mix, `L` a paler one; anything else is a literal. */
const paint = (c: string, f: string) => (f === "C" ? c : f === "D" ? darker(c) : f === "L" ? paler(c) : f)

const OUTLINE = "oklch(0.25 0.02 260 / 0.35)"

const drawParts = <M>(h: Html.H<M>, c: string, parts: ReadonlyArray<Part>, key: string) =>
  parts.map(([tag, attrs], i) =>
    shapeOf(h, tag, { ...attrs, ...(attrs.fill === undefined ? {} : { fill: paint(c, attrs.fill) }) }).key(`${key}-${i}`)
  )

/** The pale tile and the floor shadow behind a product. */
const tileBackdrop = <M>(h: Html.H<M>, c: string, key: string) => [
  shapeOf(h, "rect", { width: "100", height: "125", fill: tile(c) }).key(`${key}-tile`),
  shapeOf(h, "ellipse", { cx: "50", cy: "108", rx: "30", ry: "4", fill: "oklch(0 0 0 / 0.08)" }).key(`${key}-floor`)
]

const artSvg = <M>(h: Html.H<M>, className: string, slice: boolean, ...children: ReadonlyArray<unknown>) =>
  (h.svg as any)
    .attrs({
      "aria-hidden": "true",
      focusable: "false",
      viewBox: "0 0 100 125",
      preserveAspectRatio: slice ? "xMidYMid slice" : "xMidYMid meet",
      class: className
    })
    .children(...children)

const outlined = <M>(h: Html.H<M>, key: string, transform: string | undefined, ...children: ReadonlyArray<unknown>) =>
  shapeOf(h, "g", transform === undefined ? {} : { transform })
    .key(key)
    .children(
      shapeOf(h, "g", { stroke: OUTLINE, "stroke-width": "1.2", "stroke-linejoin": "round" })
        .key(`${key}-in`)
        .children(...children)
    )

// Garments. Each kind has a front view (the first picture) and a second view
// shown when a card is hovered.

export type GarmentKind = "top" | "trousers" | "coat" | "clog" | "cap" | "socks"

const TOP_BODY = "M30 30 L42 25 Q50 34 58 25 L70 30 L84 50 L74 57 L68 50 L68 98 L32 98 L32 50 L26 57 L16 50 Z"
const COAT_BODY = "M32 24 L44 20 L50 30 L56 20 L68 24 L82 46 L74 52 L70 46 L72 108 L28 108 L30 46 L26 52 L18 46 Z"
const TROUSERS = "M33 22 H67 L72 104 H54 L50 52 L46 104 H28 Z"
const SOCK_A = "M34 20 H52 V78 Q52 92 38 96 L24 98 Q16 98 16 90 Q16 82 26 80 L34 76 Z"

const GARMENTS: Record<GarmentKind, readonly [ReadonlyArray<Part>, ReadonlyArray<Part>]> = {
  top: [
    [
      ["path", { d: TOP_BODY, fill: "C" }],
      ["path", { d: "M42 25 L50 40 L58 25", fill: "D" }],
      ["rect", { x: "36", y: "58", width: "12", height: "11", rx: "1.5", fill: "D" }]
    ],
    [
      ["path", { d: TOP_BODY, fill: "C" }],
      ["path", { d: "M42 25 Q50 30 58 25", fill: "none" }]
    ]
  ],
  trousers: [
    [
      ["path", { d: TROUSERS, fill: "C" }],
      ["rect", { x: "33", y: "22", width: "34", height: "7", fill: "D" }],
      ["path", { d: "M50 29 V44", fill: "none" }]
    ],
    [
      ["path", { d: TROUSERS, fill: "C" }],
      ["rect", { x: "33", y: "22", width: "34", height: "7", fill: "D" }],
      ["rect", { x: "56", y: "36", width: "9", height: "10", rx: "1.5", fill: "D" }]
    ]
  ],
  coat: [
    [
      ["path", { d: COAT_BODY, fill: "L" }],
      ["path", { d: "M44 20 L50 52 L56 20", fill: "C" }],
      ["path", { d: "M50 52 V108", fill: "none" }],
      ["circle", { cx: "53", cy: "62", r: "1.4", fill: "D" }],
      ["circle", { cx: "53", cy: "76", r: "1.4", fill: "D" }],
      ["rect", { x: "34", y: "80", width: "11", height: "9", rx: "1.5", fill: "C" }]
    ],
    [
      ["path", { d: COAT_BODY, fill: "L" }],
      ["path", { d: "M40 70 H60", fill: "none" }]
    ]
  ],
  clog: [
    [
      ["path", { d: "M16 84 Q18 60 42 58 L72 56 Q86 58 84 84 Z", fill: "C" }],
      ["rect", { x: "16", y: "82", width: "68", height: "8", rx: "3", fill: "D" }],
      ["circle", { cx: "32", cy: "68", r: "2.2", fill: "D" }],
      ["circle", { cx: "42", cy: "68", r: "2.2", fill: "D" }],
      ["circle", { cx: "52", cy: "68", r: "2.2", fill: "D" }]
    ],
    [
      ["path", { d: "M22 82 Q22 56 46 54 L66 52 Q82 54 80 82 Z", fill: "C" }],
      ["rect", { x: "22", y: "82", width: "58", height: "8", rx: "3", fill: "D" }]
    ]
  ],
  cap: [
    [
      ["path", { d: "M22 70 Q22 38 50 38 Q78 38 78 70 Z", fill: "C" }],
      ["rect", { x: "20", y: "66", width: "60", height: "9", rx: "4", fill: "D" }],
      ["circle", { cx: "50", cy: "52", r: "5", fill: "L" }]
    ],
    [
      ["path", { d: "M22 70 Q22 38 50 38 Q78 38 78 70 Z", fill: "C" }],
      ["rect", { x: "20", y: "66", width: "60", height: "9", rx: "4", fill: "D" }],
      ["path", { d: "M70 72 L84 82", fill: "none", "stroke-width": "2.5" }]
    ]
  ],
  socks: [
    [
      ["path", { d: SOCK_A, fill: "C" }],
      ["path", { d: "M56 26 H72 V80 Q72 92 60 95 L50 96", fill: "L" }],
      ["rect", { x: "34", y: "20", width: "18", height: "8", fill: "D" }]
    ],
    [
      ["path", { d: SOCK_A, fill: "C" }],
      ["rect", { x: "34", y: "20", width: "18", height: "8", fill: "D" }]
    ]
  ]
}

/** A garment in `tone` (any CSS colour), front (`view` 0) or second view (`view` 1). */
export const GarmentArt = <M>(
  h: Html.H<M>,
  options: { readonly kind: GarmentKind; readonly tone: string; readonly view?: 0 | 1; readonly className?: string; readonly slice?: boolean }
) => {
  const parts = GARMENTS[options.kind][options.view ?? 0]
  const key = `${options.kind}-${options.view ?? 0}`
  return artSvg(
    h,
    options.className ?? "size-full",
    options.slice === true,
    ...tileBackdrop(h, options.tone, key),
    outlined(h, `${key}-art`, undefined, ...drawParts(h, options.tone, parts, key))
  )
}

// The treatment stool, in four pictures.

const stoolParts = (seatRy: number): ReadonlyArray<Part> => [
  ["ellipse", { cx: "50", cy: seatRy === 9 ? "42" : "46", rx: "28", ry: String(seatRy), fill: "C" }],
  ["rect", { x: "47", y: "50", width: "6", height: "32", fill: "D" }],
  ["path", { d: "M50 82 L28 96 M50 82 L72 96 M50 82 L50 100", fill: "none", "stroke-width": "3", stroke: "D" }],
  ["circle", { cx: "28", cy: "97", r: "3", fill: "oklch(0.3 0.01 260)" }],
  ["circle", { cx: "72", cy: "97", r: "3", fill: "oklch(0.3 0.01 260)" }],
  ["circle", { cx: "50", cy: "101", r: "3", fill: "oklch(0.3 0.01 260)" }]
]

/** The `stroke` of a part may be `D` too: resolve it with the colour. */
const drawStool = <M>(h: Html.H<M>, c: string, parts: ReadonlyArray<Part>, key: string) =>
  parts.map(([tag, attrs], i) =>
    shapeOf(h, tag, {
      ...attrs,
      ...(attrs.fill === undefined ? {} : { fill: paint(c, attrs.fill) }),
      ...(attrs.stroke === undefined ? {} : { stroke: paint(c, attrs.stroke) })
    }).key(`${key}-${i}`)
  )

export const STOOL_VIEWS = [
  "The stool from the front",
  "The stool from the side, seat lowered",
  "A close look at the seat and the gas lift",
  "The stool beside a treatment couch"
] as const

/** One of the stool's four pictures in `tone`. */
export const StoolArt = <M>(
  h: Html.H<M>,
  options: { readonly view: number; readonly tone: string; readonly className?: string; readonly slice?: boolean }
) => {
  const c = options.tone
  const key = `stool-${options.view}`
  const cls = options.className ?? "size-full"
  const slice = options.slice === true
  switch (options.view) {
    case 1:
      return artSvg(h, cls, slice, ...tileBackdrop(h, c, key), outlined(h, `${key}-art`, undefined, ...drawStool(h, c, stoolParts(6), key)))
    case 2:
      return artSvg(
        h,
        cls,
        slice,
        ...tileBackdrop(h, c, key),
        outlined(h, `${key}-art`, "translate(-50 -62) scale(2)", ...drawStool(h, c, stoolParts(9), key))
      )
    case 3:
      return artSvg(
        h,
        cls,
        slice,
        shapeOf(h, "rect", { width: "100", height: "125", fill: tile(c) }).key(`${key}-tile`),
        shapeOf(h, "rect", { y: "100", width: "100", height: "25", fill: `color-mix(in oklch, ${c} 22%, oklch(0.86 0.01 80))` }).key(`${key}-floor`),
        shapeOf(h, "rect", { x: "8", y: "14", width: "26", height: "34", rx: "2", fill: "oklch(1 0 0 / 0.7)" }).key(`${key}-window`),
        outlined(h, `${key}-art`, "translate(20 12) scale(0.75)", ...drawStool(h, c, stoolParts(9), key))
      )
    default:
      return artSvg(h, cls, slice, ...tileBackdrop(h, c, key), outlined(h, `${key}-art`, undefined, ...drawStool(h, c, stoolParts(9), key)))
  }
}

// Supplies in the delivery tracker: a box of gloves, a thermometer, bandage rolls.

export type SupplyKind = "gloves" | "thermometer" | "bandage"

const SUPPLY: Record<SupplyKind, { readonly tone: string; readonly parts: ReadonlyArray<Part> }> = {
  gloves: {
    tone: "oklch(0.7 0.12 250)",
    parts: [
      ["rect", { x: "22", y: "44", width: "56", height: "44", rx: "4", fill: "L" }],
      ["rect", { x: "22", y: "44", width: "56", height: "10", rx: "4", fill: "C" }],
      ["path", { d: "M44 40 Q44 30 50 30 Q56 30 56 40 V50 H44 Z", fill: "C" }]
    ]
  },
  thermometer: {
    tone: "oklch(0.68 0.16 30)",
    parts: [
      ["rect", { x: "44", y: "22", width: "12", height: "70", rx: "6", fill: "L" }],
      ["rect", { x: "47", y: "50", width: "6", height: "40", rx: "3", fill: "C" }],
      ["circle", { cx: "50", cy: "94", r: "9", fill: "C" }]
    ]
  },
  bandage: {
    tone: "oklch(0.8 0.08 80)",
    parts: [
      ["circle", { cx: "50", cy: "62", r: "26", fill: "L" }],
      ["circle", { cx: "50", cy: "62", r: "10", fill: "oklch(1 0 0)" }],
      ["path", { d: "M74 70 L90 92 L80 98 L66 78", fill: "L" }]
    ]
  }
}

export const SupplyArt = <M>(h: Html.H<M>, options: { readonly kind: SupplyKind; readonly className?: string }) => {
  const { tone, parts } = SUPPLY[options.kind]
  const key = `supply-${options.kind}`
  return artSvg(h, options.className ?? "size-full", false, ...tileBackdrop(h, tone, key), outlined(h, `${key}-art`, undefined, ...drawParts(h, tone, parts, key)))
}

// Front desk kit in the cart drawer: four flat pictures drawn on a 120 by 90
// board with the card colours around them.

export type KitKind = "stand" | "clock" | "cards" | "signs"

const kitSvg = <M>(h: Html.H<M>, className: string, ...children: ReadonlyArray<unknown>) =>
  (h.svg as any).attrs({ "aria-hidden": "true", focusable: "false", viewBox: "0 0 120 90", class: className }).children(...children)

const cls = <M>(h: Html.H<M>, tag: string, attrs: Attrs, key: string) => shapeOf(h, tag, attrs).key(key)

export const KitArt = <M>(h: Html.H<M>, options: { readonly kind: KitKind; readonly className: string }) => {
  const k = options.kind
  const tilt = "rotate(-8 60 31)"
  switch (k) {
    case "stand":
      return kitSvg(
        h,
        options.className,
        cls(h, "ellipse", { cx: "60", cy: "74", rx: "26", ry: "6", class: "fill-blue-400/40" }, "a"),
        cls(h, "rect", { x: "56", y: "44", width: "8", height: "30", rx: "3", class: "fill-blue-400" }, "b"),
        cls(h, "rect", { x: "36", y: "14", width: "48", height: "34", rx: "5", class: "fill-blue-400", transform: tilt }, "c"),
        cls(h, "rect", { x: "41", y: "19", width: "38", height: "24", rx: "2", class: "fill-card", transform: tilt }, "d"),
        cls(h, "rect", { x: "47", y: "25", width: "16", height: "3", rx: "1.5", class: "fill-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]", transform: tilt }, "e"),
        cls(h, "rect", { x: "47", y: "31", width: "24", height: "3", rx: "1.5", class: "fill-blue-400/40", transform: tilt }, "f")
      )
    case "clock":
      return kitSvg(
        h,
        options.className,
        cls(h, "circle", { cx: "60", cy: "38", r: "26", class: "fill-violet-300" }, "a"),
        cls(h, "circle", { cx: "60", cy: "38", r: "20", class: "fill-card" }, "b"),
        cls(h, "path", { d: "M60 38V24M60 38l9 6", "stroke-width": "3.5", "stroke-linecap": "round", fill: "none", class: "stroke-violet-300" }, "c"),
        cls(h, "rect", { x: "38", y: "68", width: "44", height: "12", rx: "6", class: "fill-violet-300/40" }, "d"),
        cls(h, "rect", { x: "45", y: "72", width: "30", height: "4", rx: "2", class: "fill-violet-300" }, "e")
      )
    case "cards":
      return kitSvg(
        h,
        options.className,
        cls(h, "rect", { x: "30", y: "24", width: "56", height: "36", rx: "4", class: "fill-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]/40", transform: "rotate(-12 58 42)" }, "a"),
        cls(h, "rect", { x: "32", y: "26", width: "56", height: "36", rx: "4", class: "fill-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]/70", transform: "rotate(-4 60 44)" }, "b"),
        cls(h, "rect", { x: "34", y: "30", width: "56", height: "36", rx: "4", class: "fill-[color-mix(in_oklch,var(--color-orange-400)_55%,var(--color-red-400))]", transform: "rotate(5 62 48)" }, "c"),
        cls(h, "rect", { x: "41", y: "38", width: "22", height: "4", rx: "2", class: "fill-card", transform: "rotate(5 62 48)" }, "d"),
        cls(h, "rect", { x: "41", y: "46", width: "34", height: "3", rx: "1.5", class: "fill-card/70", transform: "rotate(5 62 48)" }, "e")
      )
    default:
      return kitSvg(
        h,
        options.className,
        cls(h, "rect", { x: "18", y: "30", width: "26", height: "34", rx: "4", class: "fill-pink-400" }, "a"),
        cls(h, "rect", { x: "47", y: "20", width: "26", height: "44", rx: "4", class: "fill-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]" }, "b"),
        cls(h, "rect", { x: "76", y: "34", width: "26", height: "30", rx: "4", class: "fill-blue-400" }, "c"),
        cls(h, "circle", { cx: "31", cy: "42", r: "5", class: "fill-card" }, "d"),
        cls(h, "circle", { cx: "60", cy: "34", r: "5", class: "fill-card" }, "e"),
        cls(h, "circle", { cx: "89", cy: "46", r: "5", class: "fill-card" }, "f"),
        cls(h, "rect", { x: "10", y: "68", width: "100", height: "4", rx: "2", class: "fill-muted-foreground/30" }, "g")
      )
  }
}

import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu"
import { Switch } from "@/components/ui/switch"
import { Check, ChevronDown, Icon, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { BagButton, FunnelIcon, GarmentArt, type GarmentKind, makeTimeout, usd0 } from "./_shop"

// Product listing: a uniform shop. Filter by price, colour, size and stock,
// sort the grid, and add a size to the bag from a card's Quick add.

export type ToneId = "sage" | "navy" | "plum" | "teal" | "sand" | "graphite"

/** Garment colours, as the cards' pictures and swatches draw them. */
export const TONES: Readonly<Record<ToneId, { readonly name: string; readonly css: string }>> = {
  sage: { name: "Sage", css: "oklch(0.72 0.08 150)" },
  navy: { name: "Navy", css: "oklch(0.42 0.1 260)" },
  plum: { name: "Plum", css: "oklch(0.5 0.13 340)" },
  teal: { name: "Teal", css: "oklch(0.62 0.1 200)" },
  sand: { name: "Sand", css: "oklch(0.86 0.045 80)" },
  graphite: { name: "Graphite", css: "oklch(0.4 0.012 260)" }
}

const TONE_ORDER: ReadonlyArray<ToneId> = ["sage", "navy", "plum", "teal", "sand", "graphite"]
const SIZE_ORDER = ["XS", "S", "M", "L", "XL"] as const

export interface Product {
  readonly id: string
  readonly name: string
  readonly fabric: string
  readonly price: number
  readonly kind: GarmentKind
  readonly tones: ReadonlyArray<ToneId>
  readonly sizes: ReadonlyArray<string>
  readonly inStock: boolean
  /** 1 is the newest. */
  readonly newest: number
}

export const PRODUCTS: ReadonlyArray<Product> = [
  { id: "scrub-top", name: "Everyday scrub top", fabric: "Stretch cotton blend", price: 38, kind: "top", tones: ["sage", "navy", "plum"], sizes: ["XS", "S", "M", "L", "XL"], inStock: true, newest: 4 },
  { id: "scrub-trousers", name: "Tapered scrub trousers", fabric: "Recycled poly twill", price: 42, kind: "trousers", tones: ["navy", "graphite", "sage"], sizes: ["XS", "S", "M", "L", "XL"], inStock: true, newest: 6 },
  { id: "short-coat", name: "Short consulting coat", fabric: "Brushed cotton drill", price: 64, kind: "coat", tones: ["sand", "teal"], sizes: ["XS", "S", "M", "L", "XL"], inStock: true, newest: 2 },
  { id: "ward-clog", name: "Ward clog", fabric: "Washable foam", price: 72, kind: "clog", tones: ["teal", "graphite", "plum"], sizes: ["S", "M", "L", "XL"], inStock: false, newest: 9 },
  { id: "theatre-cap", name: "Tie-back theatre cap", fabric: "Cotton poplin", price: 14, kind: "cap", tones: ["plum", "teal", "sage", "navy"], sizes: ["S", "M", "L"], inStock: true, newest: 1 },
  { id: "support-socks", name: "Long-shift support socks", fabric: "Merino and nylon", price: 18, kind: "socks", tones: ["navy", "sand"], sizes: ["S", "M", "L"], inStock: true, newest: 7 },
  { id: "warm-up-jacket", name: "Warm-up scrub jacket", fabric: "Brushed jersey", price: 56, kind: "top", tones: ["graphite", "navy"], sizes: ["XS", "S", "M", "L", "XL"], inStock: false, newest: 3 },
  { id: "jogger-trousers", name: "Jogger scrub trousers", fabric: "Stretch cotton blend", price: 46, kind: "trousers", tones: ["plum", "teal"], sizes: ["XS", "S", "M", "L", "XL"], inStock: true, newest: 5 },
  { id: "clinic-coat", name: "Long clinic coat", fabric: "Organic cotton drill", price: 78, kind: "coat", tones: ["sand", "sage"], sizes: ["XS", "S", "M", "L", "XL"], inStock: true, newest: 8 }
]

const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "newest", label: "Newest" }
] as const

const PRICE_MIN = 0
const PRICE_MAX = 80
const MIN_GAP = 10
const FLASH_MS = 1800

export interface Filters {
  readonly lo: number
  readonly hi: number
  readonly tones: ReadonlyArray<string>
  readonly sizes: ReadonlyArray<string>
  readonly inStock: boolean
}

/** The products a set of filters leaves, in `sort` order. */
export const visibleProducts = (filters: Filters, sort: string): ReadonlyArray<Product> => {
  const kept = PRODUCTS.filter(
    (p) =>
      p.price >= filters.lo &&
      p.price <= filters.hi &&
      (filters.tones.length === 0 || p.tones.some((t) => filters.tones.includes(t))) &&
      (filters.sizes.length === 0 || p.sizes.some((s) => filters.sizes.includes(s))) &&
      (!filters.inStock || p.inStock)
  )
  switch (sort) {
    case "price-asc":
      return [...kept].sort((a, b) => a.price - b.price)
    case "price-desc":
      return [...kept].sort((a, b) => b.price - a.price)
    case "newest":
      return [...kept].sort((a, b) => a.newest - b.newest)
    default:
      return kept
  }
}

const Message = UiSchema.TaggedEnum({
  ChangedPrice: { which: Schema.Literals(["lo", "hi"]), value: Schema.Number },
  ToggledTone: { tone: Schema.String },
  ToggledSize: { size: Schema.String },
  ToggledStock: { on: Schema.Boolean },
  ClearedFilters: {},
  Sorted: { sort: Schema.String },
  ToggledFilterPanel: {},
  ToggledQuick: { id: Schema.String },
  ClosedQuick: { refocus: Schema.Boolean },
  Added: { id: Schema.String, size: Schema.String },
  FlashEnded: {}
})

const THUMB =
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-background [&::-webkit-slider-thumb]:shadow-sm " +
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-background " +
  "focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-ring/50"

/** Keeps a native range input on the model's value after the model clamped what the pointer asked for. */
const RangeSync = behavior("ProductListingRangeSync", { value: Schema.Number, tick: Schema.Number }, ({ node, args }) => {
  if (node instanceof HTMLInputElement && node.value !== String(args.value)) node.value = String(args.value)
  return undefined
})

interface RangeSliderOptions<M> {
  readonly key: string
  readonly min: number
  readonly max: number
  readonly lo: number
  readonly hi: number
  readonly tick: number
  readonly labelledBy: string
  readonly onChange: (which: "lo" | "hi", value: number) => M
}

/**
 * A two-thumb range: the ported Slider draws one thumb, so this stacks two
 * native range inputs over one track. Each thumb is a real slider for
 * keyboard and screen readers.
 */
const RangeSlider = <M>(h: Html.H<M>, o: RangeSliderOptions<M>) => {
  const pct = (v: number) => ((v - o.min) / (o.max - o.min)) * 100
  // The native thumb travels between half a thumb width from each end.
  const at = (v: number) => `calc(${pct(v)}% + ${(8 - pct(v) * 0.16).toFixed(2)}px)`
  const input = (which: "lo" | "hi", label: string) => {
    const value = which === "lo" ? o.lo : o.hi
    return h.input
      .key(`${o.key}-${which}`)
      .attr("type", "range")
      .attr("min", String(o.min))
      .attr("max", String(o.max))
      .attr("step", "1")
      .attr("aria-label", label)
      .attr("aria-labelledby", undefined)
      .attr(
        "class",
        cn("pointer-events-none absolute inset-0 m-0 h-4 w-full cursor-pointer appearance-none bg-transparent outline-none", THUMB)
      )
      .value(String(value))
      .onMount(RangeSync({ value, tick: o.tick }))
      .on("input", ({ value: v }: { readonly value: string }) => o.onChange(which, Number(v)))
  }
  return h.div
    .key(o.key)
    .attr("role", "group")
    .attr("aria-labelledby", o.labelledBy)
    .attr("class", "relative flex h-4 w-full items-center")
    .children(
      h.span.key("track").attr("class", "absolute inset-x-0 h-1.5 rounded-full bg-muted"),
      h.span.key("range").attr("class", "absolute h-1.5 rounded-full bg-primary").style({ left: at(o.lo), right: `calc(100% - ${at(o.hi)})` }),
      input("lo", "Minimum price"),
      input("hi", "Maximum price")
    )
}

/** The picker's focus and dismissal: it opens on its first size, closes on an outside press or focus leaving. */
const QuickPicker = behavior(
  "ProductListingQuickPicker",
  { open: Schema.Boolean, back: Schema.Number },
  ({ node, args, send }) => {
    const wasOpen = node.dataset.open === "1"
    const lastBack = Number(node.dataset.back ?? "0")
    node.dataset.open = args.open ? "1" : "0"
    node.dataset.back = String(args.back)
    const frames: Array<number> = []
    if (args.open && !wasOpen) {
      frames.push(requestAnimationFrame(() => node.querySelector<HTMLElement>("[data-size-option]")?.focus()))
    }
    if (args.back >= 0 && args.back !== lastBack) {
      frames.push(requestAnimationFrame(() => node.querySelector<HTMLElement>("[data-quick-add]")?.focus()))
    }
    if (!args.open) return () => frames.forEach(cancelAnimationFrame)
    const onPointer = (event: Event) => {
      if (event.target instanceof Node && !node.contains(event.target)) send(Message.ClosedQuick({ refocus: false }) as never)
    }
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && !node.contains(event.relatedTarget)) {
        send(Message.ClosedQuick({ refocus: false }) as never)
      }
    }
    document.addEventListener("pointerdown", onPointer)
    node.addEventListener("focusout", onFocusOut)
    return () => {
      frames.forEach(cancelAnimationFrame)
      document.removeEventListener("pointerdown", onPointer)
      node.removeEventListener("focusout", onFocusOut)
    }
  }
)

const FlashTimer = makeTimeout("ProductListingFlash", Message.FlashEnded())

const toneCss = (id: string) => TONES[id as ToneId].css

export const ProductListing = Html.component({
  name: "ProductListingBlock",
  model: Schema.Struct({
    lo: Schema.Number,
    hi: Schema.Number,
    tones: Schema.Array(Schema.String),
    sizes: Schema.Array(Schema.String),
    inStock: Schema.Boolean,
    sort: Schema.String,
    panel: Schema.Boolean,
    quick: Schema.String,
    tick: Schema.Number,
    back: Schema.Number,
    backId: Schema.String,
    flashId: Schema.String,
    flashSize: Schema.String,
    token: Schema.Number,
    bag: Schema.Number,
    status: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    lo: PRICE_MIN,
    hi: PRICE_MAX,
    tones: [],
    sizes: [],
    inStock: false,
    sort: "featured",
    panel: false,
    quick: "",
    tick: 0,
    back: 0,
    backId: "",
    flashId: "",
    flashSize: "",
    token: 0,
    bag: 0,
    status: ""
  }),
  update: {
    ChangedPrice: ($, { which, value }) => {
      const n = Math.round(value)
      const next = which === "lo" ? { lo: Math.max(PRICE_MIN, Math.min(n, $.model.hi - MIN_GAP)) } : { hi: Math.min(PRICE_MAX, Math.max(n, $.model.lo + MIN_GAP)) }
      return $.evolve({ ...next, quick: "", tick: $.model.tick + 1 })
    },
    ToggledTone: ($, { tone }) =>
      $.evolve({
        tones: $.model.tones.includes(tone) ? $.model.tones.filter((t) => t !== tone) : [...$.model.tones, tone],
        quick: ""
      }),
    ToggledSize: ($, { size }) =>
      $.evolve({
        sizes: $.model.sizes.includes(size) ? $.model.sizes.filter((s) => s !== size) : [...$.model.sizes, size],
        quick: ""
      }),
    ToggledStock: ($, { on }) => $.evolve({ inStock: on, quick: "" }),
    ClearedFilters: ($) => $.evolve({ lo: PRICE_MIN, hi: PRICE_MAX, tones: [], sizes: [], inStock: false, quick: "" }),
    Sorted: ($, { sort }) => $.evolve({ sort, quick: "" }),
    ToggledFilterPanel: ($) => $.evolve({ panel: !$.model.panel }),
    ToggledQuick: ($, { id }) => $.evolve({ quick: $.model.quick === id ? "" : id }),
    ClosedQuick: ($, { refocus }) =>
      $.model.quick === "" ? $.model : $.evolve(
            refocus ? { quick: "", back: $.model.back + 1, backId: $.model.quick } : { quick: "" }
          ),
    Added: ($, { id, size }) => {
      const product = PRODUCTS.find((p) => p.id === id)
      if (product === undefined) return $.model
      return $.evolve({
        bag: $.model.bag + 1,
        quick: "",
        back: $.model.back + 1,
        flashId: id,
        flashSize: size,
        token: $.model.token + 1,
        status: `Added ${product.name}, size ${size}, to the bag.`
      })
    },
    FlashEnded: ($) => $.evolve({ flashId: "", flashSize: "", token: 0 })
  },
  view: (h, model) => {
    const filters: Filters = { lo: model.lo, hi: model.hi, tones: model.tones, sizes: model.sizes, inStock: model.inStock }
    const shown = visibleProducts(filters, model.sort)
    const dirty =
      model.lo !== PRICE_MIN || model.hi !== PRICE_MAX || model.tones.length > 0 || model.sizes.length > 0 || model.inStock
    const sortLabel = SORTS.find((s) => s.value === model.sort)?.label ?? "Featured"

    const clearButton = (className?: string) =>
      Button(h, { variant: "outline", size: "sm", className, disabled: !dirty })
        .on("click", Message.ClearedFilters())
        .children("Clear filters")

    const swatch = (id: ToneId) => {
      const on = model.tones.includes(id)
      return h.button
        .key(`tone-${id}`)
        .attr("type", "button")
        .attr("role", "checkbox")
        .attr("aria-checked", on ? "true" : "false")
        .attr("aria-label", TONES[id].name)
        .attr("title", TONES[id].name)
        .attr(
          "class",
          cn(
            "cursor-pointer rounded-full p-0.5 outline-none ring-offset-card transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            on ? "ring-2 ring-foreground" : "ring-1 ring-border hover:ring-muted-foreground"
          )
        )
        .on("click", Message.ToggledTone({ tone: id }))
        .children(h.span.attr("aria-hidden", "true").attr("class", "block size-7 rounded-full bg-(--tone)").style({ "--tone": TONES[id].css }))
    }

    const priceId = "product-listing-price"
    const filterPanel = h.aside
      .attr("id", "product-listing-filters")
      .attr("aria-label", "Filters")
      .attr("class", cn("border-border p-5 @2xl:block @2xl:border-r", model.panel ? "block border-b" : "hidden"))
      .children(
        h.div.attr("class", "flex flex-col gap-6").children(
          h.div.attr("class", "-mb-1 flex flex-col gap-2").children(
            h.div.attr("class", "flex items-baseline justify-between gap-2").children(
              h.h3.attr("id", priceId).attr("class", "text-sm font-medium").children("Price"),
              h.span.attr("class", "text-sm tabular-nums text-muted-foreground").children(`${usd0(model.lo)} to ${usd0(model.hi)}`)
            ),
            RangeSlider(h, {
              key: "price",
              min: PRICE_MIN,
              max: PRICE_MAX,
              lo: model.lo,
              hi: model.hi,
              tick: model.tick,
              labelledBy: priceId,
              onChange: (which, value) => Message.ChangedPrice({ which, value })
            })
          ),
          h.fieldset.attr("class", "flex flex-col gap-3").children(
            h.legend.attr("class", "mb-3 text-sm font-medium").children("Colour"),
            h.div.attr("class", "flex flex-wrap gap-2").children(TONE_ORDER.map(swatch))
          ),
          h.fieldset.attr("class", "flex flex-col gap-3").children(
            h.legend.attr("class", "mb-3 text-sm font-medium").children("Size"),
            h.div.attr("class", "flex flex-wrap gap-2").children(
              SIZE_ORDER.map((size) =>
                Button(h, { variant: model.sizes.includes(size) ? "default" : "outline", size: "sm", className: "min-w-10" })
                  .key(`size-${size}`)
                  .attr("aria-pressed", model.sizes.includes(size) ? "true" : "false")
                  .on("click", Message.ToggledSize({ size }))
                  .children(size)
              )
            )
          ),
          h.label
            .attr("for", "product-listing-stock")
            .attr("class", "flex cursor-pointer items-center justify-between gap-3 text-sm font-medium")
            .children(
              "In stock only",
              Switch(h, {
                key: "product-listing-stock",
                id: "product-listing-stock",
                checked: model.inStock,
                onCheckedChange: (on) => Message.ToggledStock({ on })
              })
            ),
          clearButton()
        )
      )

    const card = (product: Product) => {
      const active = product.tones.find((t) => model.tones.includes(t)) ?? product.tones[0]!
      const flashing = model.flashId === product.id
      const picking = model.quick === product.id
      const quickAdd = Button(h, { variant: "secondary", size: "sm", className: "w-full" })
        .key("quick")
        .attr("data-quick-add", "")
        .attr("aria-label", flashing ? undefined : `Quick add ${product.name}`)
        .attr("aria-expanded", flashing ? undefined : "false")
        .on("click", Message.ToggledQuick({ id: product.id }))
        .children(
          Icon(h, flashing ? Check : Plus, { className: "size-4" }),
          flashing ? `Added size ${model.flashSize}` : "Quick add"
        )
      const picker = h.div
        .key("picker")
        .attr("role", "group")
        .attr("aria-label", `Sizes for ${product.name}`)
        .attr("class", "flex items-center justify-between rounded-lg border border-border bg-popover p-1 text-popover-foreground")
        .children(
          product.sizes.map((size) =>
            h.button
              .key(`add-${size}`)
              .attr("type", "button")
              .attr("data-size-option", "")
              .attr("aria-label", `Add size ${size}`)
              .attr(
                "class",
                "inline-flex h-8 min-w-8 flex-1 cursor-pointer items-center justify-center rounded-md px-1.5 text-sm font-semibold outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
              )
              .on("click", Message.Added({ id: product.id, size }))
              .children(size)
          )
        )
      return h.li.key(product.id).children(
        h.article
          .attr("class", "group flex flex-col gap-2.5")
          .attr("aria-label", product.name)
          .children(
            h.div
              .key("picture")
              .attr("class", "relative aspect-[4/5] overflow-hidden rounded-xl border border-border")
              .children(
                GarmentArt(h, { kind: product.kind, tone: toneCss(active), view: 0, className: "absolute inset-0 size-full" }),
                GarmentArt(h, {
                  kind: product.kind,
                  tone: toneCss(active),
                  view: 1,
                  className:
                    "absolute inset-0 size-full opacity-0 motion-safe:transition-opacity motion-safe:duration-300 group-hover:opacity-100 group-has-focus-visible:opacity-100"
                }),
                product.inStock
                  ? h.div
                      .key("actions")
                      .attr("class", "absolute inset-x-2 bottom-2")
                      .onMount(QuickPicker({ open: picking, back: model.backId === product.id ? model.back : -1 }))
                      .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" && picking ? Message.ClosedQuick({ refocus: true }) : undefined))
                      .children(
                        h.div
                          .attr(
                            "class",
                            cn(
                              "rounded-lg shadow-md opacity-0 group-hover:opacity-100 has-focus-visible:opacity-100 motion-safe:translate-y-2 motion-safe:transition motion-safe:group-hover:translate-y-0 motion-safe:has-focus-visible:translate-y-0 pointer-coarse:translate-y-0 pointer-coarse:opacity-100",
                              (picking || flashing) && "opacity-100 motion-safe:translate-y-0"
                            )
                          )
                          .children(picking ? picker : quickAdd)
                      )
                  : h.span
                      .key("soon")
                      .attr("class", "absolute left-2 top-2 rounded-full bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground")
                      .children("Back soon")
              ),
            h.div.attr("class", "flex items-start justify-between gap-2").children(
              h.div.attr("class", "min-w-0").children(
                h.h3.attr("class", "truncate text-sm font-medium").children(product.name),
                h.p.attr("class", "truncate text-xs text-muted-foreground").children(product.fabric)
              ),
              h.span.attr("class", "text-sm font-medium tabular-nums").children(usd0(product.price))
            ),
            h.p.attr("class", "flex items-center gap-1.5").children(
              h.span.key("names").attr("class", "sr-only").children(`Colours: ${product.tones.map((t) => TONES[t].name).join(", ")}`),
              product.tones.map((t) =>
                h.span
                  .key(`dot-${t}`)
                  .attr("aria-hidden", "true")
                  .attr(
                    "class",
                    cn(
                      "size-3 rounded-full border border-border bg-(--tone)",
                      t === active && "ring-1 ring-foreground ring-offset-1 ring-offset-card"
                    )
                  )
                  .style({ "--tone": TONES[t].css })
              )
            )
          )
      )
    }

    const grid =
      shown.length === 0
        ? h.div.attr("class", "flex flex-col items-center gap-3 py-16 text-center").children(
            h.p.attr("class", "text-sm text-muted-foreground").children("Nothing matches these filters."),
            clearButton()
          )
        : h.ul.attr("class", "grid grid-cols-2 gap-x-4 gap-y-6 @3xl:grid-cols-3").children(shown.map(card))

    return h.section
      .attr("aria-labelledby", "product-listing-title")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FlashTimer({ token: model.token, ms: FLASH_MS }))
      .children(
        h.header.attr("class", "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
          h.div.attr("class", "flex items-baseline gap-2").children(
            h.h2.attr("id", "product-listing-title").attr("class", "text-lg font-semibold tracking-tight").children("Staff uniforms"),
            h.span
              .attr("class", "inline-flex text-sm text-muted-foreground")
              .attr("aria-live", "polite")
              .children(RollingNumber(h, { key: "product-listing-count", text: String(shown.length) }), shown.length === 1 ? "\u00a0item" : "\u00a0items")
          ),
          h.div.attr("class", "flex items-center gap-2").children(
            Button(h, { variant: "outline", size: "sm", className: "@2xl:hidden" })
              .attr("aria-expanded", model.panel ? "true" : "false")
              .attr("aria-controls", "product-listing-filters")
              .on("click", Message.ToggledFilterPanel())
              .children(Icon(h, FunnelIcon, { className: "size-4" }), "Filters"),
            DropdownMenu(h, {
              key: "product-listing-sort",
              align: "end",
              trigger: Button(h, { variant: "outline", size: "sm" })
                .attr("aria-label", `Sort: ${sortLabel}`)
                .children(sortLabel, Icon(h, ChevronDown, { className: "size-4" })),
              nodes: [
                DropdownMenuRadioGroup(
                  { value: model.sort, onValueChange: (sort: string) => Message.Sorted({ sort }) },
                  ...SORTS.map((s) => DropdownMenuRadioItem({ value: s.value }, s.label))
                )
              ]
            }),
            BagButton(h, { count: model.bag, key: "product-listing" })
          )
        ),
        h.p.attr("role", "status").attr("class", "sr-only").children(model.status),
        h.div.attr("class", "grid @2xl:grid-cols-[14rem_1fr]").children(filterPanel, h.div.attr("class", "p-5").children(grid))
      )
  }
})

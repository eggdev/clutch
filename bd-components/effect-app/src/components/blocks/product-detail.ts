import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Accordion } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { RadioGroup } from "@/components/ui/radio-group"
import { Check, Icon, Minus, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import {
  BagButton,
  ChevronRightIcon,
  CircleCheckIcon,
  HeartIcon,
  HUE,
  makeTimeout,
  plural,
  RefreshCwIcon,
  Stars,
  STOOL_VIEWS,
  StoolArt,
  TruckIcon,
  usd0
} from "./_shop"

// Product detail: a treatment stool. Swipe or arrow through four pictures,
// pick a finish and a size, set the quantity and add it to the bag.

export const FINISHES = [
  { id: "sage", name: "Sage", css: "oklch(0.7 0.08 150)" },
  { id: "sand", name: "Sand", css: "oklch(0.84 0.05 75)" },
  { id: "graphite", name: "Graphite", css: "oklch(0.42 0.012 260)" }
] as const

export const SIZES = [
  { id: "standard", name: "Standard", span: "46 to 60 cm seat", price: 240 },
  { id: "tall", name: "Tall", span: "56 to 76 cm seat", price: 290 }
] as const

/** Review counts by star rating, five stars first. */
const REVIEWS = [
  { stars: 5, count: 160, hue: HUE.green },
  { stars: 4, count: 32, hue: HUE.blue },
  { stars: 3, count: 11, hue: HUE.violet },
  { stars: 2, count: 5, hue: HUE.pink },
  { stars: 1, count: 4, hue: HUE.orange }
] as const

const REVIEW_TOTAL = REVIEWS.reduce((sum, r) => sum + r.count, 0)
const RATING = 4.6
const TITLE = "Willow treatment stool"
const MAX_QTY = 10
const FLASH_MS = 2000
const SWIPE_PX = 48

const finishOf = (id: string) => FINISHES.find((f) => f.id === id) ?? FINISHES[0]
const sizeOf = (id: string) => SIZES.find((s) => s.id === id) ?? SIZES[0]

const Message = UiSchema.TaggedEnum({
  MovedTo: { index: Schema.Number },
  Stepped: { by: Schema.Number },
  PickedFinish: { finish: Schema.String },
  PickedSize: { size: Schema.String },
  ChangedQuantity: { by: Schema.Number },
  ToggledFavourite: {},
  AddedToBag: {},
  FlashEnded: {}
})

const clampIndex = (n: number) => Math.max(0, Math.min(STOOL_VIEWS.length - 1, n))

/**
 * Drag the pictures with a pointer: the strip follows the finger and a drag of
 * more than a few dozen pixels turns the page. The strip is moved through a
 * CSS variable so no message is sent while the pointer is down.
 */
const Swipe = behavior("ProductDetailSwipe", { count: Schema.Number }, ({ node, send }) => {
  const strip = node.querySelector<HTMLElement>("[data-strip]")
  let startX = 0
  let startY = 0
  let pointer = -1
  let dragging = false
  const reset = () => {
    strip?.style.removeProperty("--drag")
    strip?.removeAttribute("data-drag")
    dragging = false
    pointer = -1
  }
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return
    pointer = event.pointerId
    startX = event.clientX
    startY = event.clientY
  }
  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    const dx = event.clientX - startX
    if (!dragging) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - startY)) return
      dragging = true
      node.setPointerCapture(event.pointerId)
      strip?.setAttribute("data-drag", "")
    }
    strip?.style.setProperty("--drag", `${dx}px`)
  }
  const onUp = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    const dx = event.clientX - startX
    const wasDragging = dragging
    reset()
    if (wasDragging && Math.abs(dx) >= SWIPE_PX) send(Message.Stepped({ by: dx < 0 ? 1 : -1 }) as never)
  }
  node.addEventListener("pointerdown", onDown)
  node.addEventListener("pointermove", onMove)
  node.addEventListener("pointerup", onUp)
  node.addEventListener("pointercancel", reset)
  return () => {
    node.removeEventListener("pointerdown", onDown)
    node.removeEventListener("pointermove", onMove)
    node.removeEventListener("pointerup", onUp)
    node.removeEventListener("pointercancel", reset)
  }
})

const FlashTimer = makeTimeout("ProductDetailFlash", Message.FlashEnded())

const OPTION_RADIO = "absolute inset-0 z-10 size-full aspect-auto cursor-pointer rounded-[inherit] border-0 opacity-0 outline-none"
const OPTION_FOCUS =
  "has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-card"

export const ProductDetail = Html.component({
  name: "ProductDetailBlock",
  model: Schema.Struct({
    slide: Schema.Number,
    finish: Schema.String,
    size: Schema.String,
    quantity: Schema.Number,
    favourite: Schema.Boolean,
    bag: Schema.Number,
    token: Schema.Number,
    status: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ slide: 0, finish: "sage", size: "standard", quantity: 1, favourite: false, bag: 0, token: 0, status: "" }),
  update: {
    MovedTo: ($, { index }) => $.evolve({ slide: clampIndex(index) }),
    Stepped: ($, { by }) => $.evolve({ slide: clampIndex($.model.slide + by) }),
    PickedFinish: ($, { finish }) => $.evolve({ finish }),
    PickedSize: ($, { size }) => $.evolve({ size }),
    ChangedQuantity: ($, { by }) => $.evolve({ quantity: Math.max(1, Math.min(MAX_QTY, $.model.quantity + by)) }),
    ToggledFavourite: ($) => $.evolve({ favourite: !$.model.favourite }),
    AddedToBag: ($) =>
      $.evolve({
        bag: $.model.bag + $.model.quantity,
        token: $.model.token + 1,
        status: `Added ${$.model.quantity} ${TITLE} in ${finishOf($.model.finish).name}, ${sizeOf($.model.size).name}, to the bag.`
      }),
    FlashEnded: ($) => $.evolve({ token: 0, status: "" })
  },
  view: (h, model) => {
    const finish = finishOf(model.finish)
    const size = sizeOf(model.size)
    const total = size.price * model.quantity
    const flashing = model.token !== 0
    const pictureLabel = STOOL_VIEWS[model.slide] ?? STOOL_VIEWS[0]

    const carousel = h.div
      .key("carousel")
      .attr("role", "region")
      .attr("aria-roledescription", "carousel")
      .attr("aria-label", `Pictures of ${TITLE}. Use the arrow keys to see the next picture.`)
      .attr("tabindex", "0")
      .attr(
        "class",
        "relative aspect-[4/5] cursor-grab touch-pan-y select-none overflow-hidden rounded-2xl border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:cursor-grabbing"
      )
      .onMount(Swipe({ count: STOOL_VIEWS.length }))
      .on("keydown", ({ key }: { readonly key: string }) => {
        switch (key) {
          case "ArrowRight":
          case "ArrowDown":
            return Message.Stepped({ by: 1 })
          case "ArrowLeft":
          case "ArrowUp":
            return Message.Stepped({ by: -1 })
          case "Home":
            return Message.MovedTo({ index: 0 })
          case "End":
            return Message.MovedTo({ index: STOOL_VIEWS.length - 1 })
          default:
            return undefined
        }
      })
      .children(
        h.div
          .key("strip")
          .attr("data-strip", "")
          .attr("class", "flex h-full transition-transform duration-300 ease-out data-[drag]:transition-none motion-reduce:transition-none")
          .style({ transform: `translateX(calc(${-model.slide * 100}% + var(--drag, 0px)))` })
          .children(
            STOOL_VIEWS.map((_, index) =>
              h.div
                .key(`slide-${index}`)
                .attr("aria-hidden", index === model.slide ? "false" : "true")
                .attr("class", "relative h-full w-full shrink-0")
                .children(StoolArt(h, { view: index, tone: finish.css, className: "pointer-events-none absolute inset-0 size-full" }))
            )
          ),
        h.span
          .key("count")
          .attr("class", "pointer-events-none absolute right-3 bottom-3 rounded-full bg-card px-2 py-0.5 text-xs font-medium tabular-nums")
          .children(`${model.slide + 1} of ${STOOL_VIEWS.length}`),
        h.p
          .key("live")
          .attr("aria-live", "polite")
          .attr("class", "sr-only")
          .children(`Picture ${model.slide + 1} of ${STOOL_VIEWS.length}: ${pictureLabel}, ${finish.name}.`)
      )

    const thumbs = h.div
      .key("thumbs")
      .attr("role", "group")
      .attr("aria-label", "Choose a picture")
      .attr("class", "grid grid-cols-4 gap-2")
      .children(
        STOOL_VIEWS.map((label, index) => {
          const current = index === model.slide
          return h.button
            .key(`thumb-${index}`)
            .attr("type", "button")
            .attr("aria-label", label)
            .attr("aria-current", current ? "true" : "false")
            .attr(
              "class",
              "relative aspect-square w-full cursor-pointer overflow-hidden rounded-lg outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-[0.96]"
            )
            .on("click", Message.MovedTo({ index }))
            .children(
              h.span
                .key("tile")
                .attr("class", cn("absolute inset-0 overflow-hidden rounded-lg border border-border transition-opacity", !current && "opacity-70 hover:opacity-100"))
                .children(StoolArt(h, { view: index, tone: finish.css, slice: true, className: "size-full" })),
              current ? h.span.key("ring").attr("class", "absolute inset-0 rounded-lg ring-2 ring-foreground ring-inset") : ""
            )
        })
      )

    const finishPicker = h.fieldset.attr("class", "flex flex-col gap-2").children(
      h.legend
        .attr("id", "product-detail-finish")
        .attr("class", "mb-2 text-sm")
        .children(h.span.attr("class", "font-medium").children("Finish"), " ", h.span.attr("class", "text-muted-foreground").children(finish.name)),
      RadioGroup(h, {
        key: "product-detail-finish",
        value: model.finish,
        attrs: { "aria-labelledby": "product-detail-finish" },
        onValueChange: (value) => Message.PickedFinish({ finish: value }),
        view: (g) =>
          g.root({ className: "flex gap-3" }).children(
            FINISHES.map((f) =>
              h.label
                .key(f.id)
                .attr(
                  "class",
                  cn("relative isolate cursor-pointer rounded-full p-0.5", OPTION_FOCUS, model.finish === f.id ? "ring-2 ring-foreground" : "ring-1 ring-border")
                )
                .children(
                  g.item(f.id, { className: OPTION_RADIO, attrs: { "aria-label": f.name } }),
                  h.span
                    .attr("aria-hidden", "true")
                    .attr("class", "block size-7 rounded-full border border-border bg-(--tone)")
                    .style({ "--tone": f.css })
                )
            )
          )
      })
    )

    const sizePicker = h.fieldset.attr("class", "flex flex-col gap-2").children(
      h.legend
        .attr("id", "product-detail-size")
        .attr("class", "mb-2 text-sm")
        .children(h.span.attr("class", "font-medium").children("Size"), " ", h.span.attr("class", "text-muted-foreground").children(size.span)),
      RadioGroup(h, {
        key: "product-detail-size",
        value: model.size,
        attrs: { "aria-labelledby": "product-detail-size" },
        onValueChange: (value) => Message.PickedSize({ size: value }),
        view: (g) =>
          g.root({ className: "grid grid-cols-2 gap-3" }).children(
            SIZES.map((s) =>
              h.label
                .key(s.id)
                .attr(
                  "class",
                  cn(
                    "relative isolate cursor-pointer rounded-xl border px-3 py-2.5",
                    OPTION_FOCUS,
                    model.size === s.id ? "border-foreground" : "border-border hover:border-muted-foreground"
                  )
                )
                .children(
                  g.item(s.id, { className: OPTION_RADIO, attrs: { "aria-label": `${s.name}, ${s.span}, ${usd0(s.price)}` } }),
                  h.span.attr("aria-hidden", "true").attr("class", "flex flex-col").children(
                    h.span.attr("class", "text-sm font-medium").children(s.name),
                    h.span.attr("class", "text-xs text-muted-foreground").children(usd0(s.price))
                  )
                )
            )
          )
      })
    )

    const quantity = h.div
      .key("quantity")
      .attr("role", "group")
      .attr("aria-label", "Quantity")
      .attr("class", "flex h-10 items-center gap-1 rounded-full border border-border px-1")
      .children(
        Button(h, { variant: "ghost", size: "icon-sm", className: "rounded-full" })
          .key("less")
          .attr("aria-label", "One fewer")
          .disabled(model.quantity <= 1)
          .on("click", Message.ChangedQuantity({ by: -1 }))
          .children(Icon(h, Minus, { className: "size-4" })),
        h.span
          .key("value")
          .attr("aria-live", "polite")
          .attr("class", "w-6 text-center text-sm font-medium")
          .children(RollingNumber(h, { key: "product-detail-quantity", text: String(model.quantity) })),
        Button(h, { variant: "ghost", size: "icon-sm", className: "rounded-full" })
          .key("more")
          .attr("aria-label", "One more")
          .disabled(model.quantity >= MAX_QTY)
          .on("click", Message.ChangedQuantity({ by: 1 }))
          .children(Icon(h, Plus, { className: "size-4" }))
      )

    const addToBag = Button(h, { variant: "default", className: "h-10 flex-1" })
      .key("add")
      .on("click", Message.AddedToBag())
      .children(
        flashing
          ? h.span.key("added").attr("class", "flex items-center gap-1.5").children(Icon(h, Check, { className: "size-4" }), "Added to bag")
          : h.span
              .key("add")
              .attr("class", "flex items-center gap-1.5")
              .children("Add to bag,", RollingNumber(h, { key: "product-detail-total", text: usd0(total) }))
      )

    const promises = [
      { icon: TruckIcon, strong: "Free delivery", rest: "Arrives Nov 16 to 18" },
      { icon: RefreshCwIcon, strong: "30 day returns", rest: "We collect it for free" },
      { icon: CircleCheckIcon, strong: "Five year warranty", rest: "Covers the lift and base" }
    ] as const

    const reviews = h.section.attr("aria-label", "Reviews").children(
      h.div.attr("class", "grid items-center gap-5 @md:grid-cols-[auto_1fr]").children(
        h.div.attr("class", "flex flex-col gap-1").children(
          h.span.attr("class", "text-4xl font-semibold tracking-tight").children(String(RATING)),
          Stars(h, { key: "product-detail-summary-stars", value: RATING }),
          h.span.attr("class", "text-xs text-muted-foreground").children(`${REVIEW_TOTAL} reviews`)
        ),
        h.ul.attr("class", "group/bars flex flex-col gap-1").children(
          REVIEWS.map((r) =>
            h.li
              .key(`stars-${r.stars}`)
              .attr("class", "group/row grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2 rounded-md px-1.5 py-1 text-xs")
              .children(
                h.span.attr("class", "text-muted-foreground").children(plural(r.stars, "star")),
                h.span
                  .attr("aria-hidden", "true")
                  .attr("class", "h-2 overflow-hidden rounded-full bg-border")
                  .children(
                    h.span
                      .attr(
                        "class",
                        cn(
                          "block h-full rounded-full motion-safe:transition-opacity group-has-[li:hover]/bars:opacity-30 group-hover/row:opacity-100!",
                          r.hue.bar
                        )
                      )
                      .style({ width: `${(r.count / REVIEWS[0].count) * 100}%` })
                  ),
                h.span.attr("class", "text-right tabular-nums").children(String(r.count))
              )
          )
        )
      )
    )

    const details = [
      {
        value: "care",
        title: "Materials and care",
        body: "Seamless vinyl seat over high-density foam, wipe clean with any clinical disinfectant. Powder-coated steel base on five soft castors."
      },
      {
        value: "size",
        title: "Size and weight",
        body: "Seat 38 cm across. The gas lift holds up to 135 kg. The stool weighs 7.2 kg and ships fully assembled."
      },
      {
        value: "delivery",
        title: "Delivery and returns",
        body: "Free delivery to any clinic in 3 to 5 working days. Return it unused within 30 days and we collect it for free."
      }
    ] as const

    const accordion = Accordion(h, {
      key: "product-detail-details",
      type: "single",
      collapsible: true,
      defaultValue: "care",
      view: (a) =>
        a.root().children(
          details.map((d) =>
            a.item({
              value: d.value,
              view: (i) =>
                h.div.children(
                  i.trigger({ className: "py-3.5 text-sm hover:no-underline focus-visible:outline-none focus-visible:underline" }).children(d.title),
                  i.content().children(h.p.attr("class", "text-muted-foreground").children(d.body))
                )
            })
          )
        )
    })

    return h.section
      .attr("aria-labelledby", "product-detail-name")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FlashTimer({ token: model.token, ms: FLASH_MS }))
      .children(
        h.header.attr("class", "flex items-center justify-between gap-3 border-b border-border px-5 py-3").children(
          h.nav.attr("aria-label", "Breadcrumb").children(
            h.ol.attr("class", "flex items-center gap-1 text-sm text-muted-foreground").children(
              h.li.key("shop").children("Clinic shop"),
              h.li.key("c1").attr("aria-hidden", "true").children(Icon(h, ChevronRightIcon, { className: "size-3.5" })),
              h.li.key("seating").children("Seating"),
              h.li.key("c2").attr("aria-hidden", "true").children(Icon(h, ChevronRightIcon, { className: "size-3.5" })),
              h.li.key("here").attr("aria-current", "page").attr("class", "truncate text-foreground").children(TITLE)
            )
          ),
          BagButton(h, { count: model.bag, key: "product-detail" })
        ),
        h.div.attr("class", "grid gap-8 p-5 @3xl:grid-cols-2").children(
          h.div.attr("class", "flex flex-col gap-3 self-start").children(carousel, thumbs),
          h.div.attr("class", "flex flex-col gap-5").children(
            h.div.attr("class", "flex flex-col gap-2").children(
              h.div.attr("class", "flex items-start justify-between gap-3").children(
                h.h2.attr("id", "product-detail-name").attr("class", "text-2xl font-semibold tracking-tight").children(TITLE),
                Button(h, { variant: "outline", size: "icon" })
                  .attr("aria-pressed", model.favourite ? "true" : "false")
                  .attr("aria-label", "Save to favourites")
                  .on("click", Message.ToggledFavourite())
                  .children(
                    Icon(h, HeartIcon, {
                      className: cn("size-4 transition-colors", model.favourite && "fill-pink-400 stroke-pink-400")
                    })
                  )
              ),
              h.div.attr("class", "flex flex-wrap items-center gap-3").children(
                RollingNumber(h, { key: "product-detail-price", text: usd0(size.price), className: "text-xl font-medium" }),
                h.span.attr("class", "flex items-center gap-1.5 text-sm text-muted-foreground").children(
                  Stars(h, { key: "product-detail-stars", value: RATING }),
                  `${RATING} (${REVIEW_TOTAL})`
                )
              ),
              h.p
                .attr("class", "text-sm text-muted-foreground")
                .children(
                  "A low, steady stool for treatment rooms. The seat rises and sinks with one lever, and the castors roll quietly on clinic floors."
                )
            ),
            finishPicker,
            sizePicker,
            h.div.attr("class", "flex items-center gap-2").children(quantity, addToBag),
            h.p.attr("role", "status").attr("class", "sr-only").children(model.status),
            h.ul.attr("class", "flex flex-col gap-2 border-y border-border py-4 text-sm").children(
              promises.map((p) =>
                h.li.key(p.strong).attr("class", "flex items-center gap-2").children(
                  Icon(h, p.icon, { className: "size-4 text-muted-foreground" }),
                  h.span.attr("class", "font-medium").children(p.strong),
                  h.span.attr("class", "text-muted-foreground").children(p.rest)
                )
              )
            ),
            reviews,
            accordion
          )
        )
      )
  }
})

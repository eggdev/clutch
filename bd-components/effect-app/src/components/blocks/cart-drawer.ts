import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet } from "@/components/ui/sheet"
import { Icon, Minus, Plus, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { cents, CircleCheckIcon, HUE, KitArt, type KitKind, plural, ShoppingBagIcon, TagIcon, Trash2Icon, TruckIcon, usd, usd0 } from "./_shop"

// Shop with cart drawer: add supplies to the cart, then change quantities,
// apply a code and check out in a side drawer.

export interface Supply {
  readonly id: string
  readonly name: string
  readonly note: string
  readonly price: number
  readonly kind: KitKind
}

export const SUPPLIES: ReadonlyArray<Supply> = [
  { id: "stand", name: "Check-in tablet stand", note: "Swivel base, fits 11 inch tablets", price: 89, kind: "stand" },
  { id: "clock", name: "Queue clock", note: "Wall clock that shows the next patient", price: 64, kind: "clock" },
  { id: "cards", name: "Appointment cards", note: "500 cards printed with your clinic", price: 24, kind: "cards" },
  { id: "signs", name: "Room sign set", note: "Six door signs with booking codes", price: 38, kind: "signs" }
]

const FREE_DELIVERY_FROM = 120
const DELIVERY_FEE = 9
const MAX_QTY = 20
const ORDER_ID = "FH-5521"

/** Promo codes: the code, what it is called on the receipt and its rate. */
const PROMOS: Readonly<Record<string, { readonly label: string; readonly rate: number }>> = {
  FERN10: { label: "Front desk week, 10% off", rate: 0.1 }
}

interface Line {
  readonly id: string
  readonly qty: number
}

const supplyOf = (id: string) => SUPPLIES.find((s) => s.id === id)

/** The cart's amounts: what the lines add up to, any code's discount and delivery. */
export const totalsOf = (lines: ReadonlyArray<Line>, code: string) => {
  const subtotal = cents(lines.reduce((sum, l) => sum + (supplyOf(l.id)?.price ?? 0) * l.qty, 0))
  const promo = PROMOS[code]
  const discount = promo === undefined ? 0 : cents(subtotal * promo.rate)
  // Delivery is judged on the goods, before a code takes anything off.
  const delivery = subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE
  return { subtotal, discount, delivery, total: cents(subtotal - discount + delivery) }
}

const Message = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  AddedItem: { id: Schema.String },
  ChangedQuantity: { id: Schema.String, qty: Schema.Number },
  RemovedItem: { id: Schema.String },
  EditedCode: { value: Schema.String },
  AppliedCode: {},
  RemovedCode: {},
  CheckedOut: {},
  KeptShopping: {}
})

/** Gives focus back to the element it is mounted on each time `token` goes up (the drawer closing). */
const ReturnFocus = behavior("CartDrawerReturnFocus", { token: Schema.Number }, ({ node, args }) => {
  const last = Number(node.dataset.token ?? "0")
  node.dataset.token = String(args.token)
  if (args.token === last) return undefined
  const frame = requestAnimationFrame(() => node.focus())
  return () => cancelAnimationFrame(frame)
})

/** Puts focus on the drawer's close button when the drawer opens, as the kit's dialog does not. */
const FocusOnOpen = behavior("CartDrawerFocusOnOpen", { open: Schema.Boolean }, ({ node, args }) => {
  if (!args.open) return undefined
  const frame = requestAnimationFrame(() => {
    const dialog = node.closest("[role=dialog]") ?? node
    if (!dialog.contains(document.activeElement)) node.querySelector<HTMLElement>("[data-close]")?.focus()
  })
  return () => cancelAnimationFrame(frame)
})

export const CartDrawer = Html.component({
  name: "CartDrawerBlock",
  model: Schema.Struct({
    open: Schema.Boolean,
    lines: Schema.Array(Schema.Struct({ id: Schema.String, qty: Schema.Number })),
    code: Schema.String,
    draft: Schema.String,
    error: Schema.String,
    placed: Schema.Boolean,
    closed: Schema.Number,
    status: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ open: false, lines: [{ id: "cards", qty: 2 }], code: "", draft: "", error: "", placed: false, closed: 0, status: "" }),
  update: {
    SetOpen: ($, { open }) =>
      open
        ? $.evolve({ open: true, error: "" })
        : $.evolve({ open: false, placed: false, closed: $.model.closed + 1, error: "", draft: "" }),
    AddedItem: ($, { id }) => {
      const supply = supplyOf(id)
      if (supply === undefined) return $.model
      const there = $.model.lines.some((l) => l.id === id)
      const lines = there
        ? $.model.lines.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l))
        : [...$.model.lines, { id, qty: 1 }]
      return $.evolve({ lines, status: `${supply.name} added to the cart.` })
    },
    ChangedQuantity: ($, { id, qty }) =>
      $.evolve({ lines: $.model.lines.map((l) => (l.id === id ? { ...l, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : l)) }),
    RemovedItem: ($, { id }) =>
      $.evolve({ lines: $.model.lines.filter((l) => l.id !== id), status: `${supplyOf(id)?.name ?? "Item"} removed from the cart.` }),
    EditedCode: ($, { value }) => $.evolve({ draft: value, error: "" }),
    AppliedCode: ($) => {
      const code = $.model.draft.trim().toUpperCase()
      if (code === "") return $.evolve({ error: "Enter a promo code." })
      if (PROMOS[code] === undefined) return $.evolve({ error: `${code} is not a valid code.` })
      return $.evolve({ code, draft: "", error: "", status: `${code} applied, ${PROMOS[code].label}.` })
    },
    RemovedCode: ($) => $.evolve({ code: "", status: `${$.model.code} removed.` }),
    CheckedOut: ($) => ($.model.lines.length === 0 ? $.model : $.evolve({ placed: true, lines: [], code: "", status: `Order ${ORDER_ID} placed.` })),
    KeptShopping: ($) => $.evolve({ open: false, placed: false, closed: $.model.closed + 1 })
  },
  view: (h, model) => {
    const t = totalsOf(model.lines, model.code)
    const count = model.lines.reduce((sum, l) => sum + l.qty, 0)
    const toFree = cents(Math.max(0, FREE_DELIVERY_FROM - t.subtotal))
    const free = toFree === 0 && t.subtotal > 0

    const productCard = (s: Supply) =>
      h.article
        .key(s.id)
        .attr("class", "flex flex-col gap-3 rounded-xl border border-border p-3")
        .children(
          h.div.attr("class", "rounded-lg bg-background p-2").children(KitArt(h, { kind: s.kind, className: "mx-auto block h-24 w-full" })),
          h.div.attr("class", "flex min-w-0 flex-1 flex-col gap-0.5").children(
            h.h3.attr("class", "text-sm font-medium").children(s.name),
            h.p.attr("class", "text-xs text-balance text-muted-foreground").children(s.note)
          ),
          h.div.attr("class", "flex items-center justify-between gap-2").children(
            h.span.attr("class", "font-semibold tabular-nums").children(usd0(s.price)),
            Button(h, { variant: "outline", size: "sm", className: "gap-1.5 px-3 text-sm font-semibold" })
              .attr("aria-label", `Add ${s.name} to the cart`)
              .on("click", Message.AddedItem({ id: s.id }))
              .children(Icon(h, Plus, { className: "size-4" }), "Add to cart")
          )
        )

    const lineItem = (line: Line) => {
      const s = supplyOf(line.id)
      if (s === undefined) return ""
      return h.li.key(line.id).attr("class", "overflow-hidden").children(
        h.div.attr("class", "flex gap-3 py-3").children(
          h.span
            .attr("class", "grid size-14 shrink-0 place-items-center rounded-lg bg-background")
            .children(KitArt(h, { kind: s.kind, className: "block h-10 w-12" })),
          h.div.attr("class", "flex min-w-0 flex-1 flex-col gap-2").children(
            h.div.attr("class", "flex items-baseline justify-between gap-2 text-sm").children(
              h.span.attr("class", "min-w-0 font-medium").children(s.name),
              RollingNumber(h, { key: `line-${s.id}-price`, text: usd(s.price * line.qty), className: "font-medium" })
            ),
            h.div.attr("class", "flex items-center justify-between gap-2").children(
              h.div.attr("class", "inline-flex items-center gap-1 rounded-full border border-border bg-background p-1").children(
                Button(h, { variant: "ghost", size: "icon-sm", className: "size-8 rounded-full" })
                  .key("less")
                  .attr("aria-label", `Remove one from quantity of ${s.name.toLowerCase()}`)
                  .disabled(line.qty <= 1)
                  .on("click", Message.ChangedQuantity({ id: s.id, qty: line.qty - 1 }))
                  .children(Icon(h, Minus, { className: "size-4" })),
                h.div
                  .key("qty")
                  .attr("role", "spinbutton")
                  .attr("tabindex", "0")
                  .attr("aria-label", `Quantity of ${s.name}`)
                  .attr("aria-valuenow", String(line.qty))
                  .attr("aria-valuemin", "1")
                  .attr("aria-valuemax", String(MAX_QTY))
                  .attr(
                    "class",
                    "flex min-w-10 cursor-default justify-center rounded-md px-1 text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  )
                  .on("keydown", ({ key }: { readonly key: string }) => {
                    switch (key) {
                      case "ArrowUp":
                      case "ArrowRight":
                        return Message.ChangedQuantity({ id: s.id, qty: line.qty + 1 })
                      case "ArrowDown":
                      case "ArrowLeft":
                        return Message.ChangedQuantity({ id: s.id, qty: line.qty - 1 })
                      case "Home":
                        return Message.ChangedQuantity({ id: s.id, qty: 1 })
                      case "End":
                        return Message.ChangedQuantity({ id: s.id, qty: MAX_QTY })
                      default:
                        return undefined
                    }
                  })
                  .children(RollingNumber(h, { key: `line-${s.id}-qty`, text: String(line.qty) })),
                Button(h, { variant: "ghost", size: "icon-sm", className: "size-8 rounded-full" })
                  .key("more")
                  .attr("aria-label", `Add one to quantity of ${s.name.toLowerCase()}`)
                  .disabled(line.qty >= MAX_QTY)
                  .on("click", Message.ChangedQuantity({ id: s.id, qty: line.qty + 1 }))
                  .children(Icon(h, Plus, { className: "size-4" }))
              ),
              Button(h, { variant: "ghost", size: "sm", className: "gap-1.5 px-3 text-sm font-semibold" })
                .attr("aria-label", `Remove ${s.name}`)
                .on("click", Message.RemovedItem({ id: s.id }))
                .children(Icon(h, Trash2Icon, { className: "size-4" }), "Remove")
            )
          )
        )
      )
    }

    const promoCode =
      model.code !== ""
        ? h.div.key("chip").attr("class", "flex min-h-9 items-center").children(
            h.span
              .attr("class", cn("inline-flex items-center gap-2 rounded-full py-1.5 pr-2 pl-3 text-sm font-medium", HUE.green.soft, HUE.green.text))
              .children(
                Icon(h, TagIcon, { className: "size-3.5" }),
                model.code,
                h.button
                  .attr("type", "button")
                  .attr("aria-label", `Remove code ${model.code}`)
                  .attr(
                    "class",
                    "grid size-5 cursor-pointer place-items-center rounded-full outline-none hover:bg-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))]/20 focus-visible:ring-2 focus-visible:ring-ring"
                  )
                  .on("click", Message.RemovedCode())
                  .children(Icon(h, X, { className: "size-3" }))
              )
          )
        : h.form
            .key("promo")
            .attr("class", "flex flex-col gap-1.5")
            .on("submit", Message.AppliedCode(), { preventDefault: true })
            .children(
              h.div.attr("class", "flex gap-2").children(
                Input(h, { className: "h-9 flex-1 bg-background text-base md:text-sm" })
                  .attr("type", "text")
                  .attr("placeholder", "Promo code")
                  .attr("aria-label", "Promo code")
                  .attr("autocomplete", "off")
                  .attr("spellcheck", "false")
                  .attr("aria-invalid", model.error === "" ? "false" : "true")
                  .attr("aria-describedby", "cart-drawer-promo-note")
                  .value(model.draft)
                  .on("input", ({ value }: { readonly value: string }) => Message.EditedCode({ value })),
                Button(h, { variant: "outline", className: "h-9 px-4" }).attr("type", "submit").children("Apply")
              ),
              h.p
                .attr("id", "cart-drawer-promo-note")
                .attr("aria-live", "polite")
                .attr("class", cn("text-xs", model.error === "" ? "text-muted-foreground" : "text-destructive"))
                .children(model.error === "" ? "Try FERN10." : model.error)
            )

    const row = (label: string, value: string, key: string, tone?: string) =>
      h.div.key(key).attr("class", "flex justify-between gap-4").children(
        h.dt.attr("class", "text-muted-foreground").children(label),
        h.dd.attr("class", tone).children(RollingNumber(h, { key: `row-${key}`, text: value }))
      )

    const cartView = h.div.key("cart").attr("class", "flex min-h-0 flex-1 flex-col").children(
      h.div.attr("class", "flex-1 overflow-y-auto px-4").children(
        h.div.attr("class", "flex flex-col gap-2 py-3").children(
          h.p.attr("class", "flex items-center gap-2 text-sm").children(
            Icon(h, TruckIcon, { className: cn("size-4", HUE.green.text) }),
            free ? "Delivery is free on this order." : `Add ${usd(toFree)} more for free delivery.`
          ),
          h.span
            .attr("role", "progressbar")
            .attr("aria-label", "Progress toward free delivery")
            .attr("aria-valuemin", "0")
            .attr("aria-valuemax", String(FREE_DELIVERY_FROM))
            .attr("aria-valuenow", String(Math.min(t.subtotal, FREE_DELIVERY_FROM)))
            .attr("class", "h-1.5 overflow-hidden rounded-full bg-muted")
            .children(
              h.span
                .attr("class", cn("block h-full origin-left rounded-full transition-transform duration-300 motion-reduce:transition-none", HUE.green.bar))
                .style({ transform: `scaleX(${Math.min(1, t.subtotal / FREE_DELIVERY_FROM)})` })
            )
        ),
        model.lines.length === 0
          ? h.p.attr("class", "py-12 text-center text-sm text-muted-foreground").children("The cart is empty.")
          : h.ul.attr("aria-label", "Products in the cart").attr("class", "flex flex-col divide-y divide-border").children(model.lines.map(lineItem))
      ),
      h.div.attr("class", "flex flex-col gap-3 border-t border-border p-4").children(
        h.div.attr("class", "min-h-9").children(promoCode),
        h.dl.attr("class", "flex flex-col gap-1 text-sm").children(
          row("Subtotal", usd(t.subtotal), "subtotal"),
          t.discount > 0 ? row(PROMOS[model.code]?.label ?? "Discount", `-${usd(t.discount)}`, "discount", HUE.green.text) : "",
          row("Delivery", t.delivery === 0 ? "Free" : usd(t.delivery), "delivery"),
          h.div.key("total").attr("class", "flex items-baseline justify-between gap-4 pt-1").children(
            h.dt.attr("class", "font-medium").children("Total"),
            h.dd.children(RollingNumber(h, { key: "row-total", text: usd(t.total), className: "text-lg font-semibold" }))
          )
        ),
        Button(h, { className: cn("h-10 px-5", model.lines.length === 0 && "opacity-50") })
          .attr("aria-disabled", model.lines.length === 0 ? "true" : "false")
          .on("click", Message.CheckedOut())
          .children("Check out"),
        h.p.attr("class", "text-center text-xs text-muted-foreground").children("Pays with Visa ending 4242 on file.")
      )
    )

    const receiptView = h.div
      .key("receipt")
      .attr("role", "status")
      .attr("class", "flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center")
      .children(
        Icon(h, CircleCheckIcon, { className: cn("size-10", HUE.green.text) }),
        h.p.attr("class", "text-base font-semibold").children(`Order ${ORDER_ID} placed`),
        h.p.attr("class", "text-sm text-muted-foreground").children("It ships tomorrow to Harbour Street Clinic. A receipt is on its way."),
        Button(h, { variant: "outline", className: "mt-1" }).on("click", Message.KeptShopping()).children("Keep shopping")
      )

    return h.section
      .attr("aria-labelledby", "cart-drawer-title")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .children(
        h.div.attr("class", "relative min-h-136").children(
          h.div.attr("class", "flex flex-col gap-4 p-5").children(
            h.header.attr("class", "flex items-center justify-between gap-3").children(
              h.div.attr("class", "min-w-0").children(
                h.h2.attr("id", "cart-drawer-title").attr("class", "text-lg font-semibold").children("Front desk shop"),
                h.p.attr("class", "text-sm text-muted-foreground").children("Kit that makes check-in faster at your clinic.")
              ),
              Sheet(h, {
                key: "cart-drawer-sheet",
                open: model.open,
                onOpenChange: (open) => Message.SetOpen({ open }),
                view: (s) =>
                  h.div.style({ display: "contents" }).children(
                    s
                      .trigger(Button(h, { variant: "outline", className: "px-4 text-sm font-semibold" }))
                      .onMount(ReturnFocus({ token: model.closed }))
                      .children(
                        h.span.attr("class", "inline-flex items-center gap-2").children(
                          Icon(h, ShoppingBagIcon, { className: "size-4" }),
                          "Cart",
                          h.span
                            .attr("class", "grid min-w-5 place-items-center rounded-full bg-sky-400/15 px-1.5 text-xs font-semibold text-sky-300 tabular-nums")
                            .children(RollingNumber(h, { key: "cart-count", text: String(count) }))
                        ),
                        h.span.attr("class", "sr-only").children(`, ${plural(count, "item")}`)
                      ),
                    s
                      .content({
                        side: "right",
                        className:
                          "flex w-full max-w-sm flex-col gap-0 border-l border-border bg-card p-0 shadow-xl sm:max-w-sm [&_button.absolute.right-4]:hidden"
                      })
                      ?.children(
                        h.header
                          .attr("class", "flex items-center justify-between gap-3 border-b border-border px-4 py-3")
                          .onMount(FocusOnOpen({ open: model.open }))
                          .children(
                          s.title({ className: "text-base" }).children("Your cart"),
                          s
                            .close(Button(h, { variant: "ghost", size: "icon" }))
                            .attr("aria-label", "Close the cart")
                            .attr("data-close", "")
                            .children(Icon(h, X, { className: "size-4" }))
                        ),
                        s.description({ className: "sr-only" }).children("Review the cart, apply a promo code and check out."),
                        model.placed ? receiptView : cartView
                      )
                  )
              })
            ),
            h.div.attr("class", "grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:grid-cols-4").children(SUPPLIES.map(productCard)),
            h.p.attr("aria-live", "polite").attr("class", "sr-only").children(model.status)
          )
        )
      )
  }
})

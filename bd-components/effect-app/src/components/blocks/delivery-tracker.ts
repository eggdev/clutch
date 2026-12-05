import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { RadioGroup } from "@/components/ui/radio-group"
import { Check, Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { HUE, MapPinIcon, MessageSquareIcon, PhoneIcon, RefreshCwIcon, SupplyArt, type SupplyKind, TruckIcon } from "./_shop"

// Delivery tracker: follow a supplies order from packing to the clinic door.
// "Play the next update" steps through five states; the courier panel sends a
// note for the driver.

interface Stage {
  readonly title: string
  readonly detail: string
  readonly label: string
  readonly eta: string
  readonly window: string
  readonly checked: string
}

/** What the header says at each of the five steps. */
const STAGES: ReadonlyArray<Stage> = [
  {
    title: "Order placed",
    detail: "Waiting at the Lindengrove warehouse",
    label: "Arriving by",
    eta: "4:30 pm",
    window: "Thursday, 2:00 to 6:00 pm",
    checked: "9:12 am"
  },
  {
    title: "Packed and labelled",
    detail: "On the loading bay in Wakefield",
    label: "Arriving by",
    eta: "3:50 pm",
    window: "Thursday, 2:00 to 5:00 pm",
    checked: "4:47 pm"
  },
  {
    title: "Out for delivery",
    detail: "On the van, 14 stops away",
    label: "Arriving by",
    eta: "2:40 pm",
    window: "Today, 2:15 to 3:15 pm",
    checked: "8:05 am"
  },
  {
    title: "Arriving soon",
    detail: "Two streets away on Church Lane",
    label: "Arriving by",
    eta: "2:22 pm",
    window: "Today, 2:15 to 2:30 pm",
    checked: "2:09 pm"
  },
  {
    title: "Delivered",
    detail: "Signed for at the front desk by R. Ashby",
    label: "Arrived at",
    eta: "2:18 pm",
    window: "Today",
    checked: "2:18 pm"
  }
]

const STEPS = ["Ordered", "Packed", "Out for delivery", "Arriving", "Delivered"] as const

/** The order's history, oldest first: the first `stage + 1` entries show, newest on top. */
const UPDATES: ReadonlyArray<{ readonly text: string; readonly when: string }> = [
  { text: "Lindengrove confirmed the order and took payment", when: "Tue 9:12 am" },
  { text: "Packed in two boxes and handed to Swiftway Couriers", when: "Wed 4:47 pm" },
  { text: "Loaded onto van 7 at the Whitby depot", when: "Thu 8:05 am" },
  { text: "The driver is two stops away", when: "Thu 2:09 pm" },
  { text: "Delivered to the front desk and signed for", when: "Thu 2:18 pm" }
]

const ITEMS: ReadonlyArray<{ readonly name: string; readonly note: string; readonly kind: SupplyKind }> = [
  { name: "Nitrile exam gloves", note: "Medium, 4 boxes of 100", kind: "gloves" },
  { name: "Ear thermometer", note: "1 unit with 40 covers", kind: "thermometer" },
  { name: "Crepe bandage rolls", note: "7.5 cm, pack of 12", kind: "bandage" }
]

export const NOTES = ["Leave with the front desk", "Use the side door on Church Lane", "Call when outside"] as const

const LAST_STAGE = STAGES.length - 1

const Message = UiSchema.TaggedEnum({
  PlayedNext: {},
  OpenedContact: {},
  ClosedContact: {},
  Called: {},
  Messaged: {},
  PickedNote: { note: Schema.String },
  SentNote: {}
})

/** Moves focus into the courier panel when it opens, and back to the button that opened it when it closes. */
const ContactFocus = behavior("DeliveryTrackerContactFocus", { open: Schema.Boolean, token: Schema.Number }, ({ node, args }) => {
  const last = Number(node.dataset.token ?? "0")
  node.dataset.token = String(args.token)
  if (args.open && args.token !== last) {
    const frame = requestAnimationFrame(() => node.querySelector<HTMLElement>("[data-first]")?.focus())
    return () => cancelAnimationFrame(frame)
  }
  if (!args.open && args.token !== last) {
    const frame = requestAnimationFrame(() => node.querySelector<HTMLElement>("[data-open-contact]")?.focus())
    return () => cancelAnimationFrame(frame)
  }
  return undefined
})

export const DeliveryTracker = Html.component({
  name: "DeliveryTrackerBlock",
  model: Schema.Struct({
    stage: Schema.Number,
    contact: Schema.Boolean,
    toggled: Schema.Number,
    note: Schema.String,
    sent: Schema.Boolean,
    status: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ stage: 2, contact: false, toggled: 0, note: NOTES[0], sent: false, status: "" }),
  update: {
    PlayedNext: ($) => $.evolve({ stage: $.model.stage >= LAST_STAGE ? 0 : $.model.stage + 1 }),
    OpenedContact: ($) => $.evolve({ contact: true, toggled: $.model.toggled + 1, status: "" }),
    ClosedContact: ($) => $.evolve({ contact: false, toggled: $.model.toggled + 1, status: "" }),
    Called: ($) => $.evolve({ status: "Calling the driver on the depot line." }),
    Messaged: ($) => $.evolve({ status: "Message to the driver opened." }),
    PickedNote: ($, { note }) => $.evolve({ note, sent: false, status: "" }),
    SentNote: ($) => ($.model.sent ? $.model : $.evolve({ sent: true, status: "The driver has your note." }))
  },
  view: (h, model) => {
    const stage = STAGES[model.stage] ?? STAGES[0]!
    const stop = (i: number) => `${i * 25}%`

    const header = h.header.attr("class", "flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-4").children(
      h.div
        .attr("aria-live", "polite")
        .attr("aria-atomic", "true")
        .attr("class", "min-w-0")
        .children(
          h.h2.attr("id", "delivery-tracker-title").attr("class", "text-xl font-semibold tracking-tight").children(stage.title),
          h.p.attr("class", "text-sm text-muted-foreground").children(stage.detail)
        ),
      h.div.attr("class", "text-left @md:text-right").children(
        h.p.attr("class", "text-sm text-muted-foreground").children(stage.label),
        RollingNumber(h, { key: "delivery-tracker-eta", text: stage.eta, className: "text-2xl font-semibold tracking-tight" }),
        h.p.attr("class", "text-xs text-muted-foreground").children(stage.window)
      )
    )

    const track = h.div.attr("class", "border-b border-border px-2 py-5").children(
      h.div.attr("class", "px-3").children(
        h.div.attr("aria-hidden", "true").attr("class", "relative mx-[10%] h-10").children(
          h.span.key("rail").attr("class", "absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border"),
          h.span
            .key("fill")
            .attr(
              "class",
              cn(
                "absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full motion-safe:transition-[width] motion-safe:duration-500",
                HUE.green.bar
              )
            )
            .style({ width: stop(model.stage) }),
          STEPS.map((_, i) =>
            i === model.stage
              ? ""
              : h.span
                  .key(`stop-${i}`)
                  .attr(
                    "class",
                    cn(
                      "absolute top-1/2 grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full",
                      i < model.stage ? cn(HUE.green.bar, "text-card") : "border-2 border-border bg-card"
                    )
                  )
                  .style({ left: stop(i) })
                  .children(i < model.stage ? Icon(h, Check, { className: "size-3" }) : "")
          ),
          h.span
            .key("marker")
            .attr(
              "class",
              cn(
                "absolute top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[color-mix(in_oklch,var(--color-green-400)_62%,var(--color-neutral-400))] bg-card shadow-sm motion-safe:transition-[left] motion-safe:duration-500",
                HUE.green.text
              )
            )
            .style({ left: stop(model.stage) })
            .children(Icon(h, TruckIcon, { className: "size-4" }))
        ),
        h.ol.attr("class", "mt-1 grid grid-cols-5 gap-1 text-center").children(
          STEPS.map((name, i) =>
            h.li
              .key(name)
              .attr("aria-current", i === model.stage ? "step" : undefined)
              .attr("class", cn("text-xs", i <= model.stage ? "text-foreground" : "text-muted-foreground"))
              .children(
                h.span.attr("class", i === model.stage ? "font-medium" : "").children(name),
                h.span.attr("class", "sr-only").children(i < model.stage ? ", done" : i === model.stage ? ", latest" : ", to come")
              )
          )
        )
      )
    )

    const shown = UPDATES.slice(0, model.stage + 1).reverse()
    const updates = h.section.attr("aria-labelledby", "delivery-tracker-updates").attr("class", "flex flex-col gap-3 p-5").children(
      h.div.attr("class", "flex flex-wrap items-center justify-between gap-2").children(
        h.h3.attr("id", "delivery-tracker-updates").attr("class", "text-sm font-medium").children("Updates"),
        Button(h, { variant: "outline", size: "sm", className: "gap-1.5 px-3 text-sm font-semibold" })
          .on("click", Message.PlayedNext())
          .children(Icon(h, RefreshCwIcon, { className: "size-4" }), model.stage >= LAST_STAGE ? "Replay from the order" : "Play the next update")
      ),
      h.ol.attr("class", "flex flex-col").children(
        shown.map((u, i) => {
          const latest = i === 0
          return h.li.key(u.text).children(
            h.div.attr("class", "relative flex gap-3 pb-4").children(
              h.span.attr("aria-hidden", "true").attr("class", "relative flex w-3 shrink-0 justify-center").children(
                h.span.attr("class", cn("mt-1.5 rounded-full", latest ? cn("size-3", HUE.green.bar) : "size-2.5 bg-border")),
                i < shown.length - 1 ? h.span.attr("class", "absolute top-5 -bottom-3 w-px bg-border") : ""
              ),
              h.span.attr("class", "flex flex-col").children(
                h.span.attr("class", cn("text-sm", latest && "font-medium")).children(u.text),
                h.span.attr("class", "text-xs text-muted-foreground").children(u.when)
              )
            )
          )
        })
      ),
      h.p.attr("class", "text-xs text-muted-foreground").children(`Last checked ${stage.checked}`)
    )

    const contactPanel = h.div
      .key("contact-panel")
      .attr("role", "region")
      .attr("aria-label", "Contact the courier")
      .attr("class", "flex flex-col gap-3 p-4")
      .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.ClosedContact() : undefined))
      .children(
        h.div.attr("class", "flex items-start justify-between gap-3").children(
          h.div.children(
            h.p.attr("class", "text-sm font-medium").children("Dani Hartwell, Swiftway Couriers"),
            h.p.attr("class", "text-xs text-muted-foreground").children("Van 7, Whitby depot")
          ),
          Button(h, { variant: "ghost", size: "icon-sm" })
            .attr("aria-label", "Close contact options")
            .on("click", Message.ClosedContact())
            .children(Icon(h, X, { className: "size-4" }))
        ),
        h.div.attr("class", "grid grid-cols-2 gap-2").children(
          Button(h, { variant: "outline", size: "sm", className: "gap-1.5 px-3 text-sm font-semibold" })
            .key("call")
            .attr("data-first", "")
            .on("click", Message.Called())
            .children(Icon(h, PhoneIcon, { className: "size-4" }), "Call"),
          Button(h, { variant: "outline", size: "sm", className: "gap-1.5 px-3 text-sm font-semibold" })
            .key("message")
            .on("click", Message.Messaged())
            .children(Icon(h, MessageSquareIcon, { className: "size-4" }), "Message")
        ),
        h.div.attr("class", "flex flex-col gap-1.5").children(
          h.p.attr("id", "delivery-tracker-note").attr("class", "mb-1.5 text-xs text-muted-foreground").children("Note for the driver"),
          RadioGroup(h, {
            key: "delivery-tracker-note",
            value: model.note,
            attrs: { "aria-labelledby": "delivery-tracker-note" },
            onValueChange: (note) => Message.PickedNote({ note }),
            view: (g) =>
              g.root({ className: "grid gap-3" }).children(
                NOTES.map((n) =>
                  h.label.key(n).attr("class", "flex cursor-pointer items-center gap-2 text-sm").children(g.item(n, {}), n)
                )
              )
          })
        ),
        h.div.attr("class", "flex items-center justify-between gap-2").children(
          h.p.attr("role", "status").attr("class", "text-xs text-muted-foreground").children(model.status),
          Button(h, { size: "sm", className: "gap-1.5 px-3 text-sm font-semibold" })
            .attr("aria-disabled", model.sent ? "true" : "false")
            .disabled(model.sent)
            .on("click", Message.SentNote())
            .children(model.sent ? "Note sent" : "Send note")
        )
      )

    const aside = h.aside
      .attr("aria-label", "Order details")
      .attr("class", "flex flex-col gap-4 border-t border-border p-5 @2xl:border-t-0 @2xl:border-l")
      .children(
        h.div.attr("class", "flex flex-col gap-3").children(
          h.h3.attr("class", "text-sm font-medium").children("From Lindengrove Medical Supply"),
          h.ul.attr("class", "flex flex-col gap-3").children(
            ITEMS.map((item) =>
              h.li.key(item.name).attr("class", "flex items-center gap-3").children(
                h.span
                  .attr("class", "h-12 w-10 shrink-0 overflow-hidden rounded-md border border-border")
                  .children(SupplyArt(h, { kind: item.kind, className: "size-full" })),
                h.span.attr("class", "flex min-w-0 flex-col").children(
                  h.span.attr("class", "truncate text-sm").children(item.name),
                  h.span.attr("class", "text-xs text-muted-foreground").children(item.note)
                )
              )
            )
          )
        ),
        h.div.attr("class", "flex gap-2 text-sm").children(
          Icon(h, MapPinIcon, { className: "mt-0.5 size-4 shrink-0 text-muted-foreground" }),
          h.address.attr("class", "not-italic").children(
            h.span.attr("class", "block font-medium").children("Fernhill, Harbour Street clinic"),
            h.span.attr("class", "block text-muted-foreground").children("4 Quayside, Whitby YO21 1DH")
          )
        ),
        h.div
          .attr("class", cn("overflow-hidden border border-border", model.contact ? "rounded-2xl" : "rounded-lg"))
          .onMount(ContactFocus({ open: model.contact, token: model.toggled }))
          .children(
            model.contact
              ? contactPanel
              : Button(h, { variant: "ghost", className: "h-9 w-full gap-2 px-4 text-sm font-semibold" })
                  .key("contact-open")
                  .attr("data-open-contact", "")
                  .attr("aria-expanded", "false")
                  .on("click", Message.OpenedContact())
                  .children(Icon(h, PhoneIcon, { className: "size-4" }), "Contact the courier")
          )
      )

    return h.section
      .attr("aria-labelledby", "delivery-tracker-title")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .children(header, track, h.div.attr("class", "grid @2xl:grid-cols-[1fr_17rem]").children(updates, aside))
  }
})

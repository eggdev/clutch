// Cancel a plan: give a reason, weigh an option that answers it, and cancel
// with a press-and-hold once you are sure. Three steps, each reachable with
// Back, and a closing state that can be undone.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup } from "@/components/ui/toggle-group"
import { Check, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { CircleCheckIcon, InfoIcon, TagIcon } from "./_plans-icons"

const HOLD_MS = 1500

interface Reason {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly offer: {
    readonly kind: "plain" | "pause" | "note" | "export"
    readonly title: string
    readonly body: string
    readonly price?: { readonly label: string; readonly value: string; readonly suffix: string }
    readonly accept: string
    readonly done: string
  }
}

const reasons: ReadonlyArray<Reason> = [
  {
    id: "price",
    title: "It costs too much",
    description: "The plan is more than we can spend right now.",
    offer: {
      kind: "plain",
      title: "Move to Solo instead",
      body: "Keep your patients, history and booking page for $29 a month. Solo covers one practitioner.",
      price: { label: "Your price:", value: "$29", suffix: "a month" },
      accept: "Switch to Solo",
      done: "You are on Solo from Dec 1, 2026, at $29 a month."
    }
  },
  {
    id: "usage",
    title: "We do not use it enough",
    description: "Bookings are slow, or the team has not settled in.",
    offer: {
      kind: "pause",
      title: "Pause instead of cancelling",
      body: "Bookings close while paused. Everything is kept, and billing starts again on {date}.",
      price: { label: "Your price:", value: "$0", suffix: "a month" },
      accept: "Pause for {months}",
      done: "Your plan is paused until {date}. Nothing is billed until then."
    }
  },
  {
    id: "missing",
    title: "Something is missing",
    description: "We need a feature Fernhill does not have yet.",
    offer: {
      kind: "note",
      title: "Tell us what is missing",
      body: "The product team reads every note and replies within two working days.",
      accept: "Send and keep my plan",
      done: "Thanks. The product team has your note, and your plan stays as it is."
    }
  },
  {
    id: "tool",
    title: "We are moving to another tool",
    description: "Our group picked a different system.",
    offer: {
      kind: "export",
      title: "Take your data with you",
      body: "Download patients, visits and invoices as spreadsheet files, ready to import into your next system.",
      accept: "Download my data",
      done: "Your export is ready: 4 files, 2.3 MB."
    }
  }
]

/** Months of pause on offer, and the date billing starts again for each. */
const pauseDates: Readonly<Record<number, string>> = { 1: "Jan 1, 2027", 2: "Feb 1, 2027", 3: "Mar 1, 2027" }
const monthsLabel = (n: number) => `${n} ${n === 1 ? "month" : "months"}`

const steps = ["Reason", "Options", "Confirm"] as const

const Message = UiSchema.TaggedEnum({
  PickedReason: { id: Schema.String },
  Continued: {},
  WentBack: {},
  AcceptedOffer: {},
  PickedPause: { months: Schema.Number },
  EditedNote: { value: Schema.String },
  Exported: {},
  HoldStarted: {},
  HoldEnded: {},
  HoldDone: {},
  Restarted: {}
})

/** A single timer while the button is held, restarted whenever `holding` changes. */
const HoldTimer = Mount.makeStream(
  "CancelFlowHoldTimer",
  { args: { holding: Schema.Boolean, ms: Schema.Number } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setTimeout> | undefined
        const apply = (args: { readonly holding: boolean; readonly ms: number }) => {
          if (timer !== undefined) clearTimeout(timer)
          timer = args.holding ? setTimeout(() => Queue.offerUnsafe(queue, Message.HoldDone()), args.ms) : undefined
        }
        apply(first)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearTimeout(timer)))
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => apply(next))))
      })
    )
)

export const CancelFlow = Html.component({
  name: "CancelFlowBlock",
  model: Schema.Struct({
    step: Schema.Number,
    reason: Schema.String,
    accepted: Schema.Boolean,
    pauseMonths: Schema.Number,
    note: Schema.String,
    exported: Schema.Boolean,
    holding: Schema.Boolean,
    cancelled: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ step: 0, reason: "", accepted: false, pauseMonths: 2, note: "", exported: false, holding: false, cancelled: false }),
  update: {
    PickedReason: ($, { id }) => $.evolve({ reason: id, accepted: false, exported: false }),
    PickedPause: ($, { months }) => $.evolve({ pauseMonths: months }),
    EditedNote: ($, { value }) => $.evolve({ note: value }),
    Exported: ($) => $.evolve({ exported: true }),
    Continued: ($) =>
      $.model.step === 0 && $.model.reason === "" ? $.model : $.evolve({ step: Math.min(2, $.model.step + 1) }),
    WentBack: ($) => $.evolve({ step: Math.max(0, $.model.step - 1), accepted: false, exported: false, holding: false }),
    AcceptedOffer: ($) => $.evolve({ accepted: true }),
    HoldStarted: ($) => ($.model.cancelled ? $.model : $.evolve({ holding: true })),
    HoldEnded: ($) => ($.model.holding ? $.evolve({ holding: false }) : $.model),
    HoldDone: ($) => ($.model.holding ? $.evolve({ holding: false, cancelled: true }) : $.model),
    Restarted: () => ({ step: 0, reason: "", accepted: false, pauseMonths: 2, note: "", exported: false, holding: false, cancelled: false })
  },
  view: (h, model) => {
    const reason = reasons.find((r) => r.id === model.reason)

    const stepHeader = h.ol.attr("class", "grid grid-cols-3 gap-4 pb-7 pt-1").attr("aria-label", "Progress").children(
      steps.map((name, i) => {
        const done = i < model.step || (model.cancelled && i === 2)
        const active = i === model.step && !model.cancelled
        return h.li
          .key(name)
          .attr("aria-current", active ? "step" : undefined)
          .attr("class", cn("flex items-center gap-2 px-2 text-sm", active ? "text-foreground" : "text-muted-foreground"))
          .children(
            h.span
              .attr(
                "class",
                cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border text-[0.6875rem] font-medium tabular-nums",
                  done
                    ? "border-transparent bg-success text-success-foreground"
                    : active
                    ? "border-foreground text-foreground"
                    : "border-border bg-secondary text-muted-foreground"
                )
              )
              .children(done ? Icon(h, Check, { size: 12, strokeWidth: 3 }) : String(i + 1)),
            h.span.children(name),
            done ? h.span.attr("class", "sr-only").children("done") : ""
          )
      })
    )

    const reasonStep = h.div.children(
      h.h3.attr("class", "text-base font-medium text-foreground").children("Why are you cancelling?"),
      h.div.attr("class", "mt-4 grid grid-cols-2 gap-2").attr("role", "group").attr("aria-label", "Reason").children(
        reasons.map((r) => {
          const picked = r.id === model.reason
          return h.button
            .key(r.id)
            .attr("type", "button")
            .attr("aria-pressed", picked ? "true" : "false")
            .attr(
              "class",
              cn(
                "flex flex-col items-start gap-0.5 rounded-lg border px-4 py-4 text-left transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                picked
                  ? "border-ring bg-primary/10 ring-1 ring-ring"
                  : "border-border bg-card hover:bg-accent"
              )
            )
            .on("click", Message.PickedReason({ id: r.id }))
            .children(
              h.span.attr("class", "text-sm font-medium text-foreground").children(r.title),
              h.span.attr("class", "text-xs text-muted-foreground").children(r.description)
            )
        })
      ),
      h.p.attr("class", "mt-4 flex items-center gap-2 text-xs text-muted-foreground").children(
        Icon(h, InfoIcon, { size: 14 }),
        "Nothing changes until the last step."
      )
    )

    const fill = (text: string) => text.replace("{date}", pauseDates[model.pauseMonths] ?? "").replace("{months}", monthsLabel(model.pauseMonths))

    const offerStep = (r: Reason) =>
      model.accepted
        ? h.div.attr("class", "flex items-start gap-3 py-2").attr("role", "status").children(
          Icon(h, CircleCheckIcon, { size: 20, className: "mt-0.5 shrink-0 text-success" }),
          h.div.children(
            h.h3.attr("class", "text-base font-medium text-foreground").children("Your plan is updated"),
            h.p.attr("class", "mt-1 text-sm text-muted-foreground").children(fill(r.offer.done))
          )
        )
        : h.div.children(
          h.h3.attr("class", "flex items-center gap-2 text-base font-medium text-foreground").children(
            Icon(h, TagIcon, { size: 16, className: "text-ring" }),
            r.offer.title
          ),
          r.offer.kind === "note"
            ? h.div.attr("class", "mt-3 flex flex-col gap-2").children(
              h.label.attr("for", "cancel-flow-note").attr("class", "text-sm text-foreground").children(r.offer.body),
              Textarea(h)
                .attr("id", "cancel-flow-note")
                .attr("rows", "3")
                .attr("aria-label", "What is missing")
                .value(model.note)
                .on("input", ({ value }: { readonly value: string }) => Message.EditedNote({ value }))
            )
            : h.p.attr("class", "mt-3 text-sm text-foreground").children(fill(r.offer.body)),
          r.offer.kind === "pause"
            ? h.div.attr("class", "mt-4").children(
              ToggleGroup(h, {
                key: "cancel-flow-pause",
                type: "single",
                value: String(model.pauseMonths),
                onValueChange: (next) => (next === "" ? undefined : Message.PickedPause({ months: Number(next) })),
                className: "inline-flex rounded-full border-0 bg-muted p-1 [&_button>div]:rounded-full",
                attrs: { "aria-label": "Pause length" },
                view: (g) =>
                  g.root().children([1, 2, 3].map((n) => g.item(String(n), { className: "rounded-full px-4" }).children(monthsLabel(n))))
              })
            )
            : "",
          r.offer.price === undefined
            ? ""
            : h.p.attr("class", "mt-4 text-sm text-muted-foreground").children(
              `${r.offer.price.label} `,
              h.span.attr("class", "text-xl font-semibold text-foreground").children(RollingNumber(h, { key: "offer-price", text: r.offer.price.value })),
              ` ${r.offer.price.suffix}`
            ),
          r.offer.kind === "export" && model.exported
            ? h.p.attr("class", "mt-4 flex items-center gap-2 text-sm text-foreground").attr("role", "status").children(
              Icon(h, CircleCheckIcon, { size: 16, className: "shrink-0 text-success" }),
              r.offer.done
            )
            : ""
        )

    const confirmStep = model.cancelled
      ? h.div.attr("class", "flex items-start gap-3 py-2").attr("role", "status").children(
        Icon(h, CircleCheckIcon, { size: 20, className: "mt-0.5 shrink-0 text-success" }),
        h.div.children(
          h.h3.attr("class", "text-base font-medium text-foreground").children("Your plan is cancelled"),
          h.p.attr("class", "mt-1 text-sm text-muted-foreground").children(
            "Your team keeps full access until Dec 1, 2026. We keep your data for 90 days after that."
          )
        )
      )
      : h.div.children(
        h.h3.attr("class", "text-base font-medium text-foreground").children("Before you go"),
        h.ul.attr("class", "mt-4 flex list-disc flex-col gap-2 pl-10 text-sm text-foreground marker:text-foreground").children(
          h.li.children("Your team keeps full access until Dec 1, 2026."),
          h.li.children("Patients can no longer book online after that day."),
          h.li.children("We keep your data for 90 days, then delete it.")
        )
      )

    const holdButton = Button(h, { variant: "destructive", className: "relative overflow-hidden select-none touch-none" })
      .attr("aria-label", "Hold to cancel plan. Press and hold for a moment.")
      .attr("aria-pressed", model.holding ? "true" : "false")
      .on("pointerdown", Message.HoldStarted())
      .on("pointerup", Message.HoldEnded())
      .on("pointerleave", Message.HoldEnded())
      .on("pointercancel", Message.HoldEnded())
      .on("blur", Message.HoldEnded())
      .on("keydown", ({ key }: { readonly key: string }) => (key === "Enter" || key === " " ? Message.HoldStarted() : undefined), {
        preventDefault: true
      })
      .on("keyup", ({ key }: { readonly key: string }) => (key === "Enter" || key === " " ? Message.HoldEnded() : undefined))
      .onMount(HoldTimer({ holding: model.holding, ms: HOLD_MS }))
      .children(
        h.span
          .attr("aria-hidden", "true")
          .attr("class", "pointer-events-none absolute inset-y-0 left-0 bg-foreground/25")
          .style({
            width: model.holding ? "100%" : "0%",
            transition: model.holding ? `width ${HOLD_MS}ms linear` : "width 180ms ease-out"
          }),
        h.span.attr("class", "relative").children("Hold to cancel plan")
      )

    const footer = h.div.attr("class", "mt-6 flex items-center justify-between gap-2 border-t border-border pt-4").children(
      model.cancelled
        ? h.span.attr("aria-hidden", "true")
        : model.step === 0
        ? Button(h, { variant: "ghost", disabled: true }).children("Back")
        : Button(h, { variant: "ghost", className: "text-foreground" }).on("click", Message.WentBack()).children("Back"),
      model.cancelled
        ? Button(h, { variant: "secondary" }).on("click", Message.Restarted()).children("Keep my plan")
        : model.step === 0
        ? Button(h, { disabled: model.reason === "" }).on("click", Message.Continued()).children("Continue")
        : model.step === 1
        ? model.accepted
          ? Button(h, { variant: "secondary" }).on("click", Message.Restarted()).children("Done")
          : h.div.attr("class", "flex items-center gap-2").children(
            Button(h, { variant: "secondary" }).on("click", Message.Continued()).children("Continue to cancel"),
            reason?.offer.kind === "export"
              ? Button(h).on("click", Message.Exported()).children(reason.offer.accept)
              : Button(h, { disabled: reason?.offer.kind === "note" && model.note.trim() === "" })
                .on("click", Message.AcceptedOffer())
                .children(fill(reason?.offer.accept ?? "Accept"))
          )
        : holdButton
    )

    return Card(h, { className: "w-full" }).attr("aria-label", "Cancel your plan").children(
      h.div.attr("class", "border-b border-border px-5 py-4").children(
        h.h2.attr("class", "text-base font-semibold text-foreground").children("Cancel your plan"),
        h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children("Clinic plan, 6 seats, $89 a month, renews Dec 1, 2026")
      ),
      h.div.attr("class", "px-5 pb-5 pt-6").children(
        stepHeader,
        model.step === 0 ? reasonStep : model.step === 1 && reason !== undefined ? offerStep(reason) : confirmStep,
        footer
      )
    )
  }
})

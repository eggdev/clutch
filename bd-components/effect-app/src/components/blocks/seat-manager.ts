import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Avatar } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { NumberInput } from "@/components/ui/number-input"
import { Separator } from "@/components/ui/separator"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { Mail, cents, usd } from "./_billing"

// Seat manager: add or remove seats, see the prorated charge before you
// confirm, and manage pending invites.

const SEAT_PRICE = 24
const MEMBERS = 9
const DAYS_LEFT = 20
const DAYS_IN_PERIOD = 30
const MAX_SEATS = 50

const AVATAR_COLORS = ["bg-blue-400", "bg-green-400/80", "bg-orange-400", "bg-violet-400", "bg-pink-400"] as const
const PEOPLE = ["AR", "TO", "ML", "SP", "JB", "KC", "DN", "HV", "EP"]

interface Invite {
  readonly id: string
  readonly email: string
  readonly by: string
  readonly when: string
}

const INVITES: ReadonlyArray<Invite> = [
  { id: "i1", email: "k.adeyemi@harbourstreet.example", by: "Ana Ruiz", when: "2 days ago" },
  { id: "i2", email: "rosa.f@harbourstreet.example", by: "Tom Okafor", when: "5 days ago" }
]

const InviteSchema = Schema.Struct({ id: Schema.String, email: Schema.String, by: Schema.String, when: Schema.String })

/** What a change from `paid` to `target` seats charges now and from the next renewal. */
export const seatCharge = (paid: number, target: number) => ({
  dueToday: target > paid ? cents((target - paid) * SEAT_PRICE * (DAYS_LEFT / DAYS_IN_PERIOD)) : 0,
  monthly: cents(target * SEAT_PRICE)
})

const Message = UiSchema.TaggedEnum({
  ChangedSeats: { seats: Schema.Number },
  Reset: {},
  Reviewed: {},
  Cancelled: {},
  Confirmed: {},
  Resent: { id: Schema.String },
  Revoked: { id: Schema.String }
})

const SeatManager = Html.component({
  name: "SeatManager",
  model: Schema.Struct({
    paid: Schema.Number,
    target: Schema.Number,
    invites: Schema.Array(InviteSchema),
    resent: Schema.Array(Schema.String),
    reviewing: Schema.Boolean,
    notice: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ paid: 12, target: 12, invites: INVITES, resent: [], reviewing: false, notice: null }),
  update: {
    ChangedSeats: ($, { seats }) => {
      const floor = MEMBERS + $.model.invites.length
      return $.evolve({
        target: Math.max(floor, Math.min(MAX_SEATS, Math.round(seats))),
        reviewing: false,
        notice: null
      })
    },
    Reset: ($) => $.evolve({ target: $.model.paid, reviewing: false }),
    Reviewed: ($) => ($.model.target === $.model.paid ? $.model : $.evolve({ reviewing: true })),
    Cancelled: ($) => $.evolve({ reviewing: false }),
    Confirmed: ($) => {
      const { paid, target } = $.model
      const diff = target - paid
      const charge = seatCharge(paid, target)
      const notice =
        diff > 0
          ? `Added ${diff} ${diff === 1 ? "seat" : "seats"}. ${usd(charge.dueToday)} charged today.`
          : `Removed ${-diff} ${diff === -1 ? "seat" : "seats"}. The change starts on Dec 1.`
      return $.evolve({ paid: target, reviewing: false, notice })
    },
    Resent: ($, { id }) => $.evolve({ resent: [...$.model.resent.filter((r) => r !== id), id] }),
    Revoked: ($, { id }) =>
      $.evolve({
        invites: $.model.invites.filter((i) => i.id !== id),
        resent: $.model.resent.filter((r) => r !== id),
        notice: "Invite revoked."
      })
  },
  view: (h, model) => {
    const invited = model.invites.length
    const used = MEMBERS + invited
    const open = Math.max(0, model.paid - used)
    const charge = seatCharge(model.paid, model.target)
    const changed = model.target !== model.paid
    const diff = model.target - model.paid

    const chips = Array.from({ length: model.paid }, (_, i) =>
      h.span
        .key(`chip-${i}`)
        .class(
          cn(
            "h-6 w-[18px] rounded-md",
            i < MEMBERS ? "bg-blue-400" : i < used ? "bg-orange-400" : "border border-border bg-transparent"
          )
        )
    )

    const legend = (dot: string, label: string) =>
      h.span.class("flex items-center gap-1.5").children(h.span.class(cn("size-2 rounded-full", dot)), label)

    const dueRow = h.div.class("flex items-start justify-between text-sm").children(
      h.div.children(
        h.p.class("text-muted-foreground").children("Due today"),
        h.p
          .class("text-xs text-muted-foreground")
          .children(`Prorated for ${DAYS_LEFT} of ${DAYS_IN_PERIOD} days`)
      ),
      h.p.class("font-medium tabular-nums").attr("aria-live", "polite").children(RollingNumber(h, { key: "due-today", text: usd(charge.dueToday) }))
    )

    const fromRow = h.div.class("flex items-center justify-between text-sm").children(
      h.span.class("text-muted-foreground").children("From Dec 1"),
      h.span.class("tabular-nums").children(
        h.span.class("font-medium").children(RollingNumber(h, { key: "monthly", text: usd(charge.monthly) })),
        h.span.class("text-muted-foreground").children(" a month")
      )
    )

    const review = model.reviewing
      ? h.div
          .class("flex flex-col gap-3 rounded-lg border border-border bg-secondary/40 p-3")
          .attr("role", "group")
          .attr("aria-label", "Review seat change")
          .children(
            h.p.class("text-sm").children(
              diff > 0
                ? `Add ${diff} ${diff === 1 ? "seat" : "seats"} for ${usd(charge.dueToday)} today, then ${usd(charge.monthly)} a month from Dec 1.`
                : `Remove ${-diff} ${diff === -1 ? "seat" : "seats"}. You keep them until Dec 1, then pay ${usd(charge.monthly)} a month.`
            ),
            h.div.class("flex justify-end gap-2").children(
              Button(h, { variant: "ghost", size: "sm" }).on("click", Message.Cancelled()).children("Back"),
              Button(h, { size: "sm" }).on("click", Message.Confirmed()).children("Confirm change")
            )
          )
      : ""

    const inviteRow = (inv: Invite) => {
      const sent = model.resent.includes(inv.id)
      return h.li.key(inv.id).class("flex items-center gap-3").children(
        h.span
          .class("flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-400 text-white")
          .children(Icon(h, Mail, { className: "size-3.5" })),
        h.div.class("min-w-0 flex-1").children(
          h.p.class("truncate text-sm font-medium leading-5").children(inv.email),
          h.p.class("text-xs text-muted-foreground").children(`Invited by ${inv.by}, ${inv.when}`)
        ),
        Button(h, { variant: "ghost", className: "font-medium text-foreground" })
          .attr("aria-label", `Resend invite to ${inv.email}`)
          .attr("disabled", sent ? "" : undefined)
          .on("click", Message.Resent({ id: inv.id }))
          .children(sent ? "Sent" : "Resend"),
        Button(h, { variant: "ghost", className: "font-medium text-foreground" })
          .attr("aria-label", `Revoke invite for ${inv.email}`)
          .on("click", Message.Revoked({ id: inv.id }))
          .children("Revoke")
      )
    }

    return h.section
      .class("mx-auto flex w-full max-w-xl flex-col gap-5 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm")
      .attr("aria-labelledby", "seat-manager-title")
      .children(
        h.header.children(
          h.h2.attr("id", "seat-manager-title").class("text-lg font-medium tracking-tight").children("Seats"),
          h.p
            .class("mt-2 text-sm text-muted-foreground")
            .children(`Harbour Street Clinic, Practice plan, $${SEAT_PRICE} a seat a month, renews Dec 1`)
        ),
        h.div.class("flex flex-col gap-3").children(
          h.div.class("flex items-center justify-between").children(
            h.div.class("flex items-center").children(
              h.div.class("flex").attr("role", "list").attr("aria-label", "Team members").children(
                PEOPLE.slice(0, 5).map((p, i) =>
                  h.div.key(`person-${p}`).class(cn("relative", i > 0 && "-ml-1.5")).attr("role", "listitem").children(
                    Avatar(h, {
                      key: `seat-person-${p}`,
                      view: (a) =>
                        a.root({ className: "size-8 ring-2 ring-background" }).children(
                          a.fallback({ className: cn("text-[11px] font-semibold text-white", AVATAR_COLORS[i % AVATAR_COLORS.length]) })
                            ?.children(p)
                        )
                    })
                  )
                )
              ),
              h.span.class("ml-2 text-xs font-semibold text-foreground").children(`+${PEOPLE.length - 5}`)
            ),
            h.p.class("text-sm text-muted-foreground").attr("aria-live", "polite").children(
              h.span.class("font-medium text-foreground").children(`${used} of ${model.paid}`),
              " seats used"
            )
          ),
          h.div.class("flex flex-wrap gap-1").attr("role", "img").attr(
            "aria-label",
            `${MEMBERS} members, ${invited} invited, ${open} open`
          ).children(chips),
          h.div.class("flex items-center gap-4 text-xs text-muted-foreground").children(
            legend("bg-blue-400", `${MEMBERS} members`),
            legend("bg-orange-400", `${invited} invited`),
            legend("border border-border", `${open} open`)
          )
        ),
        Separator(h),
        h.div.class("flex flex-col gap-4").children(
          h.div.class("flex items-center justify-between").children(
            h.div.children(
              h.label.attr("for", "seat-manager-seats").class("block text-sm font-medium").children("Seats on the plan"),
              h.p.class("text-xs text-muted-foreground").children(`${model.paid} seats paid for now`)
            ),
            NumberInput(h, {
              value: model.target,
              min: used,
              max: MAX_SEATS,
              variant: "pill",
              className: "h-10 w-32 text-base",
              decrementLabel: "Fewer seats",
              incrementLabel: "More seats",
              attrs: { id: "seat-manager-seats" },
              onChange: (seats) => Message.ChangedSeats({ seats })
            })
          ),
          dueRow,
          fromRow,
          review,
          model.notice === null
            ? ""
            : h.p.class("text-xs text-success").attr("role", "status").children(model.notice),
          h.div.class("flex items-center justify-end gap-2").children(
            Button(h, { variant: "ghost", disabled: !changed }).on("click", Message.Reset()).children("Reset"),
            Button(h, { disabled: !changed || model.reviewing }).on("click", Message.Reviewed()).children("Review change")
          )
        ),
        Separator(h),
        h.div.class("flex flex-col gap-3").children(
          h.h3.class("text-sm font-medium").children(
            "Pending invites ",
            h.span.class("font-normal text-muted-foreground").children(String(invited))
          ),
          invited === 0
            ? h.p.class("text-sm text-muted-foreground").children("No pending invites.")
            : h.ul.class("flex flex-col gap-4").children(model.invites.map(inviteRow))
        )
      )
  }
})

export { SeatManager }

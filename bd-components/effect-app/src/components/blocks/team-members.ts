// Team members: invite colleagues by email, change their roles and remove
// them, while the seat count keeps up.
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Timer } from "@/components/ui/_motion-small-b"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Icon, Search } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { PersonAvatar, Trash2Icon, UserPlusIcon, XIcon, emailOk, hueAt, initialsOf } from "./_account"
import { RoleMenu, TEAM, emailFor } from "./_team"

const SEATS = 10
const DIM_HUES = ["bg-blue-400/60", "bg-green-400/60", "bg-orange-400/60", "bg-violet-400/60", "bg-pink-400/60"] as const

const PersonSchema = Schema.Struct({ id: Schema.String, role: Schema.String })
const InviteSchema = Schema.Struct({ id: Schema.String, email: Schema.String, role: Schema.String, when: Schema.String })

const Message = UiSchema.TaggedEnum({
  TypedInvite: { value: Schema.String },
  InviteKey: { key: Schema.String },
  BlurredInvite: {},
  RemovedChip: { index: Schema.Number },
  SetInviteRole: { role: Schema.String },
  SentInvites: {},
  SetRole: { id: Schema.String, role: Schema.String },
  Searched: { value: Schema.String },
  Removed: { id: Schema.String },
  UndoRemove: {},
  Committed: { id: Schema.String },
  Resent: { id: Schema.String },
  Revoked: { id: Schema.String }
})

const split = (value: string): ReadonlyArray<string> =>
  value
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s !== "")

export const TeamMembers = Html.component({
  name: "TeamMembersBlock",
  model: Schema.Struct({
    members: Schema.Array(PersonSchema),
    invites: Schema.Array(InviteSchema),
    chips: Schema.Array(Schema.String),
    text: Schema.String,
    inviteRole: Schema.String,
    search: Schema.String,
    removing: Schema.String,
    notice: Schema.NullOr(Schema.String),
    nextId: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    members: TEAM.map((m) => ({ id: m.id, role: m.role })),
    invites: [{ id: "kwame", email: "kwame.asante@harbourstreet.clinic", role: "Practitioner", when: "2 days ago" }],
    chips: [],
    text: "",
    inviteRole: "Practitioner",
    search: "",
    removing: "",
    notice: null,
    nextId: 1
  }),
  update: {
    TypedInvite: ($, { value }) => {
      if (!/[,;\s]/.test(value)) return $.evolve({ text: value, notice: null })
      const parts = split(value)
      const endsOpen = !/[,;\s]$/.test(value)
      const rest = endsOpen ? (parts[parts.length - 1] ?? "") : ""
      const done = endsOpen ? parts.slice(0, -1) : parts
      return $.evolve({ chips: [...$.model.chips, ...done], text: rest, notice: null })
    },
    InviteKey: ($, { key }) => {
      if (key === "Enter" && $.model.text.trim() !== "") return $.evolve({ chips: [...$.model.chips, $.model.text.trim()], text: "" })
      if (key === "Backspace" && $.model.text === "" && $.model.chips.length > 0) {
        return $.evolve({ chips: $.model.chips.slice(0, -1) })
      }
      return $.model
    },
    BlurredInvite: ($) =>
      $.model.text.trim() === "" ? $.model : $.evolve({ chips: [...$.model.chips, $.model.text.trim()], text: "" }),
    RemovedChip: ($, { index }) => $.evolve({ chips: $.model.chips.filter((_, i) => i !== index) }),
    SetInviteRole: ($, { role }) => $.evolve({ inviteRole: role }),
    SentInvites: ($) => {
      const taken = new Set([
        ...$.model.members.map((m) => emailFor(TEAM.find((t) => t.id === m.id)?.name ?? "")),
        ...$.model.invites.map((i) => i.email.toLowerCase())
      ])
      const seen = new Set<string>()
      const good: Array<string> = []
      for (const chip of $.model.chips) {
        const email = chip.toLowerCase()
        if (!emailOk(chip) || taken.has(email) || seen.has(email)) return $.model
        seen.add(email)
        good.push(chip)
      }
      const free = SEATS - $.model.members.length - $.model.invites.length
      if (good.length === 0 || good.length > free) return $.model
      const added = good.map((email, i) => ({ id: `new-${$.model.nextId + i}`, email, role: $.model.inviteRole, when: "just now" }))
      return $.evolve({
        invites: [...added, ...$.model.invites],
        chips: [],
        text: "",
        nextId: $.model.nextId + good.length,
        notice: `${good.length} ${good.length === 1 ? "invite" : "invites"} sent as ${$.model.inviteRole}.`
      })
    },
    SetRole: ($, { id, role }) => {
      const who = TEAM.find((t) => t.id === id)?.name ?? "Member"
      return $.evolve({ members: $.model.members.map((m) => (m.id === id ? { ...m, role } : m)), notice: `${who} is now ${role}.` })
    },
    Searched: ($, { value }) => $.evolve({ search: value }),
    Removed: ($, { id }) => {
      const prior = $.model.removing
      const members = prior === "" ? $.model.members : $.model.members.filter((m) => m.id !== prior)
      return $.evolve({ members, removing: id, notice: null })
    },
    UndoRemove: ($) => $.evolve({ removing: "" }),
    Committed: ($, { id }) =>
      $.model.removing === id ? $.evolve({ members: $.model.members.filter((m) => m.id !== id), removing: "" }) : $.model,
    Resent: ($, { id }) => $.evolve({ invites: $.model.invites.map((i) => (i.id === id ? { ...i, when: "just now" } : i)), notice: "Invite sent again." }),
    Revoked: ($, { id }) => $.evolve({ invites: $.model.invites.filter((i) => i.id !== id), notice: "Invite revoked." })
  },
  view: (h, model) => {
    const memberCount = model.members.length
    const used = memberCount + model.invites.length
    const free = SEATS - used

    const taken = new Set([
      ...model.members.map((m) => emailFor(TEAM.find((t) => t.id === m.id)?.name ?? "")),
      ...model.invites.map((i) => i.email.toLowerCase())
    ])
    const seen = new Set<string>()
    const chipInfo = model.chips.map((text) => {
      const email = text.toLowerCase()
      const reason = !emailOk(text) ? "not a valid address" : taken.has(email) ? "already on the team" : seen.has(email) ? "added twice" : null
      if (reason === null) seen.add(email)
      return { text, reason }
    })
    const validCount = chipInfo.filter((c) => c.reason === null).length
    const hasBad = chipInfo.some((c) => c.reason !== null)
    const over = validCount > free
    const canSend = chipInfo.length > 0 && !hasBad && !over

    const bar = (parts: ReadonlyArray<{ readonly n: number; readonly cls: string; readonly key: string }>) =>
      h.div
        .class("flex h-1.5 w-56 overflow-hidden rounded-full bg-muted")
        .attr("role", "img")
        .attr("aria-label", `${memberCount} members and ${model.invites.length} pending invites use ${used} of ${SEATS} seats`)
        .children(parts.map((p) => h.span.key(p.key).class(cn("h-full transition-[width] duration-300", p.cls)).style({ width: `${(p.n / SEATS) * 100}%` })))

    const legend = (dot: string, label: string) =>
      h.span.class("flex items-center gap-1.5").children(h.span.class(cn("size-2 rounded-full", dot)), label)

    const header = h.header.class("flex items-start justify-between gap-6 border-b border-border px-5 py-4").children(
      h.div.children(
        h.h2.attr("id", "team-members-title").class("text-base font-semibold").children("Members"),
        h.p.class("text-sm text-muted-foreground").children("Manage who works in the Harbour Street workspace.")
      ),
      h.div.class("flex flex-col gap-1.5").children(
        h.div.class("flex items-baseline justify-between text-sm").children(
          h.span.class("text-muted-foreground").children("Seats"),
          h.span.class("text-muted-foreground").attr("aria-live", "polite").children(
            h.span.class("font-semibold text-foreground").children(RollingNumber(h, { key: "used", text: String(used) })),
            ` of ${SEATS} used`
          )
        ),
        bar([
          { key: "m", n: memberCount, cls: "bg-blue-400" },
          { key: "p", n: model.invites.length, cls: "bg-violet-300" }
        ]),
        h.div.class("flex items-center gap-4 text-xs text-muted-foreground").children(
          legend("bg-blue-400", `${memberCount} members`),
          legend("bg-violet-300", `${model.invites.length} pending`)
        )
      )
    )

    const chip = (c: { text: string; reason: string | null }, i: number) =>
      h.li
        .key(`chip-${i}-${c.text}`)
        .class(
          cn(
            "flex max-w-[16rem] items-center gap-2 rounded-full border py-1 pl-1.5 pr-2 text-sm",
            c.reason === null ? "border-border" : "border-red-500/60 text-red-300"
          )
        )
        .children(
          PersonAvatar(h, { initials: (c.text[0] ?? "?").toUpperCase(), hue: hueAt(i + 0), className: "size-5 text-[9px]" }),
          h.span.class("truncate").attr("title", c.reason ?? c.text).children(c.text),
          c.reason === null ? "" : h.span.class("sr-only").children(`, ${c.reason}`),
          h.button
            .attr("type", "button")
            .attr("aria-label", `Remove ${c.text}`)
            .class("flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring")
            .on("click", Message.RemovedChip({ index: i }))
            .children(Icon(h, XIcon, { className: "size-3" }))
        )

    const inviteBox = h.section.attr("aria-labelledby", "team-invite-title").class("flex flex-col gap-3 border-b border-border px-5 py-4").children(
      h.h3.attr("id", "team-invite-title").class("text-sm font-medium").children("Invite people"),
      h.div.class("flex items-center gap-3").children(
        h.div.class("flex-1").children(
          Input(h, { className: "h-10 text-base" })
            .attr("type", "email")
            .attr("aria-label", "Email addresses")
            .attr("placeholder", "name@harbourstreet.clinic")
            .attr("autocomplete", "off")
            .attr("aria-invalid", hasBad || over ? "true" : undefined)
            .attr("aria-describedby", "team-invite-hint")
            .value(model.text)
            .on("input", ({ value }) => Message.TypedInvite({ value }))
            .on("keydown", ({ key }: { readonly key: string }) => Message.InviteKey({ key }), { preventDefault: false })
            .on("blur", Message.BlurredInvite())
        ),
        RoleMenu(h, {
          key: "invite-role",
          value: model.inviteRole,
          onChange: (role) => Message.SetInviteRole({ role }),
          label: `Role for new invites: ${model.inviteRole}. Change role`,
          className: "h-10 px-3"
        }),
        Button(h, { className: "h-10 gap-2 font-semibold", disabled: !canSend })
          .on("click", Message.SentInvites())
          .children(Icon(h, UserPlusIcon, { className: "size-4" }), "Send invites")
      ),
      chipInfo.length === 0
        ? ""
        : h.ul.attr("aria-label", "Addresses to invite").class("flex flex-wrap gap-2").children(chipInfo.map(chip)),
      over
        ? h.p.attr("role", "alert").class("text-sm text-red-400").children(`Only ${free} ${free === 1 ? "seat is" : "seats are"} free. Remove ${validCount - free} or add seats to the plan.`)
        : model.notice !== null && model.chips.length === 0
          ? h.p.attr("role", "status").attr("id", "team-invite-hint").class("text-sm text-success").children(model.notice)
          : h.p.attr("id", "team-invite-hint").class("text-sm text-muted-foreground").children("Separate addresses with a comma or press Enter. Invites expire after 7 days.")
    )

    const q = model.search.trim().toLowerCase()
    const shown = model.members.filter((m) => {
      const t = TEAM.find((x) => x.id === m.id)!
      return q === "" || t.name.toLowerCase().includes(q) || emailFor(t.name).includes(q)
    })

    const memberRow = (m: { id: string; role: string }) => {
      const t = TEAM.find((x) => x.id === m.id)!
      const index = TEAM.indexOf(t)
      const owner = m.role === "Owner"
      const removing = model.removing === m.id
      return h.li
        .key(m.id)
        .class("flex items-center gap-3 px-5 py-2")
        .children(
          PersonAvatar(h, { initials: initialsOf(t.name), hue: hueAt(index), className: "size-9 text-sm" }),
          h.div.class("min-w-0 flex-1").children(
            h.p.class("text-sm font-medium").children(t.name, owner ? h.span.class("font-normal text-muted-foreground").children(" (you)") : ""),
            h.p.class("truncate text-xs text-muted-foreground").children(emailFor(t.name))
          ),
          removing
            ? h.div
                .class("flex items-center gap-3")
                .onMount(Timer({ token: m.id, ms: 5000 }).pipe(Mount.map(({ token }) => Message.Committed({ id: token }))))
                .children(
                  h.span.class("text-sm text-muted-foreground").attr("role", "status").children("Removing in a moment"),
                  Button(h, { variant: "outline", size: "sm", className: "font-semibold" }).on("click", Message.UndoRemove()).children("Undo")
                )
            : h.div.class("flex items-center gap-1").children(
                h.span.class("w-40 text-right text-xs text-muted-foreground").children(t.seen),
                owner
                  ? h.span.class("w-32 px-2 text-right text-sm text-muted-foreground").children("Owner")
                  : h.div.class("flex w-32 justify-end").children(
                      RoleMenu(h, {
                        key: `role-${m.id}`,
                        value: m.role,
                        onChange: (role) => Message.SetRole({ id: m.id, role }),
                        label: `${t.name}: ${m.role}. Change role`
                      })
                    ),
                h.button
                  .attr("type", "button")
                  .attr("aria-label", `Remove ${t.name}`)
                  .attr("disabled", owner ? "" : undefined)
                  .class("flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-muted-foreground")
                  .on("click", Message.Removed({ id: m.id }))
                  .children(Icon(h, Trash2Icon, { className: "size-4" }))
              )
        )
    }

    const team = h.section.attr("aria-labelledby", "team-list-title").class("flex flex-col gap-3 py-4").children(
      h.div.class("flex items-center justify-between gap-4 px-5").children(
        h.h3.attr("id", "team-list-title").class("text-sm font-medium").children("Team ", h.span.class("font-normal text-muted-foreground").children(String(memberCount))),
        h.div.class("flex items-center gap-2").children(
          Icon(h, Search, { className: "size-4 text-muted-foreground" }),
          Input(h, { className: "h-10 w-64 text-base" })
            .attr("type", "search")
            .attr("aria-label", "Search members")
            .attr("placeholder", "Search by name or email")
            .value(model.search)
            .on("input", ({ value }) => Message.Searched({ value }))
        )
      ),
      shown.length === 0
        ? h.p.class("px-5 py-6 text-sm text-muted-foreground").attr("role", "status").children(`Nobody matches “${model.search.trim()}”.`)
        : h.ul.attr("aria-label", "Members").class("flex flex-col").children(shown.map(memberRow))
    )

    const pendingRow = (inv: { id: string; email: string; role: string; when: string }, i: number) =>
      h.li.key(inv.id).class("flex items-center gap-3 px-5 py-2").children(
        h.span
          .attr("aria-hidden", "true")
          .class(cn("inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white/80", DIM_HUES[(i + 3) % DIM_HUES.length]))
          .children((inv.email[0] ?? "?").toUpperCase() + (inv.id === "kwame" ? "A" : "")),
        h.div.class("min-w-0 flex-1").children(
          h.p.class("truncate text-sm font-medium").children(inv.email),
          h.p.class("text-xs text-muted-foreground").children(`${inv.role}, sent ${inv.when}`)
        ),
        Button(h, { variant: "ghost", className: "font-semibold text-foreground" })
          .attr("aria-label", `Resend the invite to ${inv.email}`)
          .on("click", Message.Resent({ id: inv.id }))
          .children("Resend"),
        h.button
          .attr("type", "button")
          .attr("aria-label", `Revoke the invite to ${inv.email}`)
          .class("flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring")
          .on("click", Message.Revoked({ id: inv.id }))
          .children(Icon(h, XIcon, { className: "size-4" }))
      )

    const pending =
      model.invites.length === 0
        ? ""
        : h.section.attr("aria-labelledby", "team-pending-title").class("flex flex-col gap-2 border-t border-border py-4").children(
            h.h3.attr("id", "team-pending-title").class("px-5 text-sm font-medium").children("Pending invites ", h.span.class("font-normal text-muted-foreground").children(String(model.invites.length))),
            h.ul.class("flex flex-col").children(model.invites.map(pendingRow))
          )

    return h.section
      .class("w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "team-members-title")
      .children(header, inviteBox, team, pending)
  }
})

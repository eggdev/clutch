// Invite people: pick colleagues from a suggestion list or paste addresses,
// check them against the plan's seats, choose a role and send.
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Timer } from "@/components/ui/_motion-small-b"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { Icon } from "@/lib/icons"
import { RollingNumber } from "./_roll"
import { PersonAvatar, TriangleAlertIcon, UserPlusIcon, XIcon, emailOk, hueAt, initialsOf } from "./_account"
import { RoleMenu, TEAM } from "./_team"

const SEATS = 12
const BASE_MEMBERS = 8
const JOIN_MS = 4500
const DIM_HUES = ["bg-blue-400/60", "bg-green-400/60", "bg-orange-400/60", "bg-violet-400/60", "bg-pink-400/60"] as const

interface Colleague {
  readonly id: string
  readonly name: string
  readonly detail: string
  readonly email: string
  /** Set when the person already has a seat. */
  readonly member: boolean
}

const colleague = (id: string, name: string, detail: string, site: string, member = false): Colleague => ({
  id,
  name,
  detail,
  email: `${name.toLowerCase().replace(/\s+/g, ".")}@${site}.clinic`,
  member
})

const COLLEAGUES: ReadonlyArray<Colleague> = [
  colleague("dr", "Dana Reyes", "Mill Lane, physiotherapist", "milllane"),
  colleague("ob", "Ole Berg", "Northgate, osteopath", "northgate"),
  colleague("tl", "Tomas Lindqvist", "Already on the team", "harbourstreet", true),
  colleague("lw", "Li Wei", "Orchard Road, podiatrist", "orchardroad"),
  colleague("gm", "Grace Mbeki", "The Quay, front desk", "thequay"),
  colleague("jw", "Jonah Whitfield", "Already on the team", "harbourstreet", true),
  colleague("am", "Arjun Mehta", "Mill Lane, sports therapist", "milllane"),
  colleague("if", "Isla Fraser", "Northgate, practice manager", "northgate")
]

const SAMPLE = [
  "ruth.okeke@thequay.clinic",
  "ben.hart@northgate.clinic",
  "maya@@milllane.clinic",
  "sven.olsen@orchardroad.clinic"
]

const ChipSchema = Schema.Struct({ text: Schema.String, cid: Schema.String })
const InviteSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  role: Schema.String,
  when: Schema.String,
  cid: Schema.String,
  fresh: Schema.Boolean
})

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Key: { key: Schema.String },
  Opened: {},
  Closed: {},
  Hovered: { id: Schema.String },
  Picked: { id: Schema.String },
  RemovedChip: { index: Schema.Number },
  SetRole: { role: Schema.String },
  PastedSample: {},
  Reset: {},
  Sent: {},
  Resent: { id: Schema.String },
  Revoked: { id: Schema.String },
  Joined: { id: Schema.String }
})

interface Row {
  readonly c: Colleague
  readonly reason: string | null
}

/** Suggestions that match the text, each flagged when it cannot be picked. */
const suggestionsFor = (
  text: string,
  chips: ReadonlyArray<{ readonly cid: string }>,
  invites: ReadonlyArray<{ readonly cid: string }>,
  joined: ReadonlyArray<string>
): ReadonlyArray<Row> => {
  const q = text.trim().toLowerCase()
  const picked = new Set(chips.map((c) => c.cid))
  return COLLEAGUES.filter((c) => !picked.has(c.id))
    .filter((c) => q === "" || c.name.toLowerCase().includes(q) || c.detail.toLowerCase().includes(q) || c.email.includes(q))
    .map((c) => ({
      c,
      reason: c.member || joined.includes(c.id) ? "Already on the team" : invites.some((i) => i.cid === c.id) ? "Invite pending" : null
    }))
}

/** Break typed or pasted text into addresses. Spaces only split a run that is all addresses. */
const splitAddresses = (value: string): ReadonlyArray<string> =>
  value
    .split(/[,;\n]+/)
    .flatMap((part) => {
      const piece = part.trim()
      const words = piece.split(/\s+/)
      return words.length > 1 && words.every((w) => w.includes("@")) ? words : [piece]
    })
    .filter((s) => s !== "")

const firstName = (email: string): string => {
  const local = email.split("@")[0] ?? email
  const first = local.split(/[._-]/)[0] ?? local
  return first.charAt(0).toUpperCase() + first.slice(1)
}

const pendingInitials = (email: string): string => {
  const parts = (email.split("@")[0] ?? "?").split(/[._-]/).filter((p) => p !== "")
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("")
}

export const InvitePeople = Html.component({
  name: "InvitePeopleBlock",
  model: Schema.Struct({
    members: Schema.Number,
    joined: Schema.Array(Schema.String),
    invites: Schema.Array(InviteSchema),
    chips: Schema.Array(ChipSchema),
    text: Schema.String,
    open: Schema.Boolean,
    active: Schema.String,
    role: Schema.String,
    notice: Schema.String,
    nextId: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    members: BASE_MEMBERS,
    joined: [],
    invites: [{ id: "elif", email: "elif.demir@harbourstreet.clinic", role: "Admin", when: "3 days ago", cid: "", fresh: false }],
    chips: [],
    text: "",
    open: false,
    active: "",
    role: "Practitioner",
    notice: "",
    nextId: 1
  }),
  update: {
    Typed: ($, { value }) => {
      if (!/[,;\n]/.test(value) && !(/\s/.test(value) && splitAddresses(value).length > 1)) {
        return $.evolve({ text: value, open: true, active: "", notice: "" })
      }
      const endsOpen = !/[,;\n]\s*$/.test(value) && !(/\s$/.test(value) && splitAddresses(value).length > 1)
      const parts = splitAddresses(value)
      const rest = endsOpen ? (parts[parts.length - 1] ?? "") : ""
      const done = endsOpen ? parts.slice(0, -1) : parts
      return $.evolve({
        chips: [...$.model.chips, ...done.map((text) => ({ text, cid: "" }))],
        text: rest,
        active: "",
        notice: ""
      })
    },
    Key: ($, { key }) => {
      const m = $.model
      const rows = suggestionsFor(m.text, m.chips, m.invites, m.joined).filter((r) => r.reason === null)
      const at = rows.findIndex((r) => r.c.id === m.active)
      if (key === "ArrowDown" || key === "ArrowUp") {
        if (rows.length === 0) return $.evolve({ open: true })
        const next = key === "ArrowDown" ? (at + 1) % rows.length : (at <= 0 ? rows.length - 1 : at - 1)
        return $.evolve({ open: true, active: rows[next]!.c.id })
      }
      if (key === "Escape") return $.evolve({ open: false, active: "" })
      if (key === "Enter") {
        const row = rows.find((r) => r.c.id === m.active)
        if (m.open && row !== undefined) {
          return $.evolve({ chips: [...m.chips, { text: row.c.email, cid: row.c.id }], text: "", active: "", notice: "" })
        }
        if (m.text.trim() !== "") return $.evolve({ chips: [...m.chips, { text: m.text.trim(), cid: "" }], text: "", active: "" })
        return m
      }
      if (key === "Backspace" && m.text === "" && m.chips.length > 0) return $.evolve({ chips: m.chips.slice(0, -1) })
      return m
    },
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) =>
      $.evolve({
        open: false,
        active: "",
        chips: $.model.text.trim() === "" ? $.model.chips : [...$.model.chips, { text: $.model.text.trim(), cid: "" }],
        text: ""
      }),
    Hovered: ($, { id }) => $.evolve({ active: id }),
    Picked: ($, { id }) => {
      const c = COLLEAGUES.find((x) => x.id === id)
      if (c === undefined) return $.model
      return $.evolve({ chips: [...$.model.chips, { text: c.email, cid: c.id }], text: "", active: "", notice: "" })
    },
    RemovedChip: ($, { index }) => $.evolve({ chips: $.model.chips.filter((_, i) => i !== index), notice: "" }),
    SetRole: ($, { role }) => $.evolve({ role }),
    PastedSample: ($) => $.evolve({ chips: [...$.model.chips, ...SAMPLE.map((text) => ({ text, cid: "" }))], text: "", notice: "" }),
    Reset: ($) => $.evolve({ chips: [], text: "", active: "", notice: "" }),
    Sent: ($) => {
      const m = $.model
      const taken = new Set([...m.invites.map((i) => i.email.toLowerCase())])
      const seen = new Set<string>()
      let bad = 0
      for (const chip of m.chips) {
        const email = chip.text.toLowerCase()
        if (!emailOk(chip.text) || taken.has(email) || seen.has(email)) bad += 1
        seen.add(email)
      }
      if (m.chips.length === 0) return m
      if (bad > 0) return $.evolve({ notice: `${bad} ${bad === 1 ? "address is" : "addresses are"} not valid.` })
      const over = m.members + m.invites.length + m.chips.length - SEATS
      if (over > 0) return $.evolve({ notice: `${over} over the plan. Remove ${over === 1 ? "one person" : `${over} people`} or add seats.` })
      const added = m.chips.map((chip, i) => ({
        id: `new-${m.nextId + i}`,
        email: chip.text,
        role: m.role,
        when: "just now",
        cid: chip.cid,
        fresh: true
      }))
      return $.evolve({
        invites: [...added, ...m.invites],
        chips: [],
        text: "",
        nextId: m.nextId + added.length,
        notice: `${added.length} ${added.length === 1 ? "invite" : "invites"} sent.`
      })
    },
    Resent: ($, { id }) => {
      const inv = $.model.invites.find((i) => i.id === id)
      if (inv === undefined) return $.model
      return $.evolve({
        invites: $.model.invites.map((i) => (i.id === id ? { ...i, when: "just now" } : i)),
        notice: `Invite sent again to ${inv.email}.`
      })
    },
    Revoked: ($, { id }) => {
      const inv = $.model.invites.find((i) => i.id === id)
      if (inv === undefined) return $.model
      return $.evolve({ invites: $.model.invites.filter((i) => i.id !== id), notice: `Invite to ${inv.email} removed.` })
    },
    Joined: ($, { id }) => {
      const inv = $.model.invites.find((i) => i.id === id)
      if (inv === undefined) return $.model
      const who = COLLEAGUES.find((c) => c.id === inv.cid)?.name ?? firstName(inv.email)
      return $.evolve({
        invites: $.model.invites.filter((i) => i.id !== id),
        members: $.model.members + 1,
        joined: inv.cid === "" ? $.model.joined : [...$.model.joined, inv.cid],
        notice: `${who} joined Harbour Street.`
      })
    }
  },
  view: (h, model) => {
    const pendingCount = model.invites.length

    const taken = new Set(model.invites.map((i) => i.email.toLowerCase()))
    const seen = new Set<string>()
    const chipInfo = model.chips.map((chip) => {
      const email = chip.text.toLowerCase()
      const reason = !emailOk(chip.text)
        ? "not a valid address"
        : taken.has(email)
          ? "already invited"
          : seen.has(email)
            ? "added twice"
            : null
      seen.add(email)
      return { ...chip, reason }
    })
    const newCount = model.chips.length
    const total = model.members + pendingCount + newCount
    const over = Math.max(0, total - SEATS)
    const bad = chipInfo.filter((c) => c.reason !== null).length
    const denominator = Math.max(total, SEATS)

    const rows = suggestionsFor(model.text, model.chips, model.invites, model.joined)
    const listOpen = model.open && rows.length > 0

    const segment = (key: string, n: number, cls: string) =>
      h.span.key(key).class(cn("h-full transition-[width] duration-300", cls)).style({ width: `${(n / denominator) * 100}%` })

    const legend = (dot: string, label: string, n: number) =>
      h.div.class("flex items-center gap-1.5").children(
        h.span.attr("aria-hidden", "true").class(cn("size-2 rounded-full", dot)),
        h.dt.class("text-muted-foreground").children(label),
        h.dd.class("font-medium")
          .children(String(n))
      )

    const avatarStack = h.div
      .class("flex items-center")
      .attr("role", "img")
      .attr("aria-label", `${model.members} people on the team`)
      .children(
        ...TEAM.slice(0, 5).map((t, i) =>
          h.span.key(t.id).class(cn("flex rounded-full ring-2 ring-card", i > 0 && "-ml-2")).children(
            PersonAvatar(h, { initials: initialsOf(t.name), hue: hueAt(i), className: "size-7 text-[10px]" })
          )
        ),
        h.span.attr("aria-hidden", "true").class("ml-1 text-xs text-muted-foreground").children(`+${Math.max(0, model.members - 5)}`)
      )

    const header = h.header.class("flex items-start justify-between gap-6 border-b border-border px-5 py-4").children(
      h.div.children(
        h.h2.attr("id", "invite-people-title").class("text-base font-semibold").children("Invite to Harbour Street"),
        h.p.class("text-sm text-muted-foreground").children("New people get an email and join with the role you pick.")
      ),
      avatarStack
    )

    const chip = (c: { text: string; cid: string; reason: string | null }, i: number) => {
      const who = COLLEAGUES.find((x) => x.id === c.cid)
      return h.li
        .key(`chip-${i}-${c.text}`)
        .class(
          cn(
            "flex max-w-[16rem] items-center gap-2 rounded-full border py-1 pl-1.5 pr-2 text-sm",
            c.reason === null ? "border-border" : "border-red-500/60 text-red-400"
          )
        )
        .children(
          PersonAvatar(h, {
            initials: who !== undefined ? initialsOf(who.name) : (c.text[0] ?? "?").toUpperCase(),
            hue: hueAt(who !== undefined ? COLLEAGUES.indexOf(who) : i + 2),
            className: "size-5 text-[9px]"
          }),
          h.span.class("truncate").attr("title", c.text).children(c.text),
          c.reason === null ? "" : h.span.class("sr-only").children(`, ${c.reason}`),
          h.button
            .attr("type", "button")
            .attr("aria-label", `Remove ${c.text}`)
            .class(
              "flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            )
            .on("click", Message.RemovedChip({ index: i }))
            .children(Icon(h, XIcon, { className: "size-3" }))
        )
    }

    const option = (r: Row) => {
      const disabled = r.reason !== null
      const index = COLLEAGUES.indexOf(r.c)
      return h.li
        .key(r.c.id)
        .attr("id", `invite-opt-${r.c.id}`)
        .attr("role", "option")
        .attr("aria-selected", model.active === r.c.id ? "true" : "false")
        .attr("aria-disabled", disabled ? "true" : undefined)
        .class(
          cn(
            "flex items-center gap-3 rounded-md px-2 py-1.5 text-sm",
            disabled ? "cursor-default opacity-50" : "cursor-pointer",
            model.active === r.c.id && "bg-accent text-accent-foreground"
          )
        )
        .on("mousedown", () => (disabled ? undefined : Message.Picked({ id: r.c.id })), { preventDefault: true })
        .on("pointermove", () => (disabled || model.active === r.c.id ? undefined : Message.Hovered({ id: r.c.id })), { preventDefault: false })
        .children(
          PersonAvatar(h, { initials: initialsOf(r.c.name), hue: hueAt(index), className: "size-7 text-[10px]" }),
          h.span.class("flex min-w-0 flex-col").children(
            h.span.class("truncate").children(r.c.name),
            h.span.class("truncate text-xs text-muted-foreground").children(r.reason ?? r.c.detail)
          )
        )
    }

    const field = h.div.class("flex flex-col gap-2").children(
      h.label.attr("for", "invite-people-input").class("text-sm font-medium").children("Name or email"),
      h.div.class("relative").children(
        Input(h, { className: "h-10 text-base" })
          .attr("id", "invite-people-input")
          .attr("role", "combobox")
          .attr("aria-expanded", listOpen ? "true" : "false")
          .attr("aria-controls", "invite-people-list")
          .attr("aria-autocomplete", "list")
          .attr("aria-activedescendant", listOpen && model.active !== "" ? `invite-opt-${model.active}` : undefined)
          .attr("aria-invalid", bad > 0 ? "true" : undefined)
          .attr("autocomplete", "off")
          .attr("placeholder", "Type a name, or paste addresses")
          .value(model.text)
          .on("input", ({ value }) => Message.Typed({ value }))
          .on("focus", Message.Opened())
          .on("click", Message.Opened())
          .on("blur", Message.Closed())
          .on("keydown", ({ key }: { readonly key: string }) => Message.Key({ key }), { preventDefault: false }),
        listOpen
          ? h.ul
              .attr("id", "invite-people-list")
              .attr("role", "listbox")
              .attr("aria-label", "Colleagues")
              .class("absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg")
              .children(rows.map(option))
          : ""
      ),
      chipInfo.length === 0 ? "" : h.ul.attr("aria-label", "Addresses to invite").class("flex flex-wrap gap-2").children(chipInfo.map(chip)),
      h.p.class("text-sm text-muted-foreground").children(
        "Separate addresses with a comma or a new line. ",
        h.button
          .attr("type", "button")
          .class("cursor-pointer underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring")
          .on("click", Message.PastedSample())
          .children("Paste a sample list")
      )
    )

    const plan = h.div.class("flex flex-col gap-2").children(
      h.div.class("flex items-baseline justify-between text-sm").children(
        h.span.class("font-medium").children("Clinic plan"),
        h.span.class("text-muted-foreground").children(
          h.span.class(cn("font-semibold", over > 0 ? "text-red-400" : "text-foreground")).children(RollingNumber(h, { key: "seats", text: String(total) })),
          ` of ${SEATS} seats`
        )
      ),
      h.div
        .attr("aria-hidden", "true")
        .class("flex h-2 w-full gap-px overflow-hidden rounded-full bg-muted")
        .children(
          segment("m", model.members, "bg-blue-400"),
          segment("p", pendingCount, "bg-violet-300"),
          segment("n", newCount, over > 0 ? "bg-green-400" : "bg-green-400")
        ),
      h.dl.class("flex items-center gap-4 text-xs").children(
        legend("bg-blue-400", "Members", model.members),
        legend("bg-violet-300", "Pending", pendingCount),
        legend("bg-green-400", "New", newCount)
      ),
      h.div.attr("aria-live", "polite").class("min-h-0").children(
        over > 0
          ? h.p.class("flex items-center gap-1.5 text-sm text-red-400").children(
              Icon(h, TriangleAlertIcon, { className: "size-4" }),
              `${over} over the plan. Remove ${over === 1 ? "one person" : `${over} people`} or add seats.`
            )
          : ""
      )
    )

    const controls = h.div.class("flex items-center justify-between gap-3").children(
      h.div.class("flex items-center gap-2 text-sm text-muted-foreground").children(
        "Invite as",
        RoleMenu(h, {
          key: "invite-role",
          value: model.role,
          onChange: (role) => Message.SetRole({ role }),
          label: `Role for these invites: ${model.role}. Change role`,
          className: "h-8 text-foreground"
        })
      ),
      h.div.class("flex items-center gap-2").children(
        Button(h, { variant: "outline", className: "font-semibold", disabled: newCount === 0 }).on("click", Message.Reset()).children("Reset"),
        Button(h, { className: "gap-2 font-semibold", disabled: newCount === 0 })
          .on("click", Message.Sent())
          .children(Icon(h, UserPlusIcon, { className: "size-4" }), newCount === 0 ? "Send invites" : `Send ${newCount} ${newCount === 1 ? "invite" : "invites"}`)
      )
    )

    const body = h.div.class("flex flex-col gap-5 px-5 py-4").children(field, plan, controls)

    const pendingRow = (inv: { id: string; email: string; role: string; when: string; fresh: boolean }, i: number) =>
      ((row) => (inv.fresh ? row.onMount(Timer({ token: inv.id, ms: JOIN_MS }).pipe(Mount.map(({ token }) => Message.Joined({ id: token })))) : row))(
        h.li.key(inv.id).class("flex items-center gap-3 px-5 py-2")
      ).children(
          h.span
            .attr("aria-hidden", "true")
            .class(cn("inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white/80", DIM_HUES[(i + 3) % DIM_HUES.length]))
            .children(pendingInitials(inv.email)),
          h.div.class("min-w-0 flex-1").children(
            h.p.class("truncate text-sm").children(inv.email),
            h.p.class("text-xs text-muted-foreground").children(`${inv.role}, sent ${inv.when}`)
          ),
          Button(h, { variant: "ghost", className: "font-semibold text-foreground" })
            .attr("aria-label", `Resend the invite to ${inv.email}`)
            .on("click", Message.Resent({ id: inv.id }))
            .children("Resend"),
          h.button
            .attr("type", "button")
            .attr("aria-label", `Revoke the invite to ${inv.email}`)
            .class(
              "flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            )
            .on("click", Message.Revoked({ id: inv.id }))
            .children(Icon(h, XIcon, { className: "size-4" }))
        )

    const pending = h.section.attr("aria-labelledby", "invite-pending-title").class("flex flex-col gap-2 border-t border-border py-4").children(
      h.h3.attr("id", "invite-pending-title").class("px-5 text-sm font-medium").children("Pending ", h.span.class("font-normal text-muted-foreground").children(String(pendingCount))),
      pendingCount === 0
        ? h.p.class("px-5 text-sm text-muted-foreground").children("No invites waiting.")
        : h.ul.class("flex flex-col").children(model.invites.map(pendingRow))
    )

    return h.section
      .class("w-full rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "invite-people-title")
      .children(
        header,
        body,
        pending,
        h.p.attr("aria-live", "polite").class(cn("px-5 text-sm text-muted-foreground", model.notice === "" ? "" : "pb-4")).children(model.notice)
      )
  }
})

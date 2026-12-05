// Sidebar: move through an app in four sidebar layouts (app rail, workspace,
// inbox, docs), fold the sidebar to an icon rail with `[`, and open it as a
// sheet when the block is narrow. Built on the ported `sidebar.ts` parts.
import { Component, Mount, UiSchema } from "effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem
} from "@/components/ui/dropdown-menu"
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarHeader } from "@/components/ui/sidebar"
import { Tabs } from "@/components/ui/tabs"
import {
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronsUpDown,
  FileText,
  Icon,
  Star,
  X,
  type LucideIcon
} from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  ChartLineIcon,
  Chip,
  ClockIcon,
  FileStackIcon,
  FlagIcon,
  FolderIcon,
  HouseIcon,
  InboxIcon,
  Initials,
  MailIcon,
  MenuIcon,
  PanelLeftIcon,
  SettingsIcon,
  UsersIcon,
  type Hue,
  type Tone
} from "./_clinic-ui"

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

type Layout = "rail" | "workspace" | "inbox" | "docs"
const LAYOUTS: ReadonlyArray<{ readonly id: Layout; readonly label: string; readonly blurb: string }> = [
  { id: "rail", label: "App rail", blurb: "The main places of the app, folding to an icon rail. Press [ to fold." },
  { id: "workspace", label: "Workspace", blurb: "One clinic's areas under a clinic switcher. Press [ to fold." },
  { id: "inbox", label: "Inbox", blurb: "Message folders with unread counts beside a mail page. Press [ to fold." },
  { id: "docs", label: "Docs", blurb: "A tree of help articles beside the open article. Press [ to fold." }
]

interface Link {
  readonly kind: "link"
  readonly id: string
  readonly label: string
  readonly icon?: LucideIcon
  readonly badge?: string
}
interface Group {
  readonly kind: "group"
  readonly id: string
  readonly label: string
  readonly icon: LucideIcon
  readonly children: ReadonlyArray<Link>
}
type NavItem = Link | Group
interface Section {
  readonly label?: string
  readonly items: ReadonlyArray<NavItem>
}

const link = (id: string, label: string, icon?: LucideIcon, badge?: string): Link => ({
  kind: "link",
  id,
  label,
  ...(icon === undefined ? {} : { icon }),
  ...(badge === undefined ? {} : { badge })
})

const RAIL_NAV: ReadonlyArray<Section> = [
  {
    items: [
      link("today", "Today", HouseIcon),
      link("calendar", "Calendar", Calendar),
      link("patients", "Patients", UsersIcon),
      {
        kind: "group",
        id: "clinics",
        label: "Clinics",
        icon: FolderIcon,
        children: [link("harbour", "Harbour Street"), link("mill", "Mill Lane"), link("northgate", "Northgate")]
      },
      link("reports", "Reports", ChartLineIcon)
    ]
  },
  { label: "Account", items: [link("settings", "Settings", SettingsIcon)] }
]

const WORKSPACE_NAV: ReadonlyArray<Section> = [
  {
    items: [
      link("overview", "Overview", HouseIcon),
      link("rota", "Rota", ClockIcon),
      {
        kind: "group",
        id: "rooms",
        label: "Rooms",
        icon: FileStackIcon,
        children: [link("room-1", "Room 1"), link("room-2", "Room 2"), link("surgery", "Minor surgery")]
      },
      link("team", "Team", UsersIcon)
    ]
  },
  { label: "Favourites", items: [link("no-shows", "No-show follow-ups", Star), link("audit", "Infection audit", FlagIcon)] }
]

const INBOX_NAV: ReadonlyArray<Section> = [
  {
    items: [
      link("inbox", "Inbox", InboxIcon, "4"),
      link("waiting", "Waiting on patient", ClockIcon, "2"),
      link("flagged", "Flagged", FlagIcon),
      link("sent", "Sent", MailIcon)
    ]
  },
  { label: "Shared", items: [link("front-desk", "Front desk", UsersIcon, "9")] }
]

const DOCS_NAV: ReadonlyArray<Section> = [
  {
    items: [
      {
        kind: "group",
        id: "getting-started",
        label: "Getting started",
        icon: BookOpen,
        children: [link("set-up", "Set up your clinic"), link("invite", "Invite practitioners")]
      },
      {
        kind: "group",
        id: "bookings",
        label: "Bookings",
        icon: Calendar,
        children: [link("booking-page", "Your booking page"), link("reminders", "Reminder texts"), link("deposits", "No-shows and deposits")]
      },
      link("billing", "Billing", FileText)
    ]
  }
]

const NAV: Record<Layout, ReadonlyArray<Section>> = { rail: RAIL_NAV, workspace: WORKSPACE_NAV, inbox: INBOX_NAV, docs: DOCS_NAV }
const BRAND: Record<Layout, string> = { rail: "Fernhill", workspace: "", inbox: "Fernhill mail", docs: "Fernhill help" }

const CLINICS = [
  { id: "harbour", name: "Harbour Street", detail: "5 rooms, 14 people", initial: "H", hue: "blue" as Hue },
  { id: "mill", name: "Mill Lane", detail: "3 rooms, 8 people", initial: "M", hue: "orange" as Hue },
  { id: "northgate", name: "Northgate", detail: "4 rooms, 11 people", initial: "N", hue: "violet" as Hue }
]

const ONLINE: ReadonlyArray<{ readonly initials: string; readonly name: string; readonly hue: Hue }> = [
  { initials: "LB", name: "Dr Lena Brandt", hue: "blue" },
  { initials: "ON", name: "Ola Nwosu", hue: "orange" },
  { initials: "MR", name: "Mateo Ruiz", hue: "pink" }
]

// Pages of the rail and workspace layouts.
interface Visit { readonly time: string; readonly who: string; readonly what: string; readonly status: "Checked in" | "Booked" | "Running late" }
interface Page { readonly stats: readonly [number, number, number]; readonly visits: ReadonlyArray<Visit> }
const v = (time: string, who: string, what: string, status: Visit["status"]): Visit => ({ time, who, what, status })

const SPECIAL: Record<string, Page> = {
  harbour: {
    stats: [29, 4, 5],
    visits: [
      v("09:30", "Kwame Mensah", "Hearing test", "Checked in"),
      v("10:00", "Diego Alvarez", "Dental check", "Checked in"),
      v("11:30", "Kwame Mensah", "Skin check", "Booked"),
      v("12:00", "Isla Mackenzie", "Vaccination", "Checked in"),
      v("13:30", "Freya Lindqvist", "Physiotherapy", "Checked in")
    ]
  },
  reports: {
    stats: [47, 4, 3],
    visits: [
      v("09:30", "Isla Mackenzie", "Vaccination", "Checked in"),
      v("10:00", "Amara Okafor", "Hearing test", "Booked"),
      v("11:00", "Hana Sato", "Vaccination", "Running late"),
      v("12:30", "Diego Alvarez", "Hearing test", "Booked"),
      v("13:00", "Hana Sato", "Vaccination", "Checked in")
    ]
  },
  overview: {
    stats: [25, 4, 4],
    visits: [
      v("09:30", "Hana Sato", "Knee review", "Checked in"),
      v("10:00", "Freya Lindqvist", "Hearing test", "Booked"),
      v("11:30", "Kwame Mensah", "Knee review", "Running late"),
      v("12:00", "Diego Alvarez", "Knee review", "Checked in"),
      v("13:00", "Freya Lindqvist", "Hearing test", "Booked")
    ]
  },
  mill: {
    stats: [34, 2, 3],
    visits: [
      v("09:00", "Yusuf Demir", "Eye test", "Checked in"),
      v("10:30", "Tomasz Wiśniewski", "Hearing test", "Booked"),
      v("11:00", "Isla Mackenzie", "Skin check", "Checked in"),
      v("12:30", "Amara Okafor", "Physiotherapy", "Booked"),
      v("14:00", "Hana Sato", "Vaccination", "Running late")
    ]
  }
}
const NAMES = ["Kwame Mensah", "Diego Alvarez", "Isla Mackenzie", "Freya Lindqvist", "Hana Sato", "Amara Okafor", "Tomasz Wiśniewski", "Yusuf Demir"]
const WHAT = ["Hearing test", "Dental check", "Skin check", "Vaccination", "Physiotherapy", "Knee review"]
const STAT: ReadonlyArray<Visit["status"]> = ["Checked in", "Booked", "Checked in", "Running late", "Booked"]
const TIMES = ["09:30", "10:00", "11:30", "12:00", "13:30"]
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
const pageFor = (id: string): Page => {
  const known = SPECIAL[id]
  if (known) return known
  const n = hash(id)
  return {
    stats: [18 + (n % 30), 2 + (n % 4), 1 + (n % 5)],
    visits: TIMES.map((time, i) => v(time, NAMES[(n + i * 3) % NAMES.length]!, WHAT[(n + i) % WHAT.length]!, STAT[(n + i) % STAT.length]!))
  }
}
const labelOf = (sections: ReadonlyArray<Section>, id: string): string => {
  for (const s of sections) for (const i of s.items) {
    if (i.kind === "link" && i.id === id) return i.label
    if (i.kind === "group") for (const c of i.children) if (c.id === id) return c.label
  }
  return id
}
const parentOf = (sections: ReadonlyArray<Section>, id: string): Group | undefined => {
  for (const s of sections) for (const i of s.items) if (i.kind === "group" && i.children.some((c) => c.id === id)) return i
  return undefined
}
const STATUS_TONE: Record<Visit["status"], Tone> = { "Checked in": "green", Booked: "amber", "Running late": "orange" }

// Inbox.
interface Mail { readonly id: string; readonly from: string; readonly time: string; readonly subject: string; readonly body: string; readonly folders: ReadonlyArray<string> }
const MAIL: ReadonlyArray<Mail> = [
  { id: "m1", from: "Amara Okafor", time: "09:42", subject: "Can I move Thursday's visit?", body: "Something came up at work. Is there anything on Friday morning with Dr Brandt?", folders: ["inbox", "waiting", "front-desk"] },
  { id: "m2", from: "Harbour Street front desk", time: "09:15", subject: "Room 5 is out until noon", body: "The cleaners found a leak under the sink. Please move the 10:30 to room 3.", folders: ["inbox", "flagged", "front-desk"] },
  { id: "m3", from: "Kwame Mensah", time: "Yesterday", subject: "Thank you", body: "The knee is much better already. See you at the review in two weeks.", folders: ["inbox", "front-desk"] },
  { id: "m4", from: "Ines Moreau", time: "Yesterday", subject: "Refund approved", body: "I approved the $240 deposit refund for the moved surgery booking.", folders: ["inbox", "sent", "front-desk"] },
  { id: "m5", from: "Ola Nwosu", time: "Mon", subject: "New reminder wording", body: "Draft attached. Shorter, and it puts the rebook link first.", folders: ["inbox", "waiting", "sent", "front-desk"] }
]
const UNREAD0 = ["m2", "m3", "m4"]
const inFolder = (folder: string) => MAIL.filter((m) => m.folders.includes(folder))

// Docs.
interface Article { readonly id: string; readonly title: string; readonly intro: string; readonly sections: ReadonlyArray<{ readonly id: string; readonly heading: string; readonly text: string }> }
const ARTICLES: ReadonlyArray<Article> = [
  { id: "set-up", title: "Set up your clinic", intro: "Add your clinic, its rooms and its opening hours. Patients can book as soon as one practitioner has free time.", sections: [
    { id: "clinic", heading: "Add the clinic", text: "Give the clinic its name and address. The address shows on every booking confirmation." },
    { id: "rooms", heading: "Add rooms", text: "Name each room and say which visits it suits. Fernhill never books two visits in one room at once." },
    { id: "hours", heading: "Set opening hours", text: "Opening hours limit every practitioner's calendar. A holiday closes the whole clinic for that day." }
  ] },
  { id: "invite", title: "Invite practitioners", intro: "Practitioners join with an email invite and see only the clinics you give them.", sections: [
    { id: "send", heading: "Send an invite", text: "Enter an email address and pick a role. The invite stays open for seven days." },
    { id: "clinics", heading: "Choose their clinics", text: "A practitioner can work at several clinics. Their calendar shows every clinic they belong to." }
  ] },
  { id: "booking-page", title: "Your booking page", intro: "Each clinic has a booking page patients can open without an account.", sections: [
    { id: "link", heading: "Share the link", text: "Copy the link from Settings and add it to your website, your email signature and your voicemail message." },
    { id: "visits", heading: "Pick the visits it offers", text: "Turn visit types on or off. A visit type that is off cannot be booked online." }
  ] },
  { id: "reminders", title: "Reminder texts", intro: "Fernhill texts each patient twice before a visit. Both texts carry a link to move or cancel.", sections: [
    { id: "when", heading: "When texts go out", text: "The first text goes 48 hours before the visit and the second 2 hours before." },
    { id: "wording", heading: "Change the wording", text: "Edit the text in Settings. Keep the link near the start, where patients see it in the preview." }
  ] },
  { id: "deposits", title: "No-shows and deposits", intro: "A deposit can protect a slot that is hard to fill again.", sections: [
    { id: "rule", heading: "When a deposit applies", text: "We ask a deposit only after a second missed visit in the same quarter." },
    { id: "refund", heading: "Refund a deposit", text: "Open the visit and choose Refund deposit. The money is back on the card in three to five days." }
  ] },
  { id: "billing", title: "Billing", intro: "This page explains billing in Fernhill, step by step.", sections: [
    { id: "start", heading: "Before you start", text: "You need the clinic admin role to change these settings." },
    { id: "steps", heading: "Step by step", text: "Open Settings, choose the clinic and follow the steps on the page. Changes save as you go." }
  ] }
]

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  SetLayout: { layout: Schema.String },
  Picked: { id: Schema.String },
  ToggledGroup: { id: Schema.String },
  PickedClinic: { id: Schema.String },
  ToggledFold: {},
  ToggledSheet: {},
  ClosedSheet: {},
  PickedMail: { id: Schema.String },
  Acted: { text: Schema.String },
  PickedHeading: { id: Schema.String }
})

/**
 * `[` folds the sidebar to its icon rail, or opens the sheet when the
 * sidebar itself is not shown (the block is narrow). Escape closes the sheet.
 */
const BracketKey = Mount.makeStream("SidebarBracketKey", { args: {} }, (node: unknown) =>
  Stream.callback<typeof Message.Type>((queue) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return
      const onKey = (event: KeyboardEvent) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return
        const target = event.target
        if (target instanceof HTMLElement && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))) return
        if (event.key === "Escape") {
          if (node.querySelector("[role=dialog]")) Queue.offerUnsafe(queue, Message.ClosedSheet())
          return
        }
        if (event.key !== "[") return
        const aside = node.querySelector("[data-collapsed]")
        if (!aside) return
        event.preventDefault()
        const shown = getComputedStyle(aside).display !== "none"
        Queue.offerUnsafe(queue, shown ? Message.ToggledFold() : Message.ToggledSheet())
      }
      document.addEventListener("keydown", onKey)
      yield* Effect.addFinalizer(() => Effect.sync(() => document.removeEventListener("keydown", onKey)))
    })
  )
)

/** Moves focus to its element when it appears (the sheet's close button). */
const FocusOnCreate = Mount.make("SidebarFocusOnCreate", { args: {} }, (node: unknown) =>
  Effect.gen(function*() {
    if (node instanceof HTMLElement) node.focus()
    return Component.noop
  }).pipe(Effect.scoped)
)

/**
 * Puts focus back on the Open navigation button when the sheet closes (Escape,
 * the close button or the backdrop), so keyboard users land where they were.
 * It only acts on a change from open to closed, never on the first render.
 */
const FocusAfterSheet = behavior("SidebarFocusAfterSheet", { open: Schema.Boolean }, ({ node, args }) => {
  const wasOpen = node.dataset.sheetOpen === "1"
  node.dataset.sheetOpen = args.open ? "1" : "0"
  if (!wasOpen || args.open) return undefined
  const frame = requestAnimationFrame(() => node.focus())
  return () => cancelAnimationFrame(frame)
})

export const SidebarBlock = Html.component({
  name: "SidebarBlock",
  model: Schema.Struct({
    layout: Schema.String,
    folded: Schema.Boolean,
    sheet: Schema.Boolean,
    clinic: Schema.String,
    current: Schema.Struct({ rail: Schema.String, workspace: Schema.String, inbox: Schema.String, docs: Schema.String }),
    open: Schema.Array(Schema.String),
    mail: Schema.String,
    unread: Schema.Array(Schema.String),
    heading: Schema.String,
    status: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    layout: "rail",
    folded: false,
    sheet: false,
    clinic: "harbour",
    current: { rail: "harbour", workspace: "overview", inbox: "inbox", docs: "set-up" },
    open: ["clinics", "rooms", "getting-started", "bookings"],
    mail: "m1",
    unread: UNREAD0,
    heading: "",
    status: ""
  }),
  update: {
    SetLayout: ($, { layout }) => $.evolve({ layout, sheet: false, status: "" }),
    Picked: ($, { id }) => {
      const layout = $.model.layout as Layout
      const base = { current: { ...$.model.current, [layout]: id }, sheet: false, status: "", heading: "" }
      if (layout === "inbox") {
        const first = inFolder(id)[0]
        return $.evolve({ ...base, mail: first?.id ?? "", unread: first ? $.model.unread.filter((u) => u !== first.id) : $.model.unread })
      }
      return $.evolve(base)
    },
    ToggledGroup: ($, { id }) =>
      $.model.folded
        ? $.evolve({ folded: false, open: $.model.open.includes(id) ? $.model.open : [...$.model.open, id] })
        : $.evolve({ open: $.model.open.includes(id) ? $.model.open.filter((o) => o !== id) : [...$.model.open, id] }),
    PickedClinic: ($, { id }) => $.evolve({ clinic: id }),
    ToggledFold: ($) => $.evolve({ folded: !$.model.folded }),
    ToggledSheet: ($) => $.evolve({ sheet: !$.model.sheet }),
    ClosedSheet: ($) => ($.model.sheet ? $.evolve({ sheet: false }) : $.model),
    PickedMail: ($, { id }) => $.evolve({ mail: id, unread: $.model.unread.filter((u) => u !== id), status: "" }),
    Acted: ($, { text }) => $.evolve({ status: text }),
    PickedHeading: ($, { id }) => $.evolve({ heading: id })
  },
  view: (h, model) => {
    const layout = model.layout as Layout
    const meta = LAYOUTS.find((l) => l.id === layout)!
    const sections = NAV[layout]
    const current = model.current[layout]
    const clinic = CLINICS.find((c) => c.id === model.clinic)!

    // ---- navigation (shared by the sidebar and the sheet) ------------------
    const navLink = (item: Link, folded: boolean, sub: boolean) => {
      const on = item.id === current
      return h.li.key(item.id).children(
        h.button
          .attr("type", "button")
          .attr("aria-current", on ? "page" : undefined)
          .attr("aria-label", folded ? item.label : undefined)
          .attr("title", folded ? item.label : undefined)
          .attr(
            "class",
            cn(
              "relative isolate flex w-full cursor-pointer items-center gap-2 rounded-lg text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring",
              sub ? "h-8 px-3 font-normal" : "h-9 px-3 font-medium",
              folded && "justify-center px-0",
              on ? "text-foreground" : "text-muted-foreground"
            )
          )
          .on("click", Message.Picked({ id: item.id }))
          .children(
            on ? h.span.key("on").attr("aria-hidden", "true").attr("class", "absolute inset-0 -z-10 rounded-lg bg-muted") : "",
            item.icon ? Icon(h, item.icon, { size: 16, className: "shrink-0" }) : "",
            folded ? "" : h.span.key("label").attr("class", cn("min-w-0 flex-1 truncate text-left")).children(item.label),
            !folded && item.badge
              ? h.span.key("badge").attr("class", "rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground").children(item.badge)
              : ""
          )
      )
    }

    const navGroup = (item: Group, folded: boolean) => {
      const open = model.open.includes(item.id)
      const hasCurrent = item.children.some((c) => c.id === current)
      return h.li.key(item.id).children(
        h.button
          .attr("type", "button")
          .attr("aria-expanded", folded ? undefined : open ? "true" : "false")
          .attr("aria-label", folded ? item.label : undefined)
          .attr("title", folded ? item.label : undefined)
          .attr(
            "class",
            cn(
              "flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring",
              folded && "justify-center px-0",
              hasCurrent && folded ? "bg-muted text-foreground" : "text-muted-foreground"
            )
          )
          .on("click", Message.ToggledGroup({ id: item.id }))
          .children(
            Icon(h, item.icon, { size: 16, className: "shrink-0" }),
            folded
              ? ""
              : h.span.key("g").attr("class", "flex min-w-0 flex-1 items-center gap-2").children(
                h.span.attr("class", "min-w-0 flex-1 truncate text-left").children(item.label),
                Icon(h, ChevronDown, { size: 16, className: cn("shrink-0 transition-transform", !open && "-rotate-90") })
              )
          ),
        !folded && open
          ? h.ul.key("children").attr("class", "ml-[1.125rem] mt-0.5 flex flex-col gap-0.5 border-l border-border pl-2").children(item.children.map((c) => navLink(c, false, true)))
          : ""
      )
    }

    const nav = (folded: boolean, label: string) =>
      h.nav
        .attr("aria-label", label)
        .attr("class", "min-h-0 flex-1 overflow-y-auto px-2 py-2")
        .children(
          h.div.attr("class", "flex flex-col gap-4").children(
            sections.map((s, si) =>
              h.div.key(`section-${si}`).attr("class", "flex flex-col gap-0.5").children(
                s.label && !folded ? SidebarGroupLabel(h, { className: "mb-0 px-2.5 pb-1 text-xs font-medium normal-case tracking-normal text-muted-foreground" }).children(s.label) : "",
                h.ul.attr("class", "flex flex-col gap-0.5").children(s.items.map((i) => (i.kind === "group" ? navGroup(i, folded) : navLink(i, folded, false))))
              )
            )
          )
        )

    const brandBadge = (letter: string, hue: Hue) =>
      h.span
        .attr("aria-hidden", "true")
        .attr("class", cn("flex size-7 shrink-0 items-center justify-center rounded-lg border-2 bg-card text-xs font-semibold", hue === "green" ? "border-emerald-400" : hue === "blue" ? "border-sky-400" : hue === "orange" ? "border-orange-400" : hue === "violet" ? "border-violet-400" : "border-pink-400"))
        .children(letter)

    const switcher = (folded: boolean) =>
      DropdownMenu(h, {
        key: `clinic-switcher-${folded ? "folded" : "full"}`,
        align: "start",
        className: "w-56",
        trigger: Button(h, { variant: "ghost", className: "h-auto w-full justify-start gap-2.5 px-1.5 py-1.5 font-normal text-foreground" })
          .children(
            brandBadge(clinic.initial, clinic.hue),
            folded
              ? h.span.key("sw-name").attr("class", "sr-only").children(`Switch clinic, now ${clinic.name}`)
              : h.span.key("sw").attr("class", "flex min-w-0 flex-1 items-center gap-2.5").children(
                h.span.attr("class", "flex min-w-0 flex-1 flex-col text-left").children(
                  h.span.attr("class", "truncate text-sm font-medium").children(clinic.name),
                  h.span.attr("class", "truncate text-xs text-muted-foreground").children(clinic.detail)
                ),
                Icon(h, ChevronsUpDown, { size: 16, className: "shrink-0 text-muted-foreground" })
              )
          ),
        nodes: [
          DropdownMenuRadioGroup(
            { value: model.clinic, onValueChange: (id: string) => Message.PickedClinic({ id }) },
            ...CLINICS.map((c) =>
              DropdownMenuRadioItem(
                { value: c.id, label: c.name },
                h.span.attr("class", "flex flex-col").children(
                  h.span.attr("class", "text-sm").children(c.name),
                  h.span.attr("class", "text-xs text-muted-foreground").children(c.detail)
                )
              )
            )
          )
        ]
      } as any)

    const header = (folded: boolean) =>
      h.div.attr("class", "px-2 pb-2 pt-3").children(
        layout === "workspace"
          ? switcher(folded)
          : h.span.attr("class", cn("flex h-11 items-center gap-2.5 px-1.5", folded && "justify-center px-0")).children(
            brandBadge("F", "green"),
            folded ? "" : h.span.key("brand").attr("class", "truncate text-sm font-semibold").children(BRAND[layout])
          )
      )

    // The ported Sidebar root, as an <aside> that only shows from @2xl up.
    const aside = Sidebar(h, {
      collapsed: model.folded,
      className:
        "hidden w-[15rem] shrink-0 overflow-hidden bg-transparent duration-200 data-[collapsed=true]:w-[3.75rem] @2xl:flex motion-reduce:transition-none"
    })
      .attr("role", "complementary")
      .attr("aria-label", "Sidebar")
      .children(header(model.folded), nav(model.folded, `${layout === "workspace" ? clinic.name : BRAND[layout]} navigation`))

    const sheet = model.sheet
      ? h.div.key("sheet").children(
        h.div.attr("aria-hidden", "true").attr("class", "absolute inset-0 z-20 bg-background/60 @2xl:hidden").on("click", Message.ClosedSheet()),
        h.div
          .attr("role", "dialog")
          .attr("aria-modal", "true")
          .attr("aria-label", `${layout === "workspace" ? clinic.name : BRAND[layout]} navigation`)
          .attr("class", "absolute inset-y-0 left-0 z-30 flex w-64 max-w-[80%] flex-col border-r border-border bg-popover text-popover-foreground shadow-lg backdrop-blur-md animate-in slide-in-from-left duration-200 @2xl:hidden motion-reduce:animate-none")
          .children(
            h.div.attr("class", "flex h-12 shrink-0 items-center justify-between border-b border-border pl-4 pr-2").children(
              h.span.attr("class", "text-sm font-medium").children(layout === "workspace" ? clinic.name : BRAND[layout]),
              Button(h, { variant: "ghost", size: "icon-sm" })
                .attr("aria-label", "Close navigation")
                .on("click", Message.ClosedSheet())
                .onMount(FocusOnCreate({}))
                .children(Icon(h, X, { size: 16 }))
            ),
            header(false),
            nav(false, `${layout === "workspace" ? clinic.name : BRAND[layout]} navigation`)
          )
      )
      : ""

    // ---- main page ---------------------------------------------------------
    const crumbs: ReadonlyArray<string> =
      layout === "rail"
        ? ["Fernhill", ...(parentOf(sections, current) ? [parentOf(sections, current)!.label] : []), labelOf(sections, current)]
        : layout === "workspace"
        ? [clinic.name, labelOf(sections, current)]
        : layout === "inbox"
        ? ["Messages", labelOf(sections, current)]
        : ["Help centre", ...(parentOf(sections, current) ? [parentOf(sections, current)!.label] : []), labelOf(sections, current)]

    const topBar = h.div.attr("class", "flex h-12 shrink-0 items-center gap-2 border-b border-border px-3").children(
      Button(h, { variant: "ghost", size: "icon-sm", className: "hidden @2xl:inline-flex" })
        .attr("aria-label", model.folded ? "Unfold sidebar" : "Fold sidebar")
        .attr("aria-pressed", model.folded ? "true" : "false")
        .attr("title", "Fold sidebar ([)")
        .on("click", Message.ToggledFold())
        .children(Icon(h, PanelLeftIcon, { size: 16 })),
      Button(h, { variant: "ghost", size: "icon-sm", className: "@2xl:hidden" })
        .attr("aria-label", "Open navigation")
        .attr("aria-expanded", model.sheet ? "true" : "false")
        .on("click", Message.ToggledSheet())
        .onMount(FocusAfterSheet({ open: model.sheet }))
        .children(Icon(h, MenuIcon, { size: 16 })),
      h.nav.attr("aria-label", "Breadcrumb").attr("class", "min-w-0 flex-1").children(
        h.ol.attr("class", "flex min-w-0 items-center gap-1.5 text-sm").children(
          crumbs.flatMap((c, i) => {
            const last = i === crumbs.length - 1
            return [
              ...(i > 0 ? [h.li.key(`sep-${i}`).attr("aria-hidden", "true").attr("class", cn("text-muted-foreground", !last && "hidden @md:block", last && "hidden @md:block")).children("/")] : []),
              h.li
                .key(`crumb-${i}-${c}`)
                .attr("aria-current", last ? "page" : undefined)
                .attr("class", last ? "min-w-0 truncate font-medium" : "hidden truncate text-muted-foreground @md:block")
                .children(c)
            ]
          })
        )
      ),
      h.ul.attr("aria-label", "Online now").attr("class", "flex shrink-0 -space-x-1.5").children(
        ONLINE.map((p) =>
          h.li.key(p.initials).attr("title", p.name).children(Initials(h, { initials: p.initials, hue: p.hue }).attr("aria-hidden", undefined), h.span.attr("class", "sr-only").children(p.name))
        )
      )
    )

    const statsPage = () => {
      const page = pageFor(layout === "workspace" ? current : current)
      const title = labelOf(sections, current)
      const sub = layout === "workspace" ? `${clinic.name}, Thursday 12 November` : "Thursday 12 November"
      const stat = (label: string, value: number) =>
        h.div.key(label).attr("class", "flex min-w-0 flex-col gap-1 bg-card px-3 py-3 @md:px-4").children(
          h.dt.attr("class", "truncate text-xs text-muted-foreground").children(label),
          h.dd.attr("class", "text-2xl font-semibold tabular-nums").children(String(value))
        )
      return h.div.attr("class", "flex flex-col gap-5 p-5").children(
        h.div.children(
          h.h3.attr("class", "text-xl font-semibold tracking-tight").children(title),
          h.p.attr("class", "text-sm text-muted-foreground").children(sub)
        ),
        h.dl.attr("class", "grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border").children(
          stat("Visits today", page.stats[0]), stat("Free slots", page.stats[1]), stat("No-shows this week", page.stats[2])
        ),
        h.section.attr("aria-label", "Next visits").attr("class", "flex flex-col gap-2").children(
          h.h4.attr("class", "text-sm font-medium").children("Next visits"),
          h.ul.attr("class", "flex flex-col gap-1 rounded-xl border border-border p-1").children(
            page.visits.map((x, i) =>
              h.li.key(`visit-${i}`).attr("class", "flex items-center gap-3 px-2 py-2").children(
                h.span.attr("class", "w-11 shrink-0 text-xs tabular-nums text-muted-foreground").children(x.time),
                h.span.attr("class", "flex min-w-0 flex-1 flex-col").children(
                  h.span.attr("class", "truncate text-sm font-medium").children(x.who),
                  h.span.attr("class", "truncate text-xs text-muted-foreground").children(x.what)
                ),
                Chip(h, STATUS_TONE[x.status]).children(x.status)
              )
            )
          )
        )
      )
    }

    const mailPage = () => {
      const list = inFolder(current)
      const open = list.find((m) => m.id === model.mail) ?? list[0]
      return h.div.attr("class", "grid min-h-full @3xl:grid-cols-[17rem_1fr]").children(
        h.ul.attr("aria-label", "Messages").attr("class", "flex flex-col border-b border-border p-2 @3xl:border-b-0 @3xl:border-r").children(
          list.map((m) => {
            const unread = model.unread.includes(m.id)
            const on = open?.id === m.id
            return h.li.key(m.id).children(
              h.button
                .attr("type", "button")
                .attr("aria-current", on ? "true" : undefined)
                .attr("class", cn("flex w-full cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring", on && "bg-muted"))
                .on("click", Message.PickedMail({ id: m.id }))
                .children(
                  h.span.attr("class", "flex items-center gap-2").children(
                    unread ? h.span.key("dot").attr("aria-hidden", "true").attr("class", "size-2 shrink-0 rounded-full bg-sky-400") : "",
                    h.span.attr("class", cn("min-w-0 flex-1 truncate text-sm", unread && "font-semibold")).children(m.from),
                    h.span.attr("class", "shrink-0 text-xs text-muted-foreground").children(m.time)
                  ),
                  h.span.attr("class", "truncate text-sm").children(m.subject),
                  h.span.attr("class", "line-clamp-1 text-xs text-muted-foreground").children(m.body),
                  unread ? h.span.key("sr").attr("class", "sr-only").children("Unread") : ""
                )
            )
          })
        ),
        open
          ? h.article.key(open.id).attr("aria-label", open.subject).attr("class", "flex flex-col gap-3 p-5").children(
            h.h3.attr("class", "text-lg font-semibold tracking-tight").children(open.subject),
            h.p.attr("class", "text-sm text-muted-foreground").children(`From ${open.from}, ${open.time}`),
            h.p.attr("class", "max-w-[28rem] text-sm leading-relaxed").children(open.body),
            h.div.attr("class", "flex items-center gap-2").children(
              Button(h).on("click", Message.Acted({ text: `Reply to ${open.from} started.` })).children("Reply"),
              Button(h, { variant: "outline" }).on("click", Message.Acted({ text: `Booking for ${open.from} opened.` })).children("Open booking")
            ),
            model.status === "" ? "" : h.p.key("status").attr("role", "status").attr("class", "text-xs text-muted-foreground").children(model.status)
          )
          : h.p.attr("class", "p-5 text-sm text-muted-foreground").children("No messages in this folder.")
      )
    }

    const docsPage = () => {
      const a = ARTICLES.find((x) => x.id === current) ?? ARTICLES[0]!
      return h.div.attr("class", "grid gap-6 p-5 @3xl:grid-cols-[1fr_11rem]").children(
        h.article.key(a.id).attr("aria-label", a.title).attr("class", "flex min-w-0 flex-col gap-4").children(
          h.h3.attr("class", "text-xl font-semibold tracking-tight").children(a.title),
          h.p.attr("class", "max-w-[32rem] text-sm leading-relaxed text-muted-foreground").children(a.intro),
          a.sections.map((s) =>
            h.section.key(s.id).attr("class", "flex flex-col gap-1").children(
              h.h4.attr("id", `docs-${s.id}`).attr("class", cn("w-fit rounded text-sm font-semibold", model.heading === s.id && "bg-muted px-1")).children(s.heading),
              h.p.attr("class", "text-sm leading-relaxed").children(s.text)
            )
          )
        ),
        h.nav.attr("aria-label", "On this page").attr("class", "hidden flex-col gap-2 text-sm @3xl:flex").children(
          h.p.attr("class", "text-xs text-muted-foreground").children("On this page"),
          a.sections.map((s) =>
            h.button
              .key(`toc-${s.id}`)
              .attr("type", "button")
              .attr("aria-current", model.heading === s.id ? "location" : undefined)
              .attr("class", cn("w-fit text-left outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", model.heading === s.id ? "text-foreground" : "text-muted-foreground"))
              .on("click", Message.PickedHeading({ id: s.id }))
              .children(s.heading)
          )
        )
      )
    }

    const body = layout === "inbox" ? mailPage() : layout === "docs" ? docsPage() : statsPage()

    const frame = h.div.attr("class", "relative flex h-136 overflow-hidden rounded-xl border border-border").children(
      aside,
      h.div.attr("class", "flex min-w-0 flex-1 flex-col").children(topBar, h.main.attr("class", "min-h-0 flex-1 overflow-y-auto").children(body)),
      sheet
    )

    return Card(h, { className: "w-full overflow-hidden rounded-2xl @container" })
      .attr("aria-label", "Sidebars")
      .onMount(BracketKey({}))
      .children(
        Tabs(h, {
          key: "sidebar-layouts",
          value: layout,
          onValueChange: (value) => Message.SetLayout({ layout: value }),
          tabs: LAYOUTS.map((l) => l.id),
          view: (t) =>
            t.root({ className: "flex flex-col" }).children(
              h.div.attr("class", "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
                h.div.attr("class", "min-w-0").children(
                  h.h2.attr("class", "text-base font-semibold").children("Sidebars"),
                  h.p.attr("class", "text-sm text-muted-foreground").children(meta.blurb)
                ),
                t.list({ className: "h-9 max-w-full overflow-x-auto" }).attr("aria-label", "Sidebar layout").children(
                  LAYOUTS.map((l) => t.trigger(l.id, { className: "py-1" }).children(l.label))
                )
              ),
              t.content(layout, { className: "mt-0 p-3 @md:p-5" })?.children(frame) ?? ""
            )
        })
      )
  }
})


// Team directory: search the clinic team, filter by group and open a person to
// reach them. The list is a listbox with arrow-key selection; the detail panel
// follows the selection.
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Timer } from "@/components/ui/_motion-small-b"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Check, Copy, Icon, Search } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { PersonAvatar, hueAt, initialsOf } from "./_account"

type Presence = "available" | "away" | "offline"
type Group = "Practitioners" | "Front desk" | "Operations"

interface Person {
  readonly id: string
  readonly name: string
  readonly role: string
  readonly bio: string
  readonly presence: Presence
  readonly status: string
  readonly team: Group
  readonly working: string
  readonly where: string
}

const person = (
  id: string,
  name: string,
  role: string,
  team: Group,
  presence: Presence,
  status: string,
  where: string,
  working: string,
  bio: string
): Person => ({ id, name, role, team, presence, status, where, working, bio })

const PEOPLE: ReadonlyArray<Person> = [
  person("ao", "Amara Okafor", "Clinic lead", "Practitioners", "available", "Available, active now", "Room 1, ground floor", "Rewriting the post-surgery knee protocol", "Physiotherapist for twelve years. Runs the knee and hip rehab programme and the Monday case review."),
  person("tl", "Tomas Lindqvist", "Physiotherapist", "Practitioners", "available", "Available, active now", "Room 2, ground floor", "Saturday sports clinic rota", "Works with runners and cyclists. Leads the Saturday sports clinic."),
  person("pr", "Priya Raman", "Osteopath", "Practitioners", "away", "Away, active 20 minutes ago", "Room 4, first floor", "Lower back pain group sessions", "Treats back and neck pain, with a soft spot for desk workers who swear they sit up straight."),
  person("jw", "Jonah Whitfield", "Front desk lead", "Front desk", "available", "Available, active now", "Reception", "Moving reminders from calls to texts", "Knows every regular by name and every room by its quirks. Trains new front desk staff."),
  person("mt", "Mei Tanaka", "Sports therapist", "Practitioners", "offline", "Offline, active yesterday", "Room 3, ground floor", "Shoulder screening for the swim club", "Former county swimmer. Treats shoulders, mostly overhead athletes."),
  person("rd", "Rafael Duarte", "Practice manager", "Operations", "available", "Available, active now", "Office, first floor", "Room usage review for spring", "Keeps the rota, the budget and the boiler working, in that order."),
  person("sb", "Sofia Brandt", "Receptionist", "Front desk", "away", "Away, active 1 hour ago", "Reception", "New patient intake forms", "Handles new patient intake and the phone line before nine."),
  person("ka", "Kwame Asante", "Physiotherapist", "Practitioners", "available", "Available, active now", "Room 5, first floor", "Thursday balance class", "Neuro rehab after stroke and long falls. Runs the balance class on Thursdays."),
  person("ed", "Elif Demir", "Billing lead", "Operations", "offline", "Offline, active 2 days ago", "Office, first floor", "Closing October invoices", "Chases insurers so the practitioners do not have to."),
  person("hm", "Hannah Moore", "Podiatrist", "Practitioners", "available", "Available, active now", "Room 6, first floor", "Gait lab booking slots", "Feet, gait and orthotics. Brings a treadmill to every argument."),
  person("lb", "Luca Bianchi", "Physiotherapist", "Practitioners", "offline", "Offline, active Oct 29", "Room 2, ground floor", "Evening clinic hours", "Joined in September from a hospital ward. Covers late evenings."),
  person("nh", "Noor Haddad", "Receptionist", "Front desk", "available", "Available, active now", "Reception", "Waiting list clean-up", "Runs the waiting list and fills cancelled slots within the hour.")
]

const GROUPS = ["Everyone", "Practitioners", "Front desk", "Operations"] as const

const DOT: Record<Presence, string> = {
  available: "bg-success",
  away: "bg-warning",
  offline: "bg-muted-foreground"
}

const emailOf = (p: Person): string => `${p.name.toLowerCase().replace(/\s+/g, ".")}@harbourstreet.clinic`

const matching = (query: string): ReadonlyArray<Person> => {
  const q = query.trim().toLowerCase()
  return q === "" ? PEOPLE : PEOPLE.filter((p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q))
}

const inGroup = (people: ReadonlyArray<Person>, group: string): ReadonlyArray<Person> =>
  group === "Everyone" ? people : people.filter((p) => p.team === group)

/** Keep the selection on someone who is visible; with nobody visible, keep the last one. */
const settle = (query: string, group: string, selected: string): string => {
  const visible = inGroup(matching(query), group)
  return visible.some((p) => p.id === selected) ? selected : (visible[0]?.id ?? selected)
}

const Message = UiSchema.TaggedEnum({
  Searched: { value: Schema.String },
  SetGroup: { group: Schema.String },
  GroupKey: { key: Schema.String },
  Select: { id: Schema.String },
  ListKey: { key: Schema.String },
  Copy: {},
  CopyDone: {}
})

/** Moves focus to `[data-focus=id]` inside the node whenever `nonce` changes. */
const Focuser = Mount.make(
  "TeamDirectoryFocus",
  { args: { nonce: Schema.Number, id: Schema.String } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce, id }) =>
      Effect.sync(() => {
        if (nonce === 0 || !(node instanceof HTMLElement)) return
        requestAnimationFrame(() => node.querySelector<HTMLElement>(`[data-focus="${id}"]`)?.focus({ preventScroll: false }))
      })
    ).pipe(Effect.as(Component.noop))
)

/** Writes `text` to the clipboard each time `nonce` changes. */
const Copier = Mount.make(
  "TeamDirectoryCopy",
  { args: { nonce: Schema.Number, text: Schema.String } },
  (_node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce, text }) =>
      Effect.promise(async () => {
        if (nonce === 0) return
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          // The browser can refuse clipboard access; the button still confirms the click.
        }
      })
    ).pipe(Effect.as(Component.noop))
)

export const TeamDirectory = Html.component({
  name: "TeamDirectoryBlock",
  model: Schema.Struct({
    query: Schema.String,
    group: Schema.String,
    selected: Schema.String,
    focusNonce: Schema.Number,
    focusId: Schema.String,
    copyNonce: Schema.Number,
    copied: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ query: "", group: "Everyone", selected: "ao", focusNonce: 0, focusId: "", copyNonce: 0, copied: false }),
  update: {
    Searched: ($, { value }) => $.evolve({ query: value, selected: settle(value, $.model.group, $.model.selected) }),
    SetGroup: ($, { group }) => $.evolve({ group, selected: settle($.model.query, group, $.model.selected) }),
    GroupKey: ($, { key }) => {
      const at = GROUPS.indexOf($.model.group as (typeof GROUPS)[number])
      const next =
        key === "ArrowRight" || key === "ArrowDown"
          ? GROUPS[(at + 1) % GROUPS.length]
          : key === "ArrowLeft" || key === "ArrowUp"
            ? GROUPS[(at + GROUPS.length - 1) % GROUPS.length]
            : key === "Home"
              ? GROUPS[0]
              : key === "End"
                ? GROUPS[GROUPS.length - 1]
                : undefined
      if (next === undefined) return $.model
      return $.evolve({
        group: next,
        selected: settle($.model.query, next, $.model.selected),
        focusNonce: $.model.focusNonce + 1,
        focusId: `g:${next}`
      })
    },
    Select: ($, { id }) => $.evolve({ selected: id, copied: false }),
    ListKey: ($, { key }) => {
      const visible = inGroup(matching($.model.query), $.model.group)
      if (visible.length === 0) return $.model
      const at = Math.max(0, visible.findIndex((p) => p.id === $.model.selected))
      const next =
        key === "ArrowDown"
          ? Math.min(visible.length - 1, at + 1)
          : key === "ArrowUp"
            ? Math.max(0, at - 1)
            : key === "Home"
              ? 0
              : key === "End"
                ? visible.length - 1
                : -1
      if (next < 0) return $.model
      const id = visible[next]!.id
      return $.evolve({ selected: id, copied: false, focusNonce: $.model.focusNonce + 1, focusId: `p:${id}` })
    },
    Copy: ($) => $.evolve({ copyNonce: $.model.copyNonce + 1, copied: true }),
    CopyDone: ($) => $.evolve({ copied: false })
  },
  view: (h, model) => {
    const found = matching(model.query)
    const visible = inGroup(found, model.group)
    const current = PEOPLE.find((p) => p.id === model.selected) ?? PEOPLE[0]!
    const countFor = (group: string) => inGroup(found, group).length

    const dot = (presence: Presence, className: string) =>
      h.span.attr("aria-hidden", "true").class(cn("absolute rounded-full ring-2 ring-card", DOT[presence], className))

    const tabs = h.div
      .attr("role", "radiogroup")
      .attr("aria-label", "Team")
      .class("inline-flex rounded-full bg-muted p-1")
      .children(
        GROUPS.map((group) => {
          const on = model.group === group
          return h.button
            .key(group)
            .attr("type", "button")
            .attr("role", "radio")
            .attr("aria-checked", on ? "true" : "false")
            .attr("tabindex", on ? "0" : "-1")
            .attr("data-focus", `g:${group}`)
            .class(
              cn(
                "relative min-h-9 cursor-pointer rounded-full px-4 text-sm font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-muted",
                on ? "bg-accent text-foreground ring-1 ring-foreground/10" : "text-muted-foreground hover:text-foreground"
              )
            )
            .on("click", Message.SetGroup({ group }))
            .on("keydown", ({ key }: { readonly key: string }) => Message.GroupKey({ key }), { preventDefault: false })
            .children(h.span.class("flex items-center gap-1.5").children(group, h.span.class("text-xs tabular-nums text-muted-foreground").children(String(countFor(group)))))
        })
      )

    const header = h.header.class("flex flex-col gap-3 border-b border-border px-5 py-4").children(
      h.div.class("flex flex-wrap items-center justify-between gap-3").children(
        h.h2.attr("id", "team-directory-title").class("text-base font-semibold").children(
          "Directory ",
          h.span.class("font-normal text-muted-foreground").children(`${PEOPLE.length} people`)
        ),
        h.label.class("w-full @md:w-64").children(
          h.span.class("sr-only").children("Search people"),
          h.span.class("flex w-full items-center gap-2").children(
            Icon(h, Search, { className: "size-4 shrink-0 text-muted-foreground" }),
            Input(h, { className: "min-w-0 flex-1 text-base" })
              .attr("type", "search")
              .attr("autocomplete", "off")
              .attr("placeholder", "Search name or role")
              .value(model.query)
              .on("input", ({ value }) => Message.Searched({ value }))
          )
        )
      ),
      h.div.class("-mx-1 overflow-x-auto px-1 py-1").children(tabs)
    )

    const row = (p: Person) => {
      const on = p.id === current.id
      return h.li
        .key(p.id)
        .attr("role", "option")
        .attr("aria-selected", on ? "true" : "false")
        .attr("tabindex", on ? "0" : "-1")
        .attr("data-focus", `p:${p.id}`)
        .class(
          cn(
            "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-[9px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            on ? "bg-muted" : "hover:bg-muted/50"
          )
        )
        .on("click", Message.Select({ id: p.id }))
        .on("keydown", ({ key }: { readonly key: string }) => Message.ListKey({ key }), { preventDefault: false })
        .children(
          h.span.class("relative inline-flex shrink-0").children(
            PersonAvatar(h, { initials: initialsOf(p.name), hue: hueAt(PEOPLE.indexOf(p)), className: "size-9 text-sm" }),
            dot(p.presence, "-bottom-0.5 -right-0.5 size-3")
          ),
          h.span.class("flex min-w-0 flex-col").children(
            h.span.class("truncate text-sm font-medium").children(p.name),
            h.span.class("truncate text-xs text-muted-foreground").children(p.role)
          )
        )
    }

    const list = h.div.class("border-b border-border p-3 @2xl:border-b-0 @2xl:border-r").children(
      visible.length === 0
        ? h.p.class("px-3 py-6 text-sm text-muted-foreground").children("Nobody matches that search in this team.")
        : h.ul.attr("role", "listbox").attr("aria-label", "People").class("flex flex-col gap-0.5").children(visible.map(row)),
      h.p.attr("aria-live", "polite").class("sr-only").children(`${visible.length} people shown`)
    )

    const fact = (label: string, value: unknown) => [
      h.dt.class("text-muted-foreground").children(label),
      h.dd.children(value as string)
    ]

    const detail = h.div.attr("aria-label", `${current.name}'s profile`).attr("role", "region").class("flex flex-col gap-4 p-5").onMount(Copier({ nonce: model.copyNonce, text: emailOf(current) })).children(
      h.div.class("flex items-center gap-4").children(
        h.span.class("relative inline-flex shrink-0").children(
          PersonAvatar(h, { initials: initialsOf(current.name), hue: hueAt(PEOPLE.indexOf(current)), className: "size-20 text-2xl" }),
          dot(current.presence, "bottom-1 right-1 size-3.5")
        ),
        h.div.children(
          h.h3.class("text-lg font-semibold").children(current.name),
          h.p.class("text-sm text-muted-foreground").children(current.role)
        )
      ),
      h.p.class("border-b border-border pb-4 text-sm").children(current.bio),
      h.dl.class("grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-4 text-sm").children(
        ...fact("Status", current.status),
        ...fact("Team", current.team),
        ...fact("Working on", current.working),
        ...fact("Where", current.where),
        h.dt.class("text-muted-foreground").children("Email"),
        h.dd.class("flex items-center justify-between gap-2").children(
          h.span.class("min-w-0 truncate").children(emailOf(current)),
          Button(h, { variant: "ghost", className: "gap-2 font-semibold" })
            .attr("aria-label", `Copy ${current.name}'s email`)
            .onMount(Timer({ token: `${model.copyNonce}`, ms: model.copied ? 1600 : -1 }).pipe(Mount.map(() => Message.CopyDone())))
            .on("click", Message.Copy())
            .children(Icon(h, model.copied ? Check : Copy, { className: "size-4" }), model.copied ? "Copied" : "Copy")
        )
      ),
      h.p.attr("aria-live", "polite").class("sr-only").children(model.copied ? `Copied ${emailOf(current)}` : "")
    )

    return h.section
      .attr("aria-labelledby", "team-directory-title")
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(Focuser({ nonce: model.focusNonce, id: model.focusId }))
      .children(header, h.div.class("grid grid-cols-1 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]").children(list, detail))
  }
})

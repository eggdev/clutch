// Roles and permissions: a grid of what each role may do. Group rows fold and
// set a whole group at once, changed cells carry a dot until saved, and a
// sticky bar reviews the pending changes before they are saved.
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Check, ChevronDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { CircleCheckIcon, LockIcon, MinusIcon, PersonAvatar, hueAt, initialsOf } from "./_account"
import { TEAM } from "./_team"

interface Group {
  readonly id: string
  readonly name: string
  readonly perms: ReadonlyArray<{ readonly id: string; readonly label: string }>
}

const GROUPS: ReadonlyArray<Group> = [
  {
    id: "bookings",
    name: "Bookings",
    perms: [
      { id: "view-schedule", label: "View the schedule" },
      { id: "create-bookings", label: "Create bookings" },
      { id: "move-bookings", label: "Move or cancel bookings" },
      { id: "edit-hours", label: "Edit opening hours" }
    ]
  },
  {
    id: "patients",
    name: "Patients",
    perms: [
      { id: "view-records", label: "View patient records" },
      { id: "write-notes", label: "Write treatment notes" },
      { id: "export-records", label: "Export records" }
    ]
  },
  {
    id: "team",
    name: "Team",
    perms: [
      { id: "invite", label: "Invite people" },
      { id: "change-roles", label: "Change roles" },
      { id: "remove", label: "Remove people" }
    ]
  },
  {
    id: "billing",
    name: "Billing",
    perms: [
      { id: "view-invoices", label: "View invoices" },
      { id: "refunds", label: "Issue refunds" },
      { id: "manage-plan", label: "Manage the plan" }
    ]
  }
]

const ALL_PERMS = GROUPS.flatMap((g) => g.perms.map((p) => p.id))
const OWNER = "owner"

interface Role {
  readonly id: string
  readonly name: string
  readonly people: number
}

const RoleSchema = Schema.Struct({ id: Schema.String, name: Schema.String, people: Schema.Number })

const INITIAL_ROLES: ReadonlyArray<Role> = [
  { id: OWNER, name: "Owner", people: 1 },
  { id: "admin", name: "Admin", people: 2 },
  { id: "practitioner", name: "Practitioner", people: 6 },
  { id: "front-desk", name: "Front desk", people: 3 },
  { id: "billing", name: "Billing", people: 1 }
]

const INITIAL_GRANTS: Record<string, ReadonlyArray<string>> = {
  [OWNER]: ALL_PERMS,
  admin: [
    "view-schedule", "create-bookings", "move-bookings", "edit-hours",
    "view-records", "write-notes", "export-records",
    "invite", "change-roles", "remove",
    "view-invoices"
  ],
  practitioner: ["view-schedule", "create-bookings", "move-bookings", "view-records", "write-notes"],
  "front-desk": ["view-schedule", "create-bookings", "move-bookings", "view-records", "invite"],
  billing: ["view-schedule", "view-invoices", "refunds", "manage-plan"]
}

const Message = UiSchema.TaggedEnum({
  Toggled: { role: Schema.String, perm: Schema.String },
  ToggledGroup: { role: Schema.String, group: Schema.String },
  Folded: { group: Schema.String },
  Cleared: { role: Schema.String },
  Duplicated: { role: Schema.String },
  Discarded: {},
  Saved: {}
})

const peopleLabel = (n: number) => (n === 0 ? "Nobody yet" : n === 1 ? "1 person" : `${n} people`)

/**
 * Arrow-key movement between the grid's checkboxes (the grid role): arrows
 * step a cell, Home and End jump along the row, with Ctrl the first or last
 * cell of the grid. The cell you leave stops being a tab stop.
 */
const GridKeys = Mount.make("RolesGridKeys", { args: {} }, (node: unknown, _args, changes) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLElement)) {
      yield* Stream.runDrain(changes)
      return Component.noop
    }
    const rows = () =>
      Array.from(node.querySelectorAll<HTMLElement>("tbody tr")).map((tr) => Array.from(tr.querySelectorAll<HTMLElement>("[data-cell]")))
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement) || target.getAttribute("data-cell") === null) return
      const grid = rows()
      const r = grid.findIndex((row) => row.includes(target))
      if (r < 0) return
      const c = grid[r]!.indexOf(target)
      const last = grid.length - 1
      const width = grid[r]!.length - 1
      let nr = r
      let nc = c
      switch (event.key) {
        case "ArrowRight": nc = Math.min(width, c + 1); break
        case "ArrowLeft": nc = Math.max(0, c - 1); break
        case "ArrowDown": nr = Math.min(last, r + 1); break
        case "ArrowUp": nr = Math.max(0, r - 1); break
        case "Home": nc = 0; if (event.ctrlKey) nr = 0; break
        case "End": nc = width; if (event.ctrlKey) nr = last; break
        default: return
      }
      event.preventDefault()
      const next = grid[nr]?.[nc]
      if (next === undefined || next === target) return
      target.tabIndex = -1
      next.tabIndex = 0
      next.focus()
    }
    node.addEventListener("keydown", onKey)
    yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener("keydown", onKey)))
    yield* Stream.runDrain(changes)
    return Component.noop
  })
)

export const RolesPermissions = Html.component({
  name: "RolesPermissionsBlock",
  model: Schema.Struct({
    roles: Schema.Array(RoleSchema),
    grants: Schema.Record(Schema.String, Schema.Array(Schema.String)),
    saved: Schema.Record(Schema.String, Schema.Array(Schema.String)),
    folded: Schema.Array(Schema.String),
    notice: Schema.String,
    nextId: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    roles: INITIAL_ROLES,
    grants: INITIAL_GRANTS,
    saved: INITIAL_GRANTS,
    folded: [],
    notice: "",
    nextId: 1
  }),
  update: {
    Toggled: ($, { role, perm }) => {
      if (role === OWNER) return $.model
      const has = ($.model.grants[role] ?? []).includes(perm)
      const next = has ? ($.model.grants[role] ?? []).filter((p) => p !== perm) : [...($.model.grants[role] ?? []), perm]
      return $.evolve({ grants: { ...$.model.grants, [role]: next }, notice: "" })
    },
    ToggledGroup: ($, { role, group }) => {
      if (role === OWNER) return $.model
      const ids = GROUPS.find((g) => g.id === group)?.perms.map((p) => p.id) ?? []
      const current = $.model.grants[role] ?? []
      const all = ids.every((id) => current.includes(id))
      const next = all ? current.filter((p) => !ids.includes(p)) : [...current, ...ids.filter((id) => !current.includes(id))]
      return $.evolve({ grants: { ...$.model.grants, [role]: next }, notice: "" })
    },
    Folded: ($, { group }) =>
      $.evolve({ folded: $.model.folded.includes(group) ? $.model.folded.filter((g) => g !== group) : [...$.model.folded, group] }),
    Cleared: ($, { role }) => {
      const name = $.model.roles.find((r) => r.id === role)?.name ?? "role"
      return $.evolve({ grants: { ...$.model.grants, [role]: [] }, notice: `All permissions cleared for ${name}.` })
    },
    Duplicated: ($, { role }) => {
      const index = $.model.roles.findIndex((r) => r.id === role)
      const source = $.model.roles[index]
      if (source === undefined) return $.model
      const copy = { id: `copy-${$.model.nextId}`, name: `${source.name} copy`, people: 0 }
      const roles = [...$.model.roles.slice(0, index + 1), copy, ...$.model.roles.slice(index + 1)]
      return $.evolve({
        roles,
        grants: { ...$.model.grants, [copy.id]: [...($.model.grants[role] ?? [])] },
        nextId: $.model.nextId + 1,
        notice: `${copy.name} added. It is not saved yet.`
      })
    },
    Discarded: ($) =>
      $.evolve({
        roles: $.model.roles.filter((r) => r.id in $.model.saved),
        grants: $.model.saved,
        notice: "Changes discarded."
      }),
    Saved: ($) => $.evolve({ saved: $.model.grants, notice: "Permissions saved." })
  },
  view: (h, model) => {
    const same = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) => a.length === b.length && a.every((x) => b.includes(x))
    const changedRoles = model.roles.filter((r) => !(r.id in model.saved) || !same(model.grants[r.id] ?? [], model.saved[r.id] ?? [])).length
    const unsaved = changedRoles > 0

    const box = (state: "on" | "mixed" | "off", locked: boolean) =>
      h.span
        .attr("aria-hidden", "true")
        .class(
          cn(
            "flex size-4 items-center justify-center rounded-[4px] border transition-colors duration-150",
            state === "off" && "border-muted-foreground/50 bg-transparent",
            state !== "off" && !locked && "border-primary bg-primary text-primary-foreground",
            state !== "off" && locked && "border-border bg-transparent text-foreground"
          )
        )
        .children(state === "on" ? Icon(h, Check, { className: "size-3" }) : state === "mixed" ? Icon(h, MinusIcon, { className: "size-3" }) : "")

    const cell = (
      key: string,
      label: string,
      state: "on" | "mixed" | "off",
      options: { readonly locked: boolean; readonly changed: boolean; readonly first: boolean },
      onClick: ReturnType<typeof Message.Toggled> | undefined
    ) =>
      h.td.key(key).attr("role", "gridcell").class("p-0 text-center").children(
        h.button
          .attr("type", "button")
          .attr("role", "checkbox")
          .attr("data-cell", key)
          .attr("aria-checked", state === "on" ? "true" : state === "mixed" ? "mixed" : "false")
          .attr("aria-disabled", options.locked ? "true" : undefined)
          .attr("aria-label", label)
          .attr("tabindex", options.first ? "0" : "-1")
          .class(
            cn(
              "relative inline-flex size-8 items-center justify-center rounded-md outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
              options.locked ? "cursor-not-allowed" : "cursor-pointer"
            )
          )
          .on("click", () => (options.locked ? undefined : onClick))
          .children(
            box(state, options.locked),
            options.changed ? h.span.attr("aria-hidden", "true").class("absolute right-1 top-1 size-1.5 rounded-full bg-orange-400") : ""
          )
      )

    const roleHead = (r: Role) =>
      h.th.key(r.id).attr("scope", "col").class("px-2 py-4 text-center font-normal align-top").children(
        h.div.class("flex flex-col items-center gap-1.5").children(
          r.id === OWNER
            ? h.span.class("flex items-center gap-1.5 px-2 py-1 text-sm font-semibold").children(
                Icon(h, LockIcon, { className: "size-3 text-muted-foreground" }),
                r.name
              )
            : DropdownMenu(h, {
                key: `menu-${r.id}`,
                align: "center",
                className: "w-48",
                trigger: h.button
                  .attr("type", "button")
                  .attr("aria-label", `${r.name} role options`)
                  .class(
                    "inline-flex max-w-[8.5rem] cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  )
                  .children(h.span.class("truncate").children(r.name), Icon(h, ChevronDown, { className: "size-3.5 shrink-0 text-muted-foreground" })),
                nodes: [
                  DropdownMenuItem({ value: "duplicate", onSelect: () => Message.Duplicated({ role: r.id }) }, "Duplicate role"),
                  DropdownMenuItem({ value: "clear", onSelect: () => Message.Cleared({ role: r.id }) }, "Clear all permissions")
                ]
              }),
          h.span.class("text-xs font-normal text-muted-foreground").children(peopleLabel(r.people))
        )
      )

    let firstCell = true
    const nextFirst = () => {
      const was = firstCell
      firstCell = false
      return was
    }

    const groupRows = GROUPS.flatMap((g) => {
      const open = !model.folded.includes(g.id)
      const groupRow = h.tr.key(`group-${g.id}`).class("border-b border-border").children(
        h.th.attr("scope", "row").class("p-0 text-left font-normal").children(
          h.button
            .attr("type", "button")
            .attr("aria-expanded", open ? "true" : "false")
            .attr("aria-label", `${g.name}, ${g.perms.length} permissions`)
            .class(
              "flex h-[41px] w-full cursor-pointer items-center gap-2 px-3 text-sm outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            )
            .on("click", Message.Folded({ group: g.id }))
            .children(
              Icon(h, ChevronDown, { className: cn("size-3.5 text-muted-foreground transition-transform duration-200", !open && "-rotate-90") }),
              h.span.class("font-semibold").children(g.name),
              h.span.class("text-muted-foreground").children(String(g.perms.length))
            )
        ),
        ...model.roles.map((r) => {
          const granted = g.perms.filter((p) => (model.grants[r.id] ?? []).includes(p.id)).length
          const state = granted === g.perms.length ? "on" : granted === 0 ? "off" : "mixed"
          return cell(
            `${g.id}|${r.id}`,
            `${g.name}, all ${g.perms.length} permissions, ${r.name}`,
            state,
            { locked: r.id === OWNER, changed: false, first: nextFirst() },
            Message.ToggledGroup({ role: r.id, group: g.id }) as never
          )
        })
      )
      const permRows = open
        ? g.perms.map((p) =>
            h.tr.key(`perm-${p.id}`).class("border-b border-border").children(
              h.th.attr("scope", "row").class("h-[41px] pl-10 pr-3 text-left text-sm font-normal").children(p.label),
              ...model.roles.map((r) => {
                const on = (model.grants[r.id] ?? []).includes(p.id)
                const was = r.id in model.saved ? (model.saved[r.id] ?? []).includes(p.id) : false
                return cell(
                  `${p.id}|${r.id}`,
                  `${p.label}, ${r.name}`,
                  on ? "on" : "off",
                  { locked: r.id === OWNER, changed: on !== was, first: false },
                  Message.Toggled({ role: r.id, perm: p.id }) as never
                )
              })
            )
          )
        : []
      return [groupRow, ...permRows]
    })

    const table = h.table
      .attr("role", "grid")
      .attr("aria-labelledby", "roles-permissions-title")
      .class("w-full min-w-[40rem] border-collapse")
      .onMount(GridKeys({}))
      .children(
        h.thead.children(
          h.tr.class("border-b border-border").children(
            h.th.attr("scope", "col").class("w-[26%] px-3 py-4 text-left align-top text-xs font-normal text-muted-foreground").children(h.span.class("block pt-1.5").children("Permission")),
            ...model.roles.map(roleHead)
          )
        ),
        h.tbody.children(groupRows)
      )

    const avatars = h.div
      .attr("aria-hidden", "true")
      .class("flex items-center")
      .children(
        ...TEAM.slice(0, 5).map((t, i) =>
          h.span.key(t.id).class(cn("flex rounded-full ring-2 ring-card", i > 0 && "-ml-2")).children(
            PersonAvatar(h, { initials: initialsOf(t.name), hue: hueAt(i), className: "size-7 text-[10px]" })
          )
        ),
        h.span.class("ml-1 text-xs text-muted-foreground").children("+8")
      )

    const totalPeople = model.roles.reduce((n, r) => n + r.people, 0)

    return h.section
      .attr("aria-labelledby", "roles-permissions-title")
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .children(
        h.header.class("flex items-start justify-between gap-6 border-b border-border px-5 py-4").children(
          h.div.children(
            h.h2.attr("id", "roles-permissions-title").class("text-base font-semibold").children("Roles and permissions"),
            h.p.class("text-sm text-muted-foreground").children(`Harbour Street, ${totalPeople} members across ${model.roles.length} roles`)
          ),
          avatars
        ),
        h.div.class("overflow-x-auto").children(table),
        unsaved
          ? h.div
              .key("bar")
              .attr("role", "group")
              .attr("aria-label", "Unsaved changes")
              .class("sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-5 py-3")
              .children(
                h.p.class("text-sm").children(
                  h.span.class("font-medium").children(RollingNumber(h, { key: "changes", text: String(changedRoles) })),
                  changedRoles === 1 ? " unsaved change" : " unsaved changes"
                ),
                h.div.class("flex items-center gap-2").children(
                  Button(h, { variant: "outline", className: "font-semibold" }).on("click", Message.Discarded()).children("Discard"),
                  Button(h, { className: "font-semibold" }).on("click", Message.Saved()).children("Save changes")
                )
              )
          : "",
        h.p
          .attr("aria-live", "polite")
          .class(cn(model.notice !== "" && !unsaved ? "flex items-center gap-2 border-t border-border px-5 py-3 text-sm" : "sr-only"))
          .children(
            model.notice !== "" && !unsaved && model.notice === "Permissions saved." ? Icon(h, CircleCheckIcon, { className: "size-4 text-success" }) : "",
            model.notice
          )
      )
  }
})

// Searchable settings: search the workspace settings from the header and jump
// straight to the row you need. Uses CommandDialog (ui/command) for the search.
import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { CommandDialog } from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup } from "@/components/ui/toggle-group"
import { Icon, Search } from "@/lib/icons"
import { cn } from "@/lib/utils"

type Control =
  | { readonly kind: "text" }
  | { readonly kind: "select"; readonly options: ReadonlyArray<string> }
  | { readonly kind: "segment"; readonly options: ReadonlyArray<string> }
  | { readonly kind: "switch" }

interface Setting {
  readonly id: string
  readonly section: string
  readonly title: string
  readonly hint: string
  readonly control: Control
  readonly initial: string
}

const SECTIONS = [
  { id: "general", label: "General" },
  { id: "booking", label: "Booking" },
  { id: "reminders", label: "Reminders" },
  { id: "team", label: "Team" }
] as const

const SETTINGS: ReadonlyArray<Setting> = [
  { id: "name", section: "general", title: "Workspace name", hint: "Shown at the top of every booking page.", control: { kind: "text" }, initial: "Fernhill Physio Group" },
  { id: "clinic", section: "general", title: "Main clinic", hint: "New practitioners start here.", control: { kind: "select", options: ["Harbour Street", "Mill Lane", "Fernhill Park"] }, initial: "Harbour Street" },
  { id: "week", section: "general", title: "Week starts on", hint: "The first column of every calendar.", control: { kind: "segment", options: ["Monday", "Sunday"] }, initial: "Monday" },
  { id: "online", section: "booking", title: "Online booking", hint: "Patients can book from your public page.", control: { kind: "switch" }, initial: "1" },
  { id: "window", section: "booking", title: "Booking window", hint: "How far ahead patients can book.", control: { kind: "select", options: ["2 weeks", "4 weeks", "6 weeks", "8 weeks", "12 weeks"] }, initial: "6 weeks" },
  { id: "notice", section: "booking", title: "Minimum notice", hint: "The latest a patient can book before a visit.", control: { kind: "segment", options: ["1 hour", "4 hours", "1 day"] }, initial: "4 hours" },
  { id: "gap", section: "booking", title: "Gap between visits", hint: "Minutes kept free to reset the room.", control: { kind: "text" }, initial: "10" },
  { id: "first", section: "reminders", title: "First reminder", hint: "When patients get their first reminder.", control: { kind: "segment", options: ["24 h", "48 h", "72 h"] }, initial: "48 h" },
  { id: "channel", section: "reminders", title: "Reminder channel", hint: "Texts reach more patients than email.", control: { kind: "select", options: ["Text message", "Email", "Text and email"] }, initial: "Text message" },
  { id: "sender", section: "reminders", title: "Sender name", hint: "Up to 11 letters, as phones allow.", control: { kind: "text" }, initial: "Fernhill" },
  { id: "noshow", section: "reminders", title: "No-show follow-up", hint: "Send a rebooking link after a missed visit.", control: { kind: "switch" }, initial: "0" },
  { id: "role", section: "team", title: "Role for new members", hint: "You can change it per person later.", control: { kind: "select", options: ["Practitioner", "Front desk", "Billing", "Admin"] }, initial: "Practitioner" },
  { id: "domain", section: "team", title: "Approved email domain", hint: "Anyone with this domain can join.", control: { kind: "text" }, initial: "fernhillphysio.com" },
  { id: "rooms", section: "team", title: "Who can edit rooms", hint: "Rooms set which visits fit where.", control: { kind: "segment", options: ["Admins", "Everyone"] }, initial: "Admins" }
]

const sectionLabel = (id: string) => SECTIONS.find((s) => s.id === id)?.label ?? id

const Message = UiSchema.TaggedEnum({
  SetValue: { id: Schema.String, value: Schema.String },
  SetOpen: { open: Schema.Boolean },
  Jumped: { target: Schema.String },
  Spied: { section: Schema.String }
})

/** "/" opens the search from anywhere on the page unless a field has focus. */
const SlashOpens = Mount.makeStream("SettingsCommandSlash", { args: {} }, (node: unknown) =>
  Stream.callback<typeof Message.Type>((queue) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return
      const onKey = (event: KeyboardEvent) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return
        if (event.key !== "/") return
        const t = event.target
        if (t instanceof HTMLElement && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return
        event.preventDefault()
        Queue.offerUnsafe(queue, Message.SetOpen({ open: true }))
      }
      document.addEventListener("keydown", onKey)
      yield* Effect.addFinalizer(() => Effect.sync(() => document.removeEventListener("keydown", onKey)))
    })
  )
)

/** The nav follows the scrolling pane: the last section whose top has passed. */
const ScrollSpy = Mount.makeStream("SettingsCommandSpy", { args: {} }, (node: unknown) =>
  Stream.callback<typeof Message.Type>((queue) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return
      let last = ""
      const onScroll = () => {
        const sections = [...node.querySelectorAll<HTMLElement>("[data-section]")]
        let active = sections[0]?.dataset.section ?? ""
        const atEnd = node.scrollTop + node.clientHeight >= node.scrollHeight - 2
        if (atEnd) active = sections[sections.length - 1]?.dataset.section ?? active
        else for (const s of sections) if (s.offsetTop - 24 <= node.scrollTop) active = s.dataset.section ?? active
        if (active !== last) {
          last = active
          Queue.offerUnsafe(queue, Message.Spied({ section: active }))
        }
      }
      node.addEventListener("scroll", onScroll, { passive: true })
      yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener("scroll", onScroll)))
    })
  )
)

/**
 * Scrolls the pane to a section or a row, puts focus in the row's control and
 * flashes the row. Runs when `nonce` changes.
 */
const Jumper = Mount.make(
  "SettingsCommandJump",
  { args: { nonce: Schema.Number, target: Schema.String } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce, target }) =>
      Effect.sync(() => {
        if (nonce === 0 || !(node instanceof HTMLElement)) return
        const section = target.startsWith("section:")
        const el = node.querySelector<HTMLElement>(section ? `[data-section="${target.slice(8)}"]` : `[data-setting="${target}"]`)
        if (!el) return
        const pane = node.querySelector<HTMLElement>("[data-pane]")
        pane?.scrollTo({ top: Math.max(0, el.offsetTop - (section ? 8 : 16)) })
        if (section) return
        const control = el.querySelector<HTMLElement>("input, [role=combobox], [role=switch], [role=radio][aria-checked=true], button")
        // The dialog hands focus back to its opener as it closes; focus the control after that.
        let frames = 0
        const focusWhenClosed = () => {
          if (document.querySelector("[role=dialog]") && frames++ < 90) return void requestAnimationFrame(focusWhenClosed)
          requestAnimationFrame(() => control?.focus({ preventScroll: true }))
        }
        requestAnimationFrame(focusWhenClosed)
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          el.animate(
            [
              { backgroundColor: "color-mix(in oklch, var(--primary) 22%, transparent)" },
              { backgroundColor: "color-mix(in oklch, var(--primary) 0%, transparent)" }
            ],
            { duration: 1800, easing: "ease-out" }
          )
        }
      })
    ).pipe(Effect.as(Component.noop))
)

export const SettingsCommand = Html.component({
  name: "SettingsCommandBlock",
  model: Schema.Struct({
    values: Schema.Record(Schema.String, Schema.String),
    open: Schema.Boolean,
    section: Schema.String,
    nonce: Schema.Number,
    target: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    values: Object.fromEntries(SETTINGS.map((s) => [s.id, s.initial])),
    open: false,
    section: "general",
    nonce: 0,
    target: ""
  }),
  update: {
    SetValue: ($, { id, value }) => $.evolve({ values: { ...$.model.values, [id]: value } }),
    SetOpen: ($, { open }) => $.evolve({ open }),
    Jumped: ($, { target }) => {
      const section = target.startsWith("section:") ? target.slice(8) : (SETTINGS.find((s) => s.id === target)?.section ?? $.model.section)
      return $.evolve({ section, target, nonce: $.model.nonce + 1, open: false })
    },
    Spied: ($, { section }) => $.evolve({ section })
  },
  view: (h, model) => {
    const v = (id: string) => model.values[id] ?? ""

    const control = (s: Setting) => {
      const c = s.control
      const label = s.title
      switch (c.kind) {
        case "text":
          return Input(h, { className: "w-56 text-base" })
            .attr("type", "text")
            .attr("aria-label", label)
            .attr("aria-describedby", `sc-${s.id}-hint`)
            .value(v(s.id))
            .on("input", ({ value }) => Message.SetValue({ id: s.id, value }))
        case "select":
          return Select(h, {
            key: `sc-${s.id}`,
            value: v(s.id),
            onValueChange: (value) => Message.SetValue({ id: s.id, value }),
            items: c.options.map((o) => ({ value: o, label: o })),
            view: (sel) => [
              sel.trigger({ className: "w-56", attrs: { "aria-label": label } }, sel.value()),
              sel.content({}, ...c.options.map((o) => sel.item({ value: o })))
            ]
          })
        case "segment":
          return ToggleGroup(h, {
            key: `sc-${s.id}`,
            type: "single",
            value: v(s.id),
            onValueChange: (value) => (value === "" || Array.isArray(value) ? undefined : Message.SetValue({ id: s.id, value })),
            className: "rounded-full border-0 bg-transparent [&_button>div]:rounded-full",
            attrs: { "aria-label": label },
            view: (g) =>
              g.root().children(c.options.map((o) => g.item(o, { className: "min-h-9 rounded-full px-4 py-2 text-sm" }).children(o)))
          })
        case "switch":
          return Switch(h, {
            key: `sc-${s.id}`,
            id: `sc-${s.id}`,
            checked: v(s.id) === "1",
            onCheckedChange: (on) => Message.SetValue({ id: s.id, value: on ? "1" : "0" }),
            attrs: { "aria-label": label, "aria-describedby": `sc-${s.id}-hint` }
          })
      }
    }

    const row = (s: Setting) =>
      h.div
        .key(s.id)
        .attr("data-setting", s.id)
        .class("-mx-3 flex items-center justify-between gap-6 rounded-xl px-3 py-3")
        .children(
          h.div.class("min-w-0").children(
            h.p.class("text-sm font-medium").children(s.title),
            h.p.attr("id", `sc-${s.id}-hint`).class("text-xs text-muted-foreground").children(s.hint)
          ),
          h.div.class("flex shrink-0 justify-end").children(control(s))
        )

    const nav = h.nav.attr("aria-label", "Settings sections").class("flex w-[12.5rem] shrink-0 flex-col gap-1 border-r border-border p-3").children(
      SECTIONS.map((s) =>
        h.button
          .key(s.id)
          .attr("type", "button")
          .attr("aria-current", model.section === s.id ? "true" : undefined)
          .class(
            cn(
              "h-9 w-full cursor-pointer rounded-lg px-3 text-left text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              model.section === s.id ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )
          )
          .on("click", Message.Jumped({ target: `section:${s.id}` }))
          .children(s.label)
      )
    )

    const pane = h.div
      .attr("data-pane", "")
      .attr("tabindex", "-1")
      .class("relative h-[28rem] min-w-0 flex-1 overflow-y-auto px-7 pb-24 pt-5")
      .onMount(ScrollSpy({}))
      .children(
        SECTIONS.map((sec) =>
          h.section
            .key(sec.id)
            .attr("data-section", sec.id)
            .attr("aria-labelledby", `sc-sec-${sec.id}`)
            .class("mb-4")
            .children(
              h.h3.attr("id", `sc-sec-${sec.id}`).class("py-2 text-sm font-semibold").children(sec.label),
              SETTINGS.filter((s) => s.section === sec.id).map(row)
            )
        )
      )

    return h.section
      .class("w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "settings-command-title")
      .onMount(SlashOpens({}))
      .children(
        h.header.class("flex items-center justify-between gap-4 border-b border-border px-5 py-4").children(
          h.div.children(
            h.h2.attr("id", "settings-command-title").class("text-base font-semibold").children("Workspace settings"),
            h.p.class("text-sm text-muted-foreground").children("Fernhill Physio Group, 3 clinics")
          ),
          h.button
            .attr("type", "button")
            .attr("aria-label", "Search settings")
            .attr("aria-haspopup", "dialog")
            .attr("aria-keyshortcuts", "/")
            .class(
              "flex h-10 w-64 cursor-pointer items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
            )
            .on("click", Message.SetOpen({ open: true }))
            .children(
              Icon(h, Search, { className: "size-4" }),
              h.span.class("flex-1 text-left").children("Search settings"),
              h.kbd.class("rounded-md border border-border bg-muted px-2 py-0.5 text-xs").children("/")
            )
        ),
        h.div.class("flex").onMount(Jumper({ nonce: model.nonce, target: model.target })).children(nav, pane),
        CommandDialog(h, {
          key: "settings-command-dialog",
          open: model.open,
          onOpenChange: (open) => Message.SetOpen({ open }),
          view: (c) => [
            c.input({ placeholder: "Search settings" }),
            c.list(
              {},
              c.empty({}, "No settings match."),
              ...SETTINGS.map((s) =>
                c.item(
                  {
                    value: `${s.title} ${s.hint} ${sectionLabel(s.section)}`,
                    onSelect: () => Message.Jumped({ target: s.id })
                  },
                  h.span.class("flex min-w-0 flex-1 flex-col").children(
                    h.span.class("text-sm font-medium").children(s.title),
                    h.span.class("text-xs text-muted-foreground").children(s.hint)
                  ),
                  h.span.class("ml-4 text-xs text-muted-foreground").children(sectionLabel(s.section))
                )
              )
            )
          ]
        })
      )
  }
})

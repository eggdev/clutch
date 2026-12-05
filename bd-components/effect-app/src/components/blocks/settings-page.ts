// Account settings: move between profile, notification, security and billing
// settings, edit fields, and save every pending change at once.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs } from "@/components/ui/tabs"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { BellIcon, CircleCheckIcon, CreditCardIcon, HUES, ShieldCheckIcon, UserIcon, initialsOf } from "./_account"

type Values = Readonly<Record<string, string>>

const INITIAL: Values = {
  name: "Amara Osei",
  role: "Practice manager",
  email: "amara@harbourstreet.clinic",
  tz: "london",
  photo: "0",
  bookings: "1",
  cancellations: "1",
  agenda: "0",
  news: "0",
  alerts: "1",
  lock: "0",
  billName: "Harbour Street Physio Ltd",
  billEmail: "accounts@harbourstreet.clinic"
}

const ZONES = [
  { value: "london", label: "London (GMT)" },
  { value: "dublin", label: "Dublin (GMT)" },
  { value: "lisbon", label: "Lisbon (WET)" },
  { value: "amsterdam", label: "Amsterdam (CET)" },
  { value: "toronto", label: "Toronto (EST)" }
] as const

const SECTIONS = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "notifications", label: "Notifications", icon: BellIcon },
  { id: "security", label: "Security", icon: ShieldCheckIcon },
  { id: "billing", label: "Billing", icon: CreditCardIcon }
] as const

const NOTIFICATIONS = [
  { key: "bookings", title: "New bookings", hint: "An email each time a patient books with you." },
  { key: "cancellations", title: "Cancellations", hint: "An email when a visit is cancelled or moved." },
  { key: "agenda", title: "Daily agenda", hint: "Tomorrow's visits, sent at 6 pm." },
  { key: "news", title: "Product news", hint: "A short note when Fernhill adds something new." }
] as const

const SECURITY = [
  { key: "alerts", title: "Sign-in alerts", hint: "An email when your account signs in from a new device." },
  { key: "lock", title: "Lock after 10 minutes", hint: "Ask for your password again after 10 idle minutes." }
] as const

const Message = UiSchema.TaggedEnum({
  SelectedSection: { id: Schema.String },
  Typed: { key: Schema.String, value: Schema.String },
  Toggled: { key: Schema.String, on: Schema.Boolean },
  ChangedPhoto: {},
  RemovedPhoto: {},
  Discarded: {},
  Saved: {}
})

/** Ctrl+S or Cmd+S saves while focus is anywhere inside the block. */
const SaveShortcut = Mount.makeStream("SettingsPageSave", { args: {} }, (node: unknown) =>
  Stream.callback<typeof Message.Type>((queue) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return
      const onKey = (event: KeyboardEvent) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault()
          Queue.offerUnsafe(queue, Message.Saved())
        }
      }
      node.addEventListener("keydown", onKey)
      yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener("keydown", onKey)))
    })
  )
)

const changedKeys = (saved: Values, draft: Values) => Object.keys(INITIAL).filter((k) => saved[k] !== draft[k])

export const SettingsPage = Html.component({
  name: "SettingsPageBlock",
  model: Schema.Struct({
    section: Schema.String,
    saved: Schema.Record(Schema.String, Schema.String),
    draft: Schema.Record(Schema.String, Schema.String),
    notice: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ section: "profile", saved: INITIAL, draft: INITIAL, notice: null }),
  update: {
    SelectedSection: ($, { id }) => $.evolve({ section: id }),
    Typed: ($, { key, value }) => $.evolve({ draft: { ...$.model.draft, [key]: value }, notice: null }),
    Toggled: ($, { key, on }) => $.evolve({ draft: { ...$.model.draft, [key]: on ? "1" : "0" }, notice: null }),
    ChangedPhoto: ($) => {
      const current = $.model.draft.photo ?? "0"
      const next = current === "none" ? 0 : (Number(current) + 1) % HUES.length
      return $.evolve({ draft: { ...$.model.draft, photo: String(next) }, notice: null })
    },
    RemovedPhoto: ($) => $.evolve({ draft: { ...$.model.draft, photo: "none" }, notice: null }),
    Discarded: ($) => $.evolve({ draft: $.model.saved, notice: null }),
    Saved: ($) => {
      const n = changedKeys($.model.saved, $.model.draft).length
      if (n === 0) return $.model
      return $.evolve({ saved: $.model.draft, notice: `${n} ${n === 1 ? "change" : "changes"} saved.` })
    }
  },
  view: (h, model) => {
    const v = (key: string) => model.draft[key] ?? ""
    const pending = changedKeys(model.saved, model.draft).length
    const photo = v("photo")
    const hasPhoto = photo !== "none"

    const field = (key: string, label: string, hint?: string, extra: Record<string, string> = {}) => {
      const id = `settings-page-${key}`
      return h.div.key(`field-${key}`).class("flex min-w-0 flex-col gap-1.5").children(
        h.label.attr("for", id).class("text-sm font-medium").children(label),
        Input(h, { className: "text-base" })
          .attr("id", id)
          .attr("type", "text")
          .attrs(extra)
          .value(v(key))
          .on("input", ({ value }) => Message.Typed({ key, value })),
        hint === undefined ? "" : h.p.class("text-xs text-muted-foreground").children(hint)
      )
    }

    const heading = (title: string, blurb: string) =>
      h.div.children(h.h3.class("text-lg font-semibold").children(title), h.p.class("text-sm text-muted-foreground").children(blurb))

    const switchRows = (rows: ReadonlyArray<{ readonly key: string; readonly title: string; readonly hint: string }>) =>
      h.ul.class("flex flex-col gap-5").children(
        rows.map((row) =>
          h.li.key(row.key).class("flex items-center justify-between gap-4").children(
            h.span.class("flex min-w-0 flex-col gap-0.5").children(
              h.label.attr("for", `settings-page-${row.key}`).class("cursor-pointer text-sm font-medium").children(row.title),
              h.span.attr("id", `settings-page-${row.key}-hint`).class("text-xs text-muted-foreground").children(row.hint)
            ),
            Switch(h, {
              key: `settings-page-${row.key}`,
              id: `settings-page-${row.key}`,
              checked: v(row.key) === "1",
              onCheckedChange: (on) => Message.Toggled({ key: row.key, on }),
              attrs: { "aria-describedby": `settings-page-${row.key}-hint` }
            })
          )
        )
      )

    const profile = h.div.class("flex flex-col gap-6").children(
      heading("Your profile", "Patients see your name and photo on booking pages and reminders."),
      h.div.class("flex flex-col gap-6").children(
        h.div.class("flex flex-wrap items-center gap-4").children(
          hasPhoto
            ? h.span
                .key("photo-set")
                .attr("aria-hidden", "true")
                .class(
                  cn(
                    "flex size-16 shrink-0 items-center justify-center rounded-full text-xl font-semibold text-white motion-safe:transition-colors",
                    HUES[Number(photo) % HUES.length]
                  )
                )
                .children(initialsOf(v("name")))
            : h.span
                .key("photo-none")
                .attr("aria-hidden", "true")
                .class("flex size-16 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-muted-foreground")
                .children(Icon(h, UserIcon, { className: "size-5" })),
          h.div.class("flex flex-col gap-2").children(
            h.p.class("text-sm text-muted-foreground").children(hasPhoto ? "Square photos work best." : "No photo. Patients see your initials."),
            h.div.class("flex gap-2").children(
              Button(h, { variant: "outline", size: "sm", className: "text-sm font-semibold" }).on("click", Message.ChangedPhoto()).children("Change photo"),
              Button(h, { variant: "ghost", size: "sm", disabled: !hasPhoto, className: "text-sm font-semibold text-foreground" })
                .on("click", Message.RemovedPhoto())
                .children("Remove")
            )
          )
        ),
        h.div.class("grid gap-4 @lg:grid-cols-2").children(
          field("name", "Full name", undefined, { autocomplete: "name" }),
          field("role", "Role", undefined, { autocomplete: "organization-title" }),
          field("email", "Email", "Reminders and receipts come from this address.", { autocomplete: "email", type: "email" }),
          h.div.key("field-tz").class("flex min-w-0 flex-col gap-1.5").children(
            h.label.attr("for", "settings-page-tz").class("text-sm font-medium").children("Time zone"),
            Select(h, {
              key: "settings-page-tz",
              value: v("tz"),
              onValueChange: (value) => Message.Typed({ key: "tz", value }),
              items: ZONES,
              view: (s) => [
                s.trigger({ className: "w-full", attrs: { id: "settings-page-tz" } }, s.value()),
                s.content({}, ...ZONES.map((z) => s.item({ value: z.value })))
              ]
            }),
            h.p.class("text-xs text-muted-foreground").children("Your booking hours follow this zone.")
          )
        )
      )
    )

    const body = (id: string) => {
      switch (id) {
        case "notifications":
          return [
            heading("Notifications", "Choose which events reach your inbox. Urgent changes always do."),
            switchRows(NOTIFICATIONS)
          ]
        case "security":
          return [heading("Security", "Keep your account safe on shared front-desk computers."), switchRows(SECURITY)]
        case "billing":
          return [
            heading("Billing details", "These details print on every invoice Fernhill sends you."),
            h.div.class("grid gap-4 @lg:grid-cols-2").children(
              field("billName", "Name on invoices"),
              field("billEmail", "Send invoices to", "Your clinic plan renews on Dec 1.", { type: "email" })
            )
          ]
        default:
          return [profile]
      }
    }

    const saveBar =
      pending > 0
        ? h.div
            .key("save-bar")
            .attr("role", "group")
            .attr("aria-label", "Unsaved changes")
            .class(
              "sticky bottom-3 z-10 mx-auto flex w-full max-w-lg flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-popover px-4 py-2.5 text-popover-foreground shadow-lg backdrop-blur-md"
            )
            .children(
              h.p.class("text-sm").children(
                h.span.class("font-medium").children(RollingNumber(h, { key: "pending", text: String(pending) })),
                pending === 1 ? " unsaved change" : " unsaved changes"
              ),
              h.div.class("flex items-center gap-2").children(
                Button(h, { variant: "ghost", size: "sm", className: "text-sm font-semibold text-foreground" }).on("click", Message.Discarded()).children("Discard"),
                Button(h, { size: "sm" }).attr("aria-keyshortcuts", "Control+S Meta+S").on("click", Message.Saved()).children("Save")
              )
            )
        : model.notice === null
          ? ""
          : h.p
              .key("saved")
              .class(
                "sticky bottom-3 z-10 mx-auto flex w-fit items-center gap-2 rounded-xl border border-border bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-lg"
              )
              .children(Icon(h, CircleCheckIcon, { className: "size-4 text-success" }), model.notice)

    return h.section
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "settings-page-title")
      .onMount(SaveShortcut({}))
      .children(
        h.header.class("border-b border-border px-5 py-4").children(
          h.h2.attr("id", "settings-page-title").class("text-base font-semibold").children("Account settings"),
          h.p.class("text-sm text-muted-foreground").children("Harbour Street Physio, on Fernhill")
        ),
        Tabs(h, {
          key: "settings-page-tabs",
          value: model.section,
          onValueChange: (id) => Message.SelectedSection({ id }),
          tabs: SECTIONS.map((s) => s.id),
          orientation: "vertical",
          view: (t) =>
            t.root({ className: "grid grid-cols-1 @2xl:grid-cols-[13rem_1fr]" }).children(
              h.div.class("min-w-0 border-b border-border @2xl:border-r @2xl:border-b-0").children(
                t
                  .list({
                    className:
                      "scrollbar-none flex h-auto w-full gap-1 overflow-x-auto rounded-none bg-transparent p-3 @2xl:flex-col @2xl:items-stretch @2xl:justify-start @2xl:overflow-visible"
                  })
                  .children(
                    SECTIONS.map((s) =>
                      t
                        .trigger(s.id, {
                          className:
                            "h-9 w-full justify-start gap-2 rounded-lg px-4 py-2 font-semibold text-muted-foreground data-[state=active]:text-foreground [&>div]:rounded-lg [&>div]:bg-muted [&>div]:shadow-none"
                        })
                        .children(h.span.class("flex items-center gap-2").children(Icon(h, s.icon, { className: "size-4" }), s.label))
                    )
                  )
              ),
              h.div.class("relative flex min-h-128 min-w-0 flex-col").children(
                SECTIONS.map((s) =>
                  t
                    .content(s.id, { className: "mt-0 flex flex-1 flex-col gap-6 p-5 outline-none @2xl:p-6" })
                    ?.key(`panel-${s.id}`)
                    .children(body(s.id))
                ),
                h.div.class("px-5 pb-1").children(saveBar),
                h.p.attr("role", "status").class("sr-only").children(model.notice ?? "")
              )
            )
        })
      )
  }
})

// Profile page: a practitioner's profile with a banner, stats, an activity
// feed and starrable projects, and an Edit profile side sheet.
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Timer } from "@/components/ui/_motion-small-b"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetFooter, SheetHeader } from "@/components/ui/sheet"
import { Tabs } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Icon, Star } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { CalendarDaysIcon, GlobeIcon, MapPinIcon, PencilIcon, PersonAvatar, Share2Icon } from "./_account"

const SITE = "fernhill.clinic/amara"

const FIELDS = [
  { id: "name", label: "Name" },
  { id: "role", label: "Role" },
  { id: "bio", label: "Bio" },
  { id: "place", label: "Where you work" },
  { id: "site", label: "Website" }
] as const

const INITIAL: Record<string, string> = {
  name: "Amara Okafor",
  role: "Clinic lead and physiotherapist",
  bio: "Twelve years of knee and hip rehab. I run the Monday case review and look after new graduates in their first year at Harbour Street.",
  place: "Harbour Street, Bristol",
  site: SITE
}

const STATS = [
  { id: "visits", label: "Visits this year", value: 1284, text: "1,284" },
  { id: "patients", label: "Patients", value: 312, text: "312" },
  { id: "years", label: "Years at Fernhill", value: 5, text: "5" }
] as const

const ACTIVITY = [
  { dot: "bg-blue-400", text: "Signed off the new knee rehab plan for Mill Lane and Harbour Street.", when: "Today, 09:12" },
  { dot: "bg-green-400", text: "Led the Monday case review: four patients, two plans changed.", when: "Yesterday" },
  { dot: "bg-orange-400", text: "Opened two Saturday morning slots for post-surgery checks.", when: "Nov 6" },
  { dot: "bg-violet-400", text: "Welcomed Luca Bianchi to the evening clinic.", when: "Nov 3" }
] as const

const PROJECTS = [
  { id: "knee", dot: "bg-blue-400", title: "Knee rehab protocol", stars: 18, text: "Six-week plan after a knee replacement, shared across three clinics." },
  { id: "saturday", dot: "bg-green-400", title: "Saturday clinic pilot", stars: 11, text: "Two extra mornings a month for patients who work weekdays." },
  { id: "mentoring", dot: "bg-orange-400", title: "Graduate mentoring", stars: 7, text: "A first-year plan for newly qualified physiotherapists." },
  { id: "triage", dot: "bg-violet-400", title: "Waiting list triage", stars: 23, text: "Sorting referrals by urgency before the first visit." }
] as const

const Message = UiSchema.TaggedEnum({
  SelectedTab: { value: Schema.String },
  Starred: { id: Schema.String },
  Shared: {},
  StatsReady: {},
  SetOpen: { open: Schema.Boolean },
  Edited: { field: Schema.String, value: Schema.String },
  SavedProfile: {},
  Cancelled: {}
})

/** Copies the profile link to the clipboard each time `nonce` changes. */
const LinkCopier = Mount.make(
  "ProfileLinkCopy",
  { args: { nonce: Schema.Number } },
  (_node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ nonce }) =>
      Effect.promise(async () => {
        if (nonce === 0) return
        try {
          await navigator.clipboard.writeText(`https://${SITE}`)
        } catch {
          // The browser can refuse clipboard access; the notice still names the link.
        }
      })
    ).pipe(Effect.as(Component.noop))
)

/** Focuses and selects the field it is mounted on, as the sheet opens. */
const FocusSelect = Mount.make("ProfileFocusName", { args: {} }, (node: unknown, _args, changes) =>
  Effect.gen(function*() {
    if (node instanceof HTMLInputElement) {
      requestAnimationFrame(() => {
        node.focus()
        node.select()
      })
    }
    yield* Stream.runDrain(changes)
    return Component.noop
  })
)

export const ProfilePage = Html.component({
  name: "ProfilePageBlock",
  model: Schema.Struct({
    profile: Schema.Record(Schema.String, Schema.String),
    draft: Schema.Record(Schema.String, Schema.String),
    open: Schema.Boolean,
    tab: Schema.String,
    starred: Schema.Array(Schema.String),
    statsReady: Schema.Boolean,
    shareNonce: Schema.Number,
    invalid: Schema.Boolean,
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    profile: INITIAL,
    draft: INITIAL,
    open: false,
    tab: "activity",
    starred: ["saturday"],
    statsReady: false,
    shareNonce: 0,
    invalid: false,
    notice: ""
  }),
  update: {
    SelectedTab: ($, { value }) => $.evolve({ tab: value }),
    Starred: ($, { id }) => {
      const on = $.model.starred.includes(id)
      const title = PROJECTS.find((p) => p.id === id)?.title ?? "project"
      return $.evolve({
        starred: on ? $.model.starred.filter((s) => s !== id) : [...$.model.starred, id],
        notice: `${on ? "Unstarred" : "Starred"} ${title}.`
      })
    },
    Shared: ($) => $.evolve({ shareNonce: $.model.shareNonce + 1, notice: `Share this link: https://${SITE}` }),
    StatsReady: ($) => $.evolve({ statsReady: true }),
    SetOpen: ($, { open }) =>
      open ? $.evolve({ open: true, draft: $.model.profile, invalid: false }) : $.evolve({ open: false, draft: $.model.profile, invalid: false }),
    Edited: ($, { field, value }) => $.evolve({ draft: { ...$.model.draft, [field]: value }, invalid: field === "name" ? false : $.model.invalid }),
    SavedProfile: ($) => {
      if ($.model.draft.name?.trim() === "") return $.evolve({ invalid: true })
      const trimmed = Object.fromEntries(FIELDS.map((f) => [f.id, ($.model.draft[f.id] ?? "").trim()]))
      const changed = FIELDS.filter((f) => trimmed[f.id] !== $.model.profile[f.id]).length
      return $.evolve({
        profile: trimmed,
        draft: trimmed,
        open: false,
        invalid: false,
        notice: changed === 0 ? "No changes to save." : `Profile saved. ${changed} ${changed === 1 ? "field" : "fields"} changed.`
      })
    },
    Cancelled: ($) => $.evolve({ open: false, draft: $.model.profile, invalid: false })
  },
  view: (h, model) => {
    const profile = model.profile
    const name = profile.name ?? ""
    const initials = name
      .split(/\s+/)
      .filter((w) => w !== "")
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("")
    const site = profile.site ?? ""
    const href = /^https?:\/\//.test(site) ? site : `https://${site}`

    const banner = h.svg
      .attr("viewBox", "0 0 640 160")
      .attr("preserveAspectRatio", "xMidYMid slice")
      .attr("aria-hidden", "true")
      .attr("class", "h-28 w-full @md:h-36")
      .children(
        h.rect.attr("width", "640").attr("height", "160").attr("class", "fill-blue-400/20"),
        h.circle.attr("cx", "470").attr("cy", "70").attr("r", "34").attr("class", "fill-red-400/60"),
        h.path.attr("d", "M0 110C90 70 180 80 270 105S450 140 640 95V160H0Z").attr("class", "fill-violet-400/45"),
        h.path.attr("d", "M0 130C120 100 230 115 330 132S520 150 640 120V160H0Z").attr("class", "fill-green-400/60"),
        h.path.attr("d", "M0 150C140 132 260 140 380 152S560 160 640 146V160H0Z").attr("class", "fill-violet-400/50"),
        h.path
          .attr("d", "M96 130c10-22 22-38 40-50M118 132c4-16 12-30 26-40")
          .attr("class", "stroke-green-400")
          .attr("stroke-width", "3")
          .attr("fill", "none")
          .attr("stroke-linecap", "round")
      )

    const stat = (s: (typeof STATS)[number]) =>
      h.div.key(s.id).class("flex flex-col gap-1 border-border px-4 py-3 not-first:border-t @md:not-first:border-t-0 @md:not-first:border-l").children(
        h.dt.class("text-xs text-muted-foreground").children(s.label),
        h.dd.class("text-lg font-semibold").children(
          RollingNumber(h, { key: `stat-${s.id}`, text: model.statsReady ? s.text : s.text.replace(/\d/g, "0") })
        )
      )

    const activity = h.ol.class("flex flex-col gap-4 py-4").children(
      ACTIVITY.map((a) =>
        h.li.key(a.text).class("flex items-start gap-3").children(
          h.span.attr("aria-hidden", "true").class(cn("mt-1.5 size-2 shrink-0 rounded-full", a.dot)),
          h.div.children(h.p.class("text-sm").children(a.text), h.p.class("text-xs text-muted-foreground").children(a.when))
        )
      )
    )

    const project = (p: (typeof PROJECTS)[number]) => {
      const on = model.starred.includes(p.id)
      const count = p.stars + (on ? 1 : 0)
      return h.li.key(p.id).class("flex flex-col gap-2 rounded-xl border border-border p-4").children(
        h.div.class("flex items-start justify-between gap-3").children(
          h.div.class("flex items-center gap-2").children(
            h.span.attr("aria-hidden", "true").class(cn("size-2 rounded-full", p.dot)),
            h.h3.class("text-sm font-medium").children(p.title)
          ),
          h.button
            .attr("type", "button")
            .attr("aria-pressed", on ? "true" : "false")
            .attr("aria-label", `${on ? "Unstar" : "Star"} ${p.title}, ${count} stars`)
            .class(
              "-mr-2 -mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            )
            .on("click", Message.Starred({ id: p.id }))
            .children(
              Icon(h, Star, { className: cn("size-4 transition-colors", on ? "fill-primary text-primary" : "text-foreground") }),
              RollingNumber(h, { key: `star-${p.id}`, text: String(count) })
            )
        ),
        h.p.class("text-sm text-muted-foreground").children(p.text)
      )
    }

    const tabs = Tabs(h, {
      key: "profile-tabs",
      value: model.tab,
      onValueChange: (value) => Message.SelectedTab({ value }),
      tabs: ["activity", "projects"],
      view: (t) =>
        t.root({ className: "flex flex-col px-5 pb-5" }).children(
          t.list({ className: "h-auto w-full justify-start gap-4 rounded-none border-b border-border bg-transparent p-0" }).children(
            t
              .trigger("activity", {
                className:
                  "h-auto rounded-none px-1 pb-2.5 pt-2 text-sm font-medium text-muted-foreground data-[state=active]:text-foreground [&>div]:inset-x-0 [&>div]:top-auto [&>div]:bottom-0 [&>div]:h-0.5 [&>div]:rounded-none [&>div]:bg-primary [&>div]:shadow-none"
              })
              .children("Activity"),
            t
              .trigger("projects", {
                className:
                  "h-auto rounded-none px-1 pb-2.5 pt-2 text-sm font-medium text-muted-foreground data-[state=active]:text-foreground [&>div]:inset-x-0 [&>div]:top-auto [&>div]:bottom-0 [&>div]:h-0.5 [&>div]:rounded-none [&>div]:bg-primary [&>div]:shadow-none"
              })
              .children(h.span.class("flex items-center gap-1.5").children("Projects", h.span.class("text-xs text-muted-foreground").children(String(PROJECTS.length))))
          ),
          t.content("activity", { className: "mt-0 outline-none" })?.children(activity),
          t.content("projects", { className: "mt-0 outline-none" })?.children(
            h.ul.class("grid grid-cols-1 gap-3 pt-4 @2xl:grid-cols-2").children(PROJECTS.map(project))
          )
        )
    })

    const field = (id: (typeof FIELDS)[number]["id"], label: string) => {
      const value = model.draft[id] ?? ""
      const fieldId = `profile-${id}`
      const bad = id === "name" && model.invalid
      return h.div.key(id).class("flex flex-col gap-1.5").children(
        Label(h, { htmlFor: fieldId }).children(label),
        id === "bio"
          ? Textarea(h, { className: "min-h-24 text-base" })
              .attr("id", fieldId)
              .value(value)
              .on("input", ({ value }) => Message.Edited({ field: id, value }))
          : (id === "name" ? Input(h, { className: "text-base" }).onMount(FocusSelect({})) : Input(h, { className: "text-base" }))
              .attr("id", fieldId)
              .attr("aria-invalid", bad ? "true" : undefined)
              .attr("aria-describedby", bad ? "profile-name-error" : undefined)
              .value(value)
              .on("input", ({ value }) => Message.Edited({ field: id, value })),
        bad ? h.p.attr("id", "profile-name-error").attr("role", "alert").class("text-sm text-destructive").children("Your name cannot be empty.") : ""
      )
    }

    const sheet = Sheet(h, {
      key: "profile-sheet",
      open: model.open,
      onOpenChange: (open) => Message.SetOpen({ open }),
      view: (s) =>
        h.div.style({ display: "contents" }).children(
          s.trigger(Button(h, { className: "gap-2 font-semibold" })).children(Icon(h, PencilIcon, { className: "size-3.5" }), "Edit profile"),
          s.content({ className: "flex flex-col gap-0 p-0" })?.children(
            SheetHeader(h, { className: "gap-1 border-b border-border p-5 pr-12 text-left" }).children(
              s.title().children("Edit profile"),
              s.description({ className: "max-w-[16rem]" }).children("Colleagues at every Fernhill clinic see this profile.")
            ),
            h.form
              .class("flex flex-1 flex-col gap-4 overflow-y-auto p-5")
              .on("submit", Message.SavedProfile(), { preventDefault: true })
              .children(FIELDS.map((f) => field(f.id, f.label))),
            SheetFooter(h, { className: "gap-2 border-t border-border p-5 sm:justify-end sm:space-x-0" }).children(
              s.close(Button(h, { variant: "outline", className: "font-semibold" })).on("click", Message.Cancelled()).children("Cancel"),
              Button(h, { className: "font-semibold" }).on("click", Message.SavedProfile()).children("Save profile")
            )
          )
        )
    })

    return h.section
      .attr("aria-labelledby", "profile-page-title")
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .children(
        banner,
        h.div.class("flex flex-col gap-4 px-5 pb-5").children(
          h.div.class("flex flex-wrap items-end justify-between gap-3").children(
            h.span.attr("aria-hidden", "true").class("-mt-10 inline-flex shrink-0 rounded-full ring-4 ring-card").children(
              PersonAvatar(h, { initials, hue: "bg-green-400", className: "size-20 text-2xl" })
            ),
            h.div.class("flex items-center gap-2").onMount(LinkCopier({ nonce: model.shareNonce })).children(
              Button(h, { variant: "outline", className: "gap-2 font-semibold" })
                .on("click", Message.Shared())
                .children(Icon(h, Share2Icon, { className: "size-3.5" }), "Share"),
              sheet
            )
          ),
          h.div.children(
            h.h2.attr("id", "profile-page-title").class("text-lg font-semibold").children(name),
            h.p.class("text-sm text-muted-foreground").children(`@${name.toLowerCase().replace(/\s+/g, ".")}, ${profile.role ?? ""}`)
          ),
          h.p.class("max-w-xl text-sm").children(profile.bio ?? ""),
          h.ul.class("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground").children(
            h.li.class("flex items-center gap-1.5").children(Icon(h, MapPinIcon, { className: "size-3.5" }), h.span.children(profile.place ?? "")),
            h.li.class("flex items-center gap-1.5").children(
              Icon(h, GlobeIcon, { className: "size-3.5" }),
              h.a
                .attr("href", href)
                .attr("target", "_blank")
                .attr("rel", "noreferrer")
                .class("rounded-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring")
                .children(site)
            ),
            h.li.class("flex items-center gap-1.5").children(Icon(h, CalendarDaysIcon, { className: "size-3.5" }), "Joined March 2021")
          ),
          h.dl
            .class("grid grid-cols-1 overflow-hidden rounded-xl border border-border @md:grid-cols-3")
            .onMount(Timer({ token: "stats", ms: model.statsReady ? -1 : 60 }).pipe(Mount.map(() => Message.StatsReady())))
            .children(STATS.map(stat))
        ),
        tabs,
        h.p.attr("aria-live", "polite").class("sr-only").children(model.notice)
      )
  }
})

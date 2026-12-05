// Activity feed: follow what the team did today, filter by kind, open an event
// and mark everything read. New updates queue behind a pill ("3 new updates")
// that you click to bring them in, so the list never shifts under the pointer.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Tabs } from "@/components/ui/tabs"
import { Check, ChevronDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import {
  Avatar,
  ArrowUpIcon,
  CalendarClockIcon,
  dayHeading,
  FolderOpenIcon,
  hhmm,
  type Hue,
  makeTimer,
  MessageSquareIcon,
  plural,
  RocketIcon
} from "./_support"

type Kind = "comment" | "release" | "change" | "file"

interface FeedEvent {
  readonly id: string
  readonly who: string
  readonly hue: Hue
  readonly verb: string
  readonly target: string
  readonly detail: string
  readonly body: string
  readonly kind: Kind
  /** Days back from today: 0 is today, 1 is yesterday. */
  readonly day: number
  /** Minutes after midnight. */
  readonly at: number
  readonly unread: boolean
}

const t = (h: number, m: number) => h * 60 + m

const START: ReadonlyArray<FeedEvent> = [
  { id: "e-ao", who: "Amara Osei", hue: "sky", verb: "commented on", target: "Reminder timing", detail: "Patient app, can we send the SMS 24 hours ahead instead of 48?", body: "Can we send the SMS 24 hours ahead instead of 48? Harbour Street lost four slots last week because patients forgot by the day itself.", kind: "comment", day: 0, at: t(10, 42), unread: true },
  { id: "e-tr", who: "Tomás Reyes", hue: "emerald", verb: "shipped", target: "Waitlist auto-fill", detail: "Calendar, version 4.18 to every clinic", body: "Version 4.18 is live at every clinic. A freed slot is now offered to the next patient on the waitlist without anyone calling.", kind: "release", day: 0, at: t(10, 5), unread: true },
  { id: "e-lf", who: "Lena Fischer", hue: "violet", verb: "moved", target: "Dr Haddad's Tuesday clinic", detail: "Mill Lane, 9:00 to 10:30, room 3", body: "The Tuesday clinic now starts at 10:30 in room 3. The eleven patients booked that morning were told by text.", kind: "change", day: 0, at: t(9, 31), unread: true },
  { id: "e-km", who: "Kofi Mensah", hue: "orange", verb: "added 3 forms to", target: "New patient intake", detail: "Shared files, consent, history and allergies", body: "Consent, medical history and allergies. Patients fill them in on their phone before a first visit.", kind: "file", day: 0, at: t(8, 57), unread: false },
  { id: "e-hs", who: "Hana Sato", hue: "rose", verb: "replied in", target: "Room double-booking", detail: "Support, it was the daylight saving shift on Sunday", body: "It was the daylight saving shift on Sunday. The clinic clock moved but the room calendar did not. Both now follow the same clock.", kind: "comment", day: 1, at: t(17, 20), unread: true },
  { id: "e-jb", who: "Jonas Berg", hue: "sky", verb: "paused the rollout of", target: "Video visits", detail: "Patient app, held at 20 percent of clinics", body: "Video visits stays at 20 percent of clinics while we look at the join link on older phones.", kind: "release", day: 1, at: t(16, 2), unread: true },
  { id: "e-mc", who: "Mia Clarke", hue: "emerald", verb: "added a room to", target: "Northgate", detail: "Rooms, physio room 5 opens Monday", body: "Physio room 5 opens on Monday with its own column in the day view.", kind: "change", day: 1, at: t(14, 48), unread: false },
  { id: "e-ra", who: "Ruth Adeyemi", hue: "amber", verb: "uploaded", target: "October no-show report", detail: "Reports, PDF, 12 pages", body: "No-shows fell for the third month running. The table by clinic is on page 9.", kind: "file", day: 1, at: t(11, 15), unread: false }
]

/** Updates that arrive while the feed is open: the first is waiting at the start. */
const INCOMING: ReadonlyArray<FeedEvent> = [
  { id: "e-pn", who: "Priya Nair", hue: "amber", verb: "commented on", target: "Waitlist auto-fill", detail: "Calendar, The Quay already filled two gaps this morning", body: "The Quay already filled two gaps this morning. Both patients accepted within five minutes of the offer.", kind: "comment", day: 0, at: t(10, 51), unread: true },
  { id: "e-oh", who: "Omar Haddad", hue: "indigo", verb: "shared", target: "Holiday rota", detail: "Shared files, December and January", body: "The rota for December and January, two pages. Ask for leave by the first of the month.", kind: "file", day: 0, at: t(10, 53), unread: true },
  { id: "e-lf2", who: "Lena Fischer", hue: "violet", verb: "closed", target: "Orchard Road on Friday", detail: "Opening hours, staff training day", body: "Orchard Road is closed all day on Friday for staff training. Booked patients were offered another day.", kind: "change", day: 0, at: t(10, 56), unread: true }
]

const KINDS: Readonly<Record<Kind, { readonly icon: typeof MessageSquareIcon; readonly badge: string }>> = {
  comment: { icon: MessageSquareIcon, badge: "bg-sky-500/25 text-sky-300" },
  release: { icon: RocketIcon, badge: "bg-emerald-500/25 text-emerald-300" },
  change: { icon: CalendarClockIcon, badge: "bg-violet-500/25 text-violet-300" },
  file: { icon: FolderOpenIcon, badge: "bg-orange-500/25 text-orange-300" }
}

const FILTERS: ReadonlyArray<{ readonly id: string; readonly label: string }> = [
  { id: "all", label: "All" },
  { id: "comment", label: "Comments" },
  { id: "change", label: "Changes" },
  { id: "release", label: "Releases" },
  { id: "file", label: "Files" }
]

const Ev = Schema.Struct({
  id: Schema.String,
  who: Schema.String,
  hue: Schema.String,
  verb: Schema.String,
  target: Schema.String,
  detail: Schema.String,
  body: Schema.String,
  kind: Schema.String,
  day: Schema.Number,
  at: Schema.Number,
  unread: Schema.Boolean
})

const Message = UiSchema.TaggedEnum({
  Filtered: { value: Schema.String },
  Toggled: { id: Schema.String },
  MarkedAllRead: {},
  Arrived: {},
  ShowedNew: {}
})

const Arrival = makeTimer("ActivityFeedArrival", Message.Arrived())

/** Newest first within a day, today before yesterday. */
const byRecency = (a: Pick<FeedEvent, "day" | "at">, b: Pick<FeedEvent, "day" | "at">) => a.day - b.day || b.at - a.at

export const ActivityFeed = Html.component({
  name: "ActivityFeedBlock",
  model: Schema.Struct({
    events: Schema.Array(Ev),
    pending: Schema.Array(Ev),
    later: Schema.Array(Ev),
    filter: Schema.String,
    open: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    events: START as ReadonlyArray<FeedEvent>,
    pending: INCOMING.slice(0, 1) as ReadonlyArray<FeedEvent>,
    later: INCOMING.slice(1) as ReadonlyArray<FeedEvent>,
    filter: "all",
    open: ""
  }),
  update: {
    Filtered: ($, { value }) => $.evolve({ filter: value, open: "" }),
    Toggled: ($, { id }) =>
      $.evolve({
        open: $.model.open === id ? "" : id,
        events: $.model.events.map((e) => (e.id === id ? { ...e, unread: false } : e))
      }),
    MarkedAllRead: ($) => $.evolve({ events: $.model.events.map((e) => (e.unread ? { ...e, unread: false } : e)) }),
    Arrived: ($) => {
      const next = $.model.later[0]
      return next === undefined ? $.model : $.evolve({ pending: [...$.model.pending, next], later: $.model.later.slice(1) })
    },
    ShowedNew: ($) =>
      $.model.pending.length === 0
        ? $.model
        : $.evolve({ events: [...$.model.events, ...$.model.pending].sort(byRecency), pending: [] })
  },
  view: (h, model) => {
    const events = model.events as ReadonlyArray<FeedEvent>
    const pending = model.pending as ReadonlyArray<FeedEvent>
    const unread = events.filter((e) => e.unread).length
    const count = (id: string) => (id === "all" ? events.length : events.filter((e) => e.kind === id).length)
    const shown = events.filter((e) => model.filter === "all" || e.kind === model.filter)
    const days = [...new Set(shown.map((e) => e.day))].sort((a, b) => a - b)

    const row = (e: FeedEvent) => {
      const kind = KINDS[e.kind as Kind]
      const open = model.open === e.id
      const bodyId = `activity-feed-body-${e.id}`
      return h.li.key(e.id).attr("class", "relative").children(
        Button(h, { variant: "ghost" })
          .attr(
            "class",
            cn(
              "flex h-auto w-full items-start justify-start whitespace-normal rounded-lg p-0 text-left font-normal text-foreground active:scale-100",
              open ? "bg-muted/60" : "hover:bg-muted/40"
            )
          )
          .attr("aria-expanded", open ? "true" : "false")
          .attr("aria-controls", bodyId)
          .on("click", Message.Toggled({ id: e.id }))
          .children(
            h.span.class("flex w-full items-start gap-3 px-3 py-2.5").children(
              h.span.class("relative mt-0.5 inline-flex shrink-0").children(
                Avatar(h, { name: e.who, hue: e.hue }),
                h.span
                  .attr("aria-hidden", "true")
                  .class(cn("absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full ring-2 ring-card", kind.badge))
                  .children(Icon(h, kind.icon, { className: "size-2.5" }))
              ),
              h.span.class("flex min-w-0 flex-1 flex-col gap-0.5").children(
                h.span.class("text-sm text-muted-foreground").children(
                  h.span.class("font-medium text-foreground").children(e.who),
                  ` ${e.verb} `,
                  h.span.class("font-medium text-foreground").children(e.target)
                ),
                h.span.class("truncate text-xs text-muted-foreground").children(e.detail)
              ),
              h.span.class("flex shrink-0 items-center gap-2 pt-0.5").children(
                h.span.class("text-xs tabular-nums text-muted-foreground").children(hhmm(e.at)),
                h.span
                  .attr("aria-hidden", "true")
                  .class(
                    cn(
                      "size-2 rounded-full bg-sky-400 motion-safe:transition-transform motion-safe:duration-300",
                      e.unread ? "scale-100" : "scale-0"
                    )
                  ),
                e.unread ? h.span.class("sr-only").children("Unread") : "",
                Icon(h, ChevronDown, {
                  className: cn("size-3.5 text-muted-foreground motion-safe:transition-transform", open ? "rotate-180" : "")
                })
              )
            )
          ),
        open
          ? h.div.key("body").attr("id", bodyId).class("pb-2 pl-[3.25rem] pr-3 pt-2").children(
              h.p.class("border-l-2 border-border pl-3 text-sm text-foreground").children(e.body)
            )
          : ""
      )
    }

    return h.section
      .attr("aria-labelledby", "activity-feed-title")
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(Arrival({ on: model.later.length > 0, ms: 4500, token: model.later.length }))
      .children(
        h.div.class("flex flex-col gap-4 p-5").children(
          h.header.class("flex items-center justify-between gap-3").children(
            h.div.class("flex items-baseline gap-2").children(
              h.h2.attr("id", "activity-feed-title").class("text-base font-semibold").children("Activity"),
              h.p.attr("role", "status").class("text-sm text-muted-foreground").children(
                ...(unread === 0 ? ["All read"] : [RollingNumber(h, { key: "activity-unread", text: String(unread) }), " unread"])
              )
            ),
            Button(h, { variant: "outline", disabled: unread === 0, className: "h-9 gap-2 px-3.5 text-sm font-semibold text-foreground" })
              .on("click", Message.MarkedAllRead())
              .children(Icon(h, Check, { className: "size-4" }), "Mark all read")
          ),
          Tabs(h, {
            key: "activity-feed-tabs",
            value: model.filter,
            onValueChange: (value) => Message.Filtered({ value }),
            tabs: FILTERS.map((f) => f.id),
            view: (tabs) =>
              tabs.root().children(
                tabs
                  .list({ className: "h-auto flex-wrap justify-start gap-1 bg-transparent p-0" })
                  .attr("aria-label", "Filter by kind")
                  .children(
                    FILTERS.map((f) =>
                      tabs
                        .trigger(f.id, {
                          className:
                            "h-9 rounded-full px-4 py-2 font-medium text-muted-foreground data-[state=active]:text-foreground [&>div]:rounded-full [&>div]:bg-background [&>div]:shadow-none"
                        })
                        .children(
                          h.span.class("flex items-center gap-1.5").children(
                            f.label,
                            h.span.class("text-xs tabular-nums text-muted-foreground").children(
                              RollingNumber(h, { key: `activity-count-${f.id}`, text: String(count(f.id)) })
                            )
                          )
                        )
                    )
                  )
              )
          }),
          pending.length > 0
            ? h.div.key("new-pill").class("flex justify-center").children(
                Button(h, { variant: "outline", className: "h-8 gap-2 rounded-full px-3 text-sm font-semibold text-foreground" })
                  .on("click", Message.ShowedNew())
                  .children(
                    h.span.class("flex -space-x-2").children(
                      pending.slice(0, 3).map((e) =>
                        h.span.key(`pill-${e.id}`).class("rounded-full ring-2 ring-card").children(
                          Avatar(h, { name: e.who, hue: e.hue, className: "size-6 text-[0.625rem]" })
                        )
                      )
                    ),
                    plural(pending.length, "new update"),
                    Icon(h, ArrowUpIcon, { className: "size-4" })
                  )
              )
            : "",
          h.p.attr("aria-live", "polite").class("sr-only").children(
            pending.length > 0 ? `${plural(pending.length, "new update")} waiting.` : ""
          ),
          shown.length === 0
            ? h.p.class("py-10 text-center text-sm text-muted-foreground").children("Nothing here yet.")
            : h.div.class("scrollbar-none -mx-3 flex max-h-[27.5rem] flex-col gap-1 overflow-y-auto").children(
                days.map((day) => {
                  const [name, date] = dayHeading(day)
                  return h.div.key(`day-${day}`).class("flex flex-col").children(
                    h.h3.class("px-3 pb-1.5 pt-2 text-xs text-muted-foreground").children(
                      h.span.children(name),
                      h.span.class("ml-1.5 opacity-80").children(date)
                    ),
                    h.ul.class("flex flex-col").children(shown.filter((e) => e.day === day).map(row))
                  )
                })
              )
        )
      )
  }
})

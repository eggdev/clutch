// Request board: filter clinic requests by status, vote on them, read and
// add comments, and post a new request.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { ChevronUpIcon, FocusMover, Icon, MessageSquareIcon, pillGroup, PlusIcon } from "./_planner"

// ----- Data ------------------------------------------------------------------

const ME = "Mia Clarke"

const Status = Schema.Literals(["review", "planned", "progress", "shipped"])
type Status = typeof Status.Type

/** The fill behind a status pill: the pill's own hue at 15%. */
const TINT: Record<Status, string | undefined> = {
  review: undefined,
  planned: "color-mix(in oklch, var(--color-sky-400) 15%, transparent)",
  progress: "color-mix(in oklch, var(--color-amber-400) 15%, transparent)",
  shipped: "color-mix(in oklch, var(--color-emerald-400) 15%, transparent)"
}

const STATUS: Record<Status, { readonly label: string; readonly pill: string; readonly dot: string }> = {
  review: { label: "Under review", pill: "border border-dashed border-border text-muted-foreground", dot: "size-2 rounded-full border-2 border-current" },
  planned: { label: "Planned", pill: "text-sky-300", dot: "size-2 rounded-full border-2 border-current" },
  progress: { label: "In progress", pill: "text-amber-300", dot: "size-2 rounded-full bg-current" },
  shipped: { label: "Shipped", pill: "text-emerald-300", dot: "size-2 rounded-full bg-current" }
}

const AREAS: ReadonlyArray<{ readonly id: string; readonly label: string; readonly color: string }> = [
  { id: "calendar", label: "Calendar", color: "bg-sky-400" },
  { id: "reminders", label: "Reminders", color: "bg-violet-400" },
  { id: "patient-app", label: "Patient app", color: "bg-pink-400" },
  { id: "billing", label: "Billing", color: "bg-emerald-500" },
  { id: "rooms", label: "Rooms", color: "bg-orange-500" },
  { id: "reports", label: "Reports", color: "bg-yellow-400" }
]

const Comment = Schema.Struct({ who: Schema.String, when: Schema.String, text: Schema.String })

const Item = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  desc: Schema.String,
  status: Status,
  area: Schema.String,
  votes: Schema.Number,
  voted: Schema.Boolean,
  /** The comment count shown, which can be more than the thread loaded here. */
  comments: Schema.Number,
  author: Schema.String,
  when: Schema.String,
  /** Age in days, for sorting by newest. */
  age: Schema.Number,
  voters: Schema.Array(Schema.String),
  thread: Schema.Array(Comment)
})
type Item = typeof Item.Type

const initialItems: ReadonlyArray<Item> = [
  {
    id: "i1", title: "Two-way sync with the clinic's own calendar",
    desc: "Changes made in either place show up in the other within a minute.",
    status: "planned", area: "calendar", votes: 418, voted: false, comments: 41, author: "Amara Osei", when: "2 months ago", age: 60,
    voters: ["Lena Fischer", "Kofi Mensah"],
    thread: [
      { who: "Lena Fischer", when: "6 days ago", text: "We keep two calendars at Mill Lane today. This would save the front desk an hour a day." },
      { who: "Tomás Reyes", when: "2 days ago", text: "Planned for January. We start with the two most used calendar apps." }
    ]
  },
  {
    id: "i2", title: "Let patients join a waitlist from the reminder text",
    desc: "One tap on the reminder puts them in line for an earlier slot.",
    status: "progress", area: "reminders", votes: 353, voted: true, comments: 38, author: "Hana Sato", when: "4 weeks ago", age: 28,
    voters: ["Omar Haddad", "Ruth Adeyemi"],
    thread: [{ who: "Omar Haddad", when: "3 days ago", text: "Patients already reply to the reminder, so this feels natural." }]
  },
  {
    id: "i3", title: "Split one invoice between two payers",
    desc: "Insurer and patient each get their own share on the same visit.",
    status: "shipped", area: "billing", votes: 287, voted: false, comments: 19, author: "Tomás Reyes", when: "4 months ago", age: 120,
    voters: ["Priya Nair", "Amara Osei"], thread: []
  },
  {
    id: "i4", title: "Book a room and a practitioner in one step",
    desc: "Pick a slot and Fernhill finds a free room that has the right equipment.",
    status: "review", area: "rooms", votes: 164, voted: false, comments: 12, author: "Kofi Mensah", when: "9 days ago", age: 9,
    voters: [ME, "Hana Sato"],
    thread: [{ who: "Hana Sato", when: "yesterday", text: "Our hydrotherapy room needs this more than anything." }]
  },
  {
    id: "i5", title: "Weekly no-show summary by email",
    desc: "Every Monday, each clinic manager gets last week's no-shows by practitioner.",
    status: "planned", area: "reports", votes: 133, voted: false, comments: 8, author: "Ruth Adeyemi", when: "6 weeks ago", age: 42,
    voters: ["Jonas Berg", "Omar Haddad"], thread: []
  },
  {
    id: "i6", title: "Patients upload a referral letter before the visit",
    desc: "The letter lands in the patient's file, so nobody scans paper at the desk.",
    status: "review", area: "patient-app", votes: 97, voted: false, comments: 15, author: "Omar Haddad", when: "4 days ago", age: 4,
    voters: ["Amara Osei", "Priya Nair"], thread: []
  }
]

const FILTERS: ReadonlyArray<{ readonly value: string; readonly label: string }> = [
  { value: "all", label: "All" },
  { value: "review", label: "Under review" },
  { value: "planned", label: "Planned" },
  { value: "progress", label: "In progress" },
  { value: "shipped", label: "Complete" }
]

const initials = (name: string) => name.split(" ").map((w) => w.charAt(0)).join("").slice(0, 2).toUpperCase()

// ----- Component -------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Filtered: { value: Schema.String },
  Sorted: { value: Schema.String },
  Voted: { id: Schema.String },
  ThreadToggled: { id: Schema.String },
  FormToggled: {},
  IdeaTyped: { value: Schema.String },
  AreaPicked: { id: Schema.String, focus: Schema.Boolean },
  Posted: {},
  Cancelled: {},
  CommentTyped: { id: Schema.String, value: Schema.String },
  CommentPosted: { id: Schema.String }
})

export const FeedbackBoard = Html.component({
  name: "FeedbackBoardBlock",
  model: Schema.Struct({
    items: Schema.Array(Item),
    filter: Schema.String,
    sort: Schema.String,
    open: Schema.Array(Schema.String),
    composing: Schema.Boolean,
    idea: Schema.String,
    area: Schema.String,
    drafts: Schema.Record(Schema.String, Schema.String),
    fresh: Schema.Array(Schema.String),
    nextId: Schema.Number,
    focusSeq: Schema.Number,
    focusTarget: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    items: initialItems,
    filter: "all",
    sort: "top",
    open: [],
    composing: false,
    idea: "",
    area: "calendar",
    drafts: {},
    fresh: [],
    nextId: 7,
    focusSeq: 0,
    focusTarget: ""
  }),
  update: {
    Filtered: ($, { value }) => $.evolve({ filter: value, fresh: [] }),
    Sorted: ($, { value }) => $.evolve({ sort: value, fresh: [] }),
    Voted: ($, { id }) =>
      $.evolve({
        items: $.model.items.map((i) => (i.id === id ? { ...i, voted: !i.voted, votes: i.votes + (i.voted ? -1 : 1) } : i))
      }),
    ThreadToggled: ($, { id }) =>
      $.evolve({ open: $.model.open.includes(id) ? $.model.open.filter((x) => x !== id) : [...$.model.open, id] }),
    FormToggled: ($) =>
      $.model.composing
        ? $.evolve({ composing: false, idea: "" })
        : $.evolve({ composing: true, focusSeq: $.model.focusSeq + 1, focusTarget: "idea" }),
    IdeaTyped: ($, { value }) => $.evolve({ idea: value }),
    AreaPicked: ($, { id, focus }) =>
      $.evolve({
        area: id,
        ...(focus ? { focusSeq: $.model.focusSeq + 1, focusTarget: `area-${id}` } : {})
      }),
    Posted: ($) => {
      const title = $.model.idea.trim()
      if (title === "") return $.model
      const id = `i${$.model.nextId}`
      const item: Item = {
        id, title, desc: "Posted from the board.", status: "review", area: $.model.area, votes: 1, voted: true,
        comments: 0, author: ME, when: "today", age: 0, voters: [], thread: []
      }
      return $.evolve({
        items: [item, ...$.model.items],
        composing: false,
        idea: "",
        nextId: $.model.nextId + 1,
        fresh: [id],
        focusSeq: $.model.focusSeq + 1,
        focusTarget: "new-request"
      })
    },
    Cancelled: ($) =>
      $.model.composing
        ? $.evolve({ composing: false, idea: "", focusSeq: $.model.focusSeq + 1, focusTarget: "new-request" })
        : $.model,
    CommentTyped: ($, { id, value }) => $.evolve({ drafts: { ...$.model.drafts, [id]: value } }),
    CommentPosted: ($, { id }) => {
      const text = ($.model.drafts[id] ?? "").trim()
      if (text === "") return $.model
      return $.evolve({
        items: $.model.items.map((i) =>
          i.id === id ? { ...i, comments: i.comments + 1, thread: [...i.thread, { who: ME, when: "today", text }] } : i
        ),
        drafts: { ...$.model.drafts, [id]: "" }
      })
    }
  },
  view: (h, model) => {
    const count = (value: string) => (value === "all" ? model.items.length : model.items.filter((i) => i.status === value).length)
    const filterLabel = FILTERS.find((f) => f.value === model.filter)?.label ?? "All"
    const visible = model.items
      .filter((i) => model.filter === "all" || i.status === model.filter)
      .map((item, index) => ({ item, index }))
      .sort((a, b) => {
        const fresh = Number(model.fresh.includes(b.item.id)) - Number(model.fresh.includes(a.item.id))
        if (fresh !== 0) return fresh
        const by = model.sort === "new" ? a.item.age - b.item.age : b.item.votes - a.item.votes
        return by || a.index - b.index
      })
      .map((x) => x.item)

    const header = h.header.attr("class", "flex flex-wrap items-start justify-between gap-3 px-5 pb-4 pt-5").children(
      h.div.attr("class", "min-w-0").children(
        h.h2.attr("id", "feedback-board-title").attr("class", "text-base font-semibold").children("Requests from clinics"),
        h.p
          .attr("class", "text-sm text-muted-foreground")
          .children("What front desks and practitioners asked for, and where each one stands.")
      ),
      Button(h, { size: "sm", className: "gap-1.5 px-3 font-semibold" })
        .attr("data-focus", "new-request")
        .attr("aria-expanded", model.composing ? "true" : "false")
        .on("click", Message.FormToggled())
        .children(Icon(h, PlusIcon, { size: 16 }), "New request")
    )

    const form = model.composing
      ? h.form
          .key("new-form")
          .attr("class", "flex flex-col gap-4 border-t border-border px-5 py-4")
          .attr("aria-label", "New request")
          .on("submit", Message.Posted(), { preventDefault: true })
          .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.Cancelled() : undefined), { preventDefault: true })
          .children(
            h.div.attr("class", "flex flex-col gap-1.5").children(
              h.label.attr("for", "feedback-board-idea").attr("class", "text-sm font-medium").children("Your idea"),
              Input(h, { className: "bg-background text-base" })
                .attr("id", "feedback-board-idea")
                .attr("data-focus", "idea")
                .attr("autocomplete", "off")
                .attr("placeholder", "For example, reminders in the patient's own language")
                .value(model.idea)
                .on("input", ({ value }: { readonly value: string }) => Message.IdeaTyped({ value }))
            ),
            h.div.attr("class", "flex flex-col gap-2").children(
              h.span.attr("id", "feedback-board-area").attr("class", "text-sm font-medium").children("Area"),
              h.div
                .attr("role", "radiogroup")
                .attr("aria-labelledby", "feedback-board-area")
                .attr("class", "flex flex-wrap gap-2")
                .children(
                  AREAS.map((area, i) => {
                    const on = area.id === model.area
                    const step = (d: number) => AREAS[(i + d + AREAS.length) % AREAS.length]?.id ?? area.id
                    return h.button
                      .key(`area-${area.id}`)
                      .attr("type", "button")
                      .attr("role", "radio")
                      .attr("data-focus", `area-${area.id}`)
                      .attr("aria-checked", on ? "true" : "false")
                      .attr("tabindex", on ? "0" : "-1")
                      .attr(
                        "class",
                        cn(
                          "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                          on ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground"
                        )
                      )
                      .on("click", Message.AreaPicked({ id: area.id, focus: false }))
                      .on(
                        "keydown",
                        ({ key }: { readonly key: string }) =>
                          key === "ArrowRight" || key === "ArrowDown"
                            ? Message.AreaPicked({ id: step(1), focus: true })
                            : key === "ArrowLeft" || key === "ArrowUp"
                            ? Message.AreaPicked({ id: step(-1), focus: true })
                            : key === "Escape"
                            ? Message.Cancelled()
                            : undefined,
                        { preventDefault: true }
                      )
                      .children(h.span.attr("aria-hidden", "true").attr("class", cn("size-2.5 rounded-sm", area.color)), area.label)
                  })
                )
            ),
            h.div.attr("class", "flex items-center justify-end gap-2").children(
              Button(h, { variant: "ghost", className: "text-foreground" }).on("click", Message.Cancelled()).children("Cancel"),
              Button(h, { disabled: model.idea.trim() === "" }).attr("type", "submit").children("Post idea")
            )
          )
      : ""

    const controls = h.div
      .attr("class", "flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3")
      .children(
        h.div.attr("class", "scroll-fade-effect-x scrollbar-none -mx-1 overflow-x-auto px-1 py-1").children(
          pillGroup(h, {
            label: "Status",
            value: model.filter,
            options: FILTERS.map((f) => ({
              value: f.value,
              children: [
                h.span
                  .attr("class", "flex items-center gap-1.5 whitespace-nowrap")
                  .children(f.label, h.span.attr("class", "text-xs tabular-nums text-muted-foreground").children(String(count(f.value))))
              ]
            })),
            select: (value) => Message.Filtered({ value })
          })
        ),
        pillGroup(h, {
          label: "Sort requests",
          value: model.sort,
          options: [{ value: "top", children: "Top" }, { value: "new", children: "New" }],
          select: (value) => Message.Sorted({ value })
        })
      )

    const row = (item: Item) => {
      const status = STATUS[item.status]
      const area = AREAS.find((a) => a.id === item.area)
      const open = model.open.includes(item.id)
      const names = item.voted ? ["You", ...item.voters.filter((v) => v !== ME)] : [...item.voters]
      const shown = names.slice(0, 3)
      const others = Math.max(0, item.votes - shown.length)
      const tip = `${shown.join(", ")}${others > 0 ? ` and ${others} others` : ""}`
      const threadId = `feedback-board-thread-${item.id}`
      const draft = model.drafts[item.id] ?? ""

      return h.li.key(`item-${item.id}`).attr("class", "flex flex-col border-b border-border last:border-b-0").children(
        h.div.attr("class", "flex items-start gap-4 py-3.5").children(
          h.span.attr("class", "group relative inline-flex").children(
            Button(h, {
              variant: "outline",
              className: cn(
                "h-14 w-14 flex-col gap-0 rounded-lg p-0",
                item.voted ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : "bg-background"
              )
            })
              .attr("aria-pressed", item.voted ? "true" : "false")
              .attr("aria-label", `Vote for ${item.title}`)
              .attr("aria-describedby", `feedback-board-tip-${item.id}`)
              .on("click", Message.Voted({ id: item.id }))
              .children(
                Icon(h, ChevronUpIcon, { size: 16, className: cn("transition-transform duration-200", item.voted ? "-translate-y-0.5" : "") }),
                RollingNumber(h, { key: `votes-${item.id}`, text: String(item.votes), className: "text-sm" })
              ),
            h.span
              .attr("id", `feedback-board-tip-${item.id}`)
              .attr("role", "tooltip")
              .attr(
                "class",
                "pointer-events-none absolute bottom-full left-0 z-20 mb-2 hidden w-max max-w-56 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg group-hover:block group-focus-within:block"
              )
              .children(tip)
          ),
          h.div.attr("class", "flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5").children(
            h.h3.attr("class", "text-sm font-medium text-foreground").children(item.title),
            h.p.attr("class", "text-sm text-muted-foreground").children(item.desc),
            h.p.attr("class", "flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground").children(
              h.span
                .attr("class", cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", status.pill))
                .style(TINT[item.status] === undefined ? {} : { backgroundColor: TINT[item.status]! })
                .children(h.span.attr("aria-hidden", "true").attr("class", status.dot), status.label),
              h.span
                .attr("class", "inline-flex items-center gap-1.5")
                .children(h.span.attr("aria-hidden", "true").attr("class", cn("size-2.5 rounded-sm", area?.color)), area?.label ?? ""),
              h.span
                .attr("class", "inline-flex items-center gap-1 tabular-nums")
                .children(Icon(h, MessageSquareIcon, { size: 14 }), RollingNumber(h, { key: `comments-${item.id}`, text: String(item.comments) }), h.span.attr("class", "sr-only").children("comments")),
              h.span.children(`${item.author}, ${item.when}`),
              Button(h, { variant: "ghost", className: "h-auto min-h-6 px-1 py-0 align-baseline text-xs font-semibold text-muted-foreground hover:text-foreground" })
                .attr("aria-expanded", open ? "true" : "false")
                .attr("aria-controls", threadId)
                .on("click", Message.ThreadToggled({ id: item.id }))
                .children(open ? "Hide comments" : "Read comments", h.span.attr("class", "sr-only").children(` on ${item.title}`))
            )
          )
        ),
        open
          ? h.div.attr("id", threadId).attr("class", "flex flex-col gap-3 pb-4 pl-[4.5rem]").children(
              item.thread.length === 0
                ? h.p.attr("class", "text-sm text-muted-foreground").children("No comments yet.")
                : h.ul.attr("class", "flex flex-col gap-3").children(
                    item.thread.map((c, i) =>
                      h.li.key(`c-${item.id}-${i}`).attr("class", "flex items-start gap-2.5").children(
                        h.span
                          .attr("aria-hidden", "true")
                          .attr("class", "grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-[0.625rem] font-semibold text-foreground")
                          .children(initials(c.who)),
                        h.div.attr("class", "flex min-w-0 flex-col").children(
                          h.p.attr("class", "text-xs").children(
                            h.span.attr("class", "font-medium text-foreground").children(c.who),
                            h.span.attr("class", "text-muted-foreground").children(` ${c.when}`)
                          ),
                          h.p.attr("class", "text-sm text-foreground").children(c.text)
                        )
                      )
                    )
                  ),
              h.form
                .attr("class", "flex items-center gap-2")
                .on("submit", Message.CommentPosted({ id: item.id }), { preventDefault: true })
                .children(
                  Input(h, { className: "min-w-0 flex-1 bg-background text-base" })
                    .attr("aria-label", `Add a comment on ${item.title}`)
                    .attr("placeholder", "Add a comment")
                    .attr("autocomplete", "off")
                    .value(draft)
                    .on("input", ({ value }: { readonly value: string }) => Message.CommentTyped({ id: item.id, value })),
                  Button(h, { variant: "outline", disabled: draft.trim() === "", className: "text-foreground" })
                    .attr("type", "submit")
                    .children("Comment")
                )
            )
          : ""
      )
    }

    return h.section
      .attr("aria-labelledby", "feedback-board-title")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        header,
        form,
        controls,
        visible.length === 0
          ? h.p.attr("class", "px-5 py-10 text-center text-sm text-muted-foreground").children("No requests here yet.")
          : h.ul
              .attr("aria-label", `Requests, ${filterLabel}, sorted by ${model.sort}`)
              .attr("class", "px-5")
              .children(visible.map(row))
      )
  }
})


// Idea voting: vote on ideas, sort them, and post a new one after checking for
// ones that look the same. While you type an idea, the ideas that look like it
// appear under the box with their own vote buttons, and the Post button asks
// you to confirm ("Post anyway") when any do.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs } from "@/components/ui/tabs"
import { ChevronUp, Icon, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { FocusMover, MessageSquareIcon, plural } from "./_support"

type Status = "review" | "planned" | "progress" | "shipped"
type Area = "calendar" | "reminders" | "patient-app" | "billing" | "rooms" | "reports"

interface Idea {
  readonly id: string
  readonly title: string
  readonly status: Status
  readonly area: Area
  readonly votes: number
  readonly voted: boolean
  readonly comments: number
  /** Days since it was posted: smaller is newer. */
  readonly age: number
  /** How fast it is gaining votes right now. */
  readonly trend: number
  /** People who voted, for the tooltip. */
  readonly voters: ReadonlyArray<string>
}

const START: ReadonlyArray<Idea> = [
  { id: "i1", title: "Two-way sync with the clinic's own calendar", status: "planned", area: "calendar", votes: 418, voted: false, comments: 41, age: 60, trend: 40, voters: ["Lena Fischer", "Kofi Mensah"] },
  { id: "i2", title: "Let patients join a waitlist from the reminder text", status: "progress", area: "reminders", votes: 353, voted: true, comments: 38, age: 28, trend: 90, voters: ["Omar Haddad", "Ruth Adeyemi"] },
  { id: "i3", title: "Split one invoice between two payers", status: "shipped", area: "billing", votes: 287, voted: false, comments: 19, age: 120, trend: 5, voters: ["Priya Nair", "Amara Osei"] },
  { id: "i4", title: "Book a room and a practitioner in one step", status: "review", area: "rooms", votes: 164, voted: false, comments: 12, age: 9, trend: 70, voters: ["Hana Sato", "Jonas Berg"] },
  { id: "i5", title: "Weekly no-show summary by email", status: "planned", area: "reports", votes: 133, voted: false, comments: 8, age: 42, trend: 20, voters: ["Jonas Berg", "Omar Haddad"] },
  { id: "i6", title: "Patients upload a referral letter before the visit", status: "review", area: "patient-app", votes: 97, voted: false, comments: 15, age: 4, trend: 60, voters: ["Amara Osei", "Priya Nair"] }
]

const STATUS: Readonly<Record<Status, { readonly label: string; readonly chip: string; readonly dot: string }>> = {
  review: { label: "Under review", chip: "border border-dashed border-border bg-transparent text-muted-foreground", dot: "border-2 border-current" },
  planned: { label: "Planned", chip: "border-transparent bg-sky-500/15 text-sky-300", dot: "border-2 border-current" },
  progress: { label: "In progress", chip: "border-transparent bg-amber-500/15 text-amber-300", dot: "bg-current" },
  shipped: { label: "Shipped", chip: "border-transparent bg-emerald-500/15 text-emerald-300", dot: "bg-current" }
}

const AREAS: ReadonlyArray<{ readonly id: Area; readonly label: string; readonly color: string }> = [
  { id: "calendar", label: "Calendar", color: "bg-sky-500" },
  { id: "reminders", label: "Reminders", color: "bg-violet-500" },
  { id: "patient-app", label: "Patient app", color: "bg-pink-500" },
  { id: "billing", label: "Billing", color: "bg-emerald-500" },
  { id: "rooms", label: "Rooms", color: "bg-orange-500" },
  { id: "reports", label: "Reports", color: "bg-amber-300" }
]

const SORTS = [
  { id: "top", label: "Top" },
  { id: "new", label: "New" },
  { id: "trending", label: "Trending" }
] as const

const ME = "You"

// ----- Looking for ideas that look the same ----------------------------------

const STOP = new Set(
  "a an the to of and or in on at by for with from into as is it be we our my your you can could would should please let lets one new more less add make get use via than that this these those them their there here about after before between".split(" ")
)

/** Lower-case words with their plural `s` dropped, without the small ones. */
const stems = (text: string): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w))

/**
 * The ideas that look like what is being typed: they share two words with it,
 * or one when the typed idea is only one or two words. The word still being
 * typed matches by its start, once it has three letters.
 */
export const similarIdeas = (typed: string, ideas: ReadonlyArray<Idea>): ReadonlyArray<Idea> => {
  const words = stems(typed)
  if (typed.trim().length < 3 || words.length === 0) return []
  const trailing = /\s$/.test(typed) ? "" : words[words.length - 1]!
  const scored = ideas.map((idea) => {
    const theirs = stems(idea.title)
    const shared = new Set<string>()
    for (const w of words) {
      if (theirs.includes(w) || (w === trailing && w.length >= 3 && theirs.some((t) => t.startsWith(w)))) shared.add(w)
    }
    return { idea, shared: shared.size }
  })
  const need = words.length <= 2 ? 1 : 2
  return scored
    .filter((s) => s.shared >= need)
    .sort((a, b) => b.shared - a.shared || b.idea.votes - a.idea.votes)
    .slice(0, 3)
    .map((s) => s.idea)
}

// ----- Component --------------------------------------------------------------

const IdeaSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  status: Schema.String,
  area: Schema.String,
  votes: Schema.Number,
  voted: Schema.Boolean,
  comments: Schema.Number,
  age: Schema.Number,
  trend: Schema.Number,
  voters: Schema.Array(Schema.String)
})

const Message = UiSchema.TaggedEnum({
  Sorted: { value: Schema.String },
  Voted: { id: Schema.String },
  FormToggled: {},
  IdeaTyped: { value: Schema.String },
  AreaPicked: { id: Schema.String, focus: Schema.Boolean },
  Posted: {},
  Cancelled: {}
})

export const FeatureVoting = Html.component({
  name: "FeatureVotingBlock",
  model: Schema.Struct({
    ideas: Schema.Array(IdeaSchema),
    sort: Schema.String,
    composing: Schema.Boolean,
    idea: Schema.String,
    area: Schema.String,
    fresh: Schema.Array(Schema.String),
    nextId: Schema.Number,
    announce: Schema.String,
    focusSeq: Schema.Number,
    focusTarget: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    ideas: START as ReadonlyArray<Idea>,
    sort: "top",
    composing: false,
    idea: "",
    area: "calendar",
    fresh: [] as ReadonlyArray<string>,
    nextId: 7,
    announce: "",
    focusSeq: 0,
    focusTarget: ""
  }),
  update: {
    Sorted: ($, { value }) => $.evolve({ sort: value, fresh: [] }),
    Voted: ($, { id }) => {
      const idea = $.model.ideas.find((i) => i.id === id)
      if (idea === undefined) return $.model
      return $.evolve({
        ideas: $.model.ideas.map((i) => (i.id === id ? { ...i, voted: !i.voted, votes: i.votes + (i.voted ? -1 : 1) } : i)),
        announce: idea.voted ? `Vote removed from ${idea.title}.` : `You voted for ${idea.title}.`
      })
    },
    FormToggled: ($) =>
      $.model.composing
        ? $.evolve({ composing: false, idea: "", focusSeq: $.model.focusSeq + 1, focusTarget: "suggest" })
        : $.evolve({ composing: true, focusSeq: $.model.focusSeq + 1, focusTarget: "idea" }),
    IdeaTyped: ($, { value }) => $.evolve({ idea: value }),
    AreaPicked: ($, { id, focus }) =>
      $.evolve({ area: id, ...(focus ? { focusSeq: $.model.focusSeq + 1, focusTarget: `area-${id}` } : {}) }),
    Posted: ($) => {
      const raw = $.model.idea.trim()
      if (raw.length < 4) return $.model
      const title = raw.charAt(0).toUpperCase() + raw.slice(1)
      const id = `i${$.model.nextId}`
      const idea: Idea = { id, title, status: "review", area: $.model.area as Area, votes: 1, voted: true, comments: 0, age: 0, trend: 100, voters: [] }
      return $.evolve({
        ideas: [idea, ...$.model.ideas],
        composing: false,
        idea: "",
        nextId: $.model.nextId + 1,
        fresh: [id],
        announce: `Posted: ${title}.`,
        focusSeq: $.model.focusSeq + 1,
        focusTarget: "suggest"
      })
    },
    Cancelled: ($) =>
      $.model.composing
        ? $.evolve({ composing: false, idea: "", focusSeq: $.model.focusSeq + 1, focusTarget: "suggest" })
        : $.model
  },
  view: (h, model) => {
    const ideas = model.ideas as ReadonlyArray<Idea>
    const total = ideas.reduce((n, i) => n + i.votes, 0)
    const votedCount = ideas.filter((i) => i.voted).length
    const sorted = ideas
      .map((idea, index) => ({ idea, index }))
      .sort((a, b) => {
        const fresh = Number(model.fresh.includes(b.idea.id)) - Number(model.fresh.includes(a.idea.id))
        if (fresh !== 0) return fresh
        const by =
          model.sort === "new" ? a.idea.age - b.idea.age : model.sort === "trending" ? b.idea.trend - a.idea.trend : b.idea.votes - a.idea.votes
        return by || a.index - b.index
      })
      .map((x) => x.idea)
    const similar = model.composing ? similarIdeas(model.idea, ideas) : []
    const typedEnough = model.idea.trim().length >= 4

    const statusChip = (s: Status) => {
      const look = STATUS[s]
      return Badge(h, { variant: "outline", size: "lg", className: cn("shrink-0 gap-1.5 rounded-full px-2 text-xs font-medium", look.chip) }).children(
        h.span.attr("aria-hidden", "true").class(cn("size-2 rounded-full", look.dot)),
        look.label
      )
    }

    const voteButton = (idea: Idea, compact: boolean) => {
      const names = idea.voted ? [ME, ...idea.voters.filter((v) => v !== ME)] : [...idea.voters]
      const shown = names.slice(0, 2)
      const others = Math.max(0, idea.votes - shown.length)
      const tip = `${shown.join(shown.length === 2 && others === 0 ? " and " : ", ")}${others > 0 ? ` and ${others} others` : ""}`
      return h.span.class("group relative inline-flex shrink-0").children(
        Button(h, {
          variant: "outline",
          className: cn(
            compact ? "h-9 gap-1 rounded-lg px-3" : "size-14 flex-col gap-0 rounded-lg p-0",
            idea.voted ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : "bg-transparent text-foreground"
          )
        })
          .attr("aria-pressed", idea.voted ? "true" : "false")
          .attr("aria-label", `Vote for ${idea.title}`)
          .attr("aria-describedby", compact ? undefined : `feature-voting-tip-${idea.id}`)
          .on("click", Message.Voted({ id: idea.id }))
          .children(
            Icon(h, ChevronUp, { className: cn("size-4 transition-transform duration-200", idea.voted ? "-translate-y-0.5" : "") }),
            RollingNumber(h, { key: `votes-${compact ? "s-" : ""}${idea.id}`, text: String(idea.votes), className: "text-sm font-semibold" })
          ),
        compact || names.length === 0
          ? ""
          : h.span
              .attr("id", `feature-voting-tip-${idea.id}`)
              .attr("role", "tooltip")
              .class(
                "pointer-events-none absolute bottom-full left-0 z-20 mb-2 hidden w-max max-w-56 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg group-focus-within:block group-hover:block"
              )
              .children(tip)
      )
    }

    const row = (idea: Idea) => {
      const area = AREAS.find((a) => a.id === idea.area)!
      return h.li.key(idea.id).class("flex items-center gap-4 border-b border-border py-3.5 last:border-b-0").children(
        voteButton(idea, false),
        h.div.class("flex min-w-0 flex-1 flex-col gap-2").children(
          h.h3.class("text-sm font-medium text-foreground").children(idea.title),
          h.p.class("flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground").children(
            statusChip(idea.status as Status),
            h.span.class("inline-flex items-center gap-1.5").children(
              h.span.attr("aria-hidden", "true").class(cn("size-2.5 rounded-[0.1875rem]", area.color)),
              area.label
            ),
            h.span.class("inline-flex items-center gap-1 tabular-nums").children(
              Icon(h, MessageSquareIcon, { className: "size-3.5" }),
              RollingNumber(h, { key: `comments-${idea.id}`, text: String(idea.comments) }),
              h.span.class("sr-only").children("comments")
            )
          )
        )
      )
    }

    const form = model.composing
      ? h.form
          .key("form")
          .attr("aria-label", "Suggest an idea")
          .class("flex flex-col gap-4 border-b border-border px-5 py-4")
          .on("submit", Message.Posted(), { preventDefault: true })
          .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.Cancelled() : undefined), { preventDefault: false })
          .children(
            h.div.class("flex flex-col gap-2").children(
              h.label.attr("for", "feature-voting-idea").class("text-sm font-medium").children("Your idea"),
              Input(h, { className: "h-10 bg-background text-base" })
                .attr("id", "feature-voting-idea")
                .attr("data-focus", "idea")
                .attr("autocomplete", "off")
                .attr("aria-describedby", similar.length > 0 ? "feature-voting-similar" : undefined)
                .attr("placeholder", "For example, reminders in the patient's own language")
                .value(model.idea)
                .on("input", ({ value }: { readonly value: string }) => Message.IdeaTyped({ value })),
              similar.length > 0
                ? h.div.key("similar").attr("id", "feature-voting-similar").class("flex flex-col gap-2").children(
                    h.p.attr("role", "status").class("text-sm text-muted-foreground").children(
                      `${plural(similar.length, "idea")} ${similar.length === 1 ? "looks" : "look"} the same. A vote counts for more than a second post.`
                    ),
                    h.ul.attr("aria-label", "Ideas that look the same").class("flex flex-col gap-2").children(
                      similar.map((idea) =>
                        h.li.key(`similar-${idea.id}`).class("flex items-center gap-3").children(
                          voteButton(idea, true),
                          h.span.class("min-w-0 flex-1 truncate text-sm").children(idea.title),
                          statusChip(idea.status as Status)
                        )
                      )
                    )
                  )
                : ""
            ),
            h.div.class("flex flex-col gap-2").children(
              h.span.attr("id", "feature-voting-area").class("text-sm font-medium").children("Area"),
              h.div.attr("role", "radiogroup").attr("aria-labelledby", "feature-voting-area").class("flex flex-wrap gap-2").children(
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
                    .class(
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
                          : undefined,
                      { preventDefault: false }
                    )
                    .children(h.span.attr("aria-hidden", "true").class(cn("size-2.5 rounded-[0.1875rem]", area.color)), area.label)
                })
              )
            ),
            h.div.class("flex items-center justify-end gap-2").children(
              Button(h, { variant: "ghost", className: "text-sm font-semibold text-foreground" }).on("click", Message.Cancelled()).children("Cancel"),
              Button(h, { disabled: !typedEnough, className: "text-sm font-semibold" })
                .attr("type", "submit")
                .children(similar.length > 0 ? "Post anyway" : "Post idea")
            )
          )
      : ""

    return h.section
      .attr("aria-labelledby", "feature-voting-title")
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        h.header.class("flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4").children(
          h.div.class("min-w-0").children(
            h.h2.attr("id", "feature-voting-title").class("text-base font-semibold").children("Ideas for Fernhill"),
            h.p.class("text-sm text-muted-foreground").children("Vote on what we build next. The team reads every idea.")
          ),
          Button(h, { className: "h-9 gap-2 px-3.5 text-sm font-semibold" })
            .attr("data-focus", "suggest")
            .attr("aria-expanded", model.composing ? "true" : "false")
            .on("click", Message.FormToggled())
            .children(Icon(h, Plus, { className: "size-4" }), "Suggest an idea")
        ),
        form,
        h.div.class("flex flex-wrap items-center justify-between gap-3 px-5 pb-1 pt-4").children(
          Tabs(h, {
            key: "feature-voting-sort",
            value: model.sort,
            onValueChange: (value) => Message.Sorted({ value }),
            tabs: SORTS.map((s) => s.id),
            view: (tabs) =>
              tabs.root().children(
                tabs.list({ className: "h-auto gap-1 bg-transparent p-0" }).attr("aria-label", "Sort ideas").children(
                  SORTS.map((s) =>
                    tabs
                      .trigger(s.id, {
                        className:
                          "h-9 rounded-full px-4 py-2 font-medium text-muted-foreground data-[state=active]:text-foreground [&>div]:rounded-full [&>div]:bg-background [&>div]:shadow-none"
                      })
                      .children(s.label)
                  )
                )
              )
          }),
          h.p.class("text-sm text-muted-foreground").children(
            h.span.class("font-semibold text-foreground").children(RollingNumber(h, { key: "feature-voting-total", text: total.toLocaleString("en-US") })),
            " votes"
          )
        ),
        h.ul.attr("aria-label", `Ideas, sorted by ${model.sort}`).class("px-5").children(sorted.map(row)),
        h.footer.class("border-t border-border px-5 py-4 text-sm text-muted-foreground").children(
          votedCount === 0 ? "You have not voted yet." : `You voted on ${votedCount} of ${ideas.length} ideas.`
        ),
        h.p.attr("role", "status").attr("aria-live", "polite").class("sr-only").children(model.announce)
      )
  }
})

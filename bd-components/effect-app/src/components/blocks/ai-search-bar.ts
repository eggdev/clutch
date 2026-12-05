// Search with answers: search patients, bookings and guides as you type, and
// ask for a short cited answer above the results. The answer is canned text
// built from the records that matched, streamed word by word from an Effect
// Stream (see _ai-kit). Escape stops it, then dismisses it, then clears the
// search. The box is a combobox: arrows move, Enter opens, Escape clears.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, X } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { ClockIcon, Icon, makeStreamer, SparklesIcon, StopGlyph } from "./_ai-kit"
import { CopyButton } from "./_devtools"
import { FocusMover } from "./_planner"

// ----- Sample data ---------------------------------------------------------------

type Kind = "Patients" | "Bookings" | "Help articles"

interface Record_ {
  readonly kind: Kind
  readonly title: string
  readonly meta: string
  /** What the answer says about this record. */
  readonly gist: string
}

const BADGE: Readonly<Record<Kind, { readonly label: string; readonly tint: string }>> = {
  Patients: { label: "Patient", tint: "bg-blue-500/20 text-blue-300" },
  Bookings: { label: "Booking", tint: "bg-green-500/20 text-green-300" },
  "Help articles": { label: "Guide", tint: "bg-amber-500/20 text-amber-300" }
}
const KINDS: ReadonlyArray<Kind> = ["Patients", "Bookings", "Help articles"]

const RECORDS: ReadonlyArray<Record_> = [
  { kind: "Patients", title: "Maya Lindqvist", meta: "Harbour Street, patient since 2023", gist: "Maya Lindqvist is a Harbour Street patient since 2023." },
  { kind: "Patients", title: "Noah Okafor", meta: "Mill Lane, patient since 2021", gist: "Noah Okafor is a Mill Lane patient since 2021." },
  { kind: "Patients", title: "Priya Shah", meta: "Northgate, patient since 2024", gist: "Priya Shah is a Northgate patient since 2024." },
  { kind: "Patients", title: "Tom Reyes", meta: "The Quay, patient since 2022", gist: "Tom Reyes is a patient at The Quay since 2022." },
  { kind: "Bookings", title: "Physio review, Maya Lindqvist", meta: "Tue 3 Nov, 9:30, Mill Lane room 2", gist: "A physio review is booked for Tue 3 Nov at 9:30 in Mill Lane room 2." },
  { kind: "Bookings", title: "Follow-up, Noah Okafor", meta: "Wed 4 Nov, 14:00, Mill Lane room 1", gist: "A follow-up is booked for Wed 4 Nov at 14:00 in Mill Lane room 1." },
  { kind: "Bookings", title: "Consultation, Priya Shah", meta: "Thu 5 Nov, 11:30, Northgate room 3", gist: "A consultation is booked for Thu 5 Nov at 11:30 in Northgate room 3." },
  { kind: "Bookings", title: "Check-up, Tom Reyes", meta: "Mon 2 Nov, 8:15, The Quay room 2", gist: "A check-up was booked for Mon 2 Nov at 8:15 in The Quay room 2." },
  { kind: "Help articles", title: "Set a late cancellation fee", meta: "Billing, 2 min read", gist: "A late cancellation fee is set per clinic under billing." },
  { kind: "Help articles", title: "Add a room to a clinic", meta: "Rooms, 3 min read", gist: "Rooms are added to a clinic under settings, then show in the calendar." },
  { kind: "Help articles", title: "Move a booking to another room", meta: "Bookings, 2 min read", gist: "A booking moves to another room by dragging it in the calendar." },
  { kind: "Help articles", title: "Reminder texts, step by step", meta: "Messages, 4 min read", gist: "Reminder texts are set per clinic and go out before each visit." }
]

const TRY = ["Okafor", "late cancellation", "Mill Lane"] as const
const INITIAL_RECENT = ["Maya", "room 2"] as const

/** The records a query matches, in group order: title or detail contains it. */
const search = (query: string): ReadonlyArray<Record_> => {
  const q = query.trim().toLowerCase()
  if (q === "") return []
  return KINDS.flatMap((kind) =>
    RECORDS.filter((r) => r.kind === kind && (r.title.toLowerCase().includes(q) || r.meta.toLowerCase().includes(q)))
  )
}

// ----- The answer ----------------------------------------------------------------

type Piece = { readonly t: string } | { readonly c: number }

const words = (text: string): ReadonlyArray<Piece> => (text.match(/\S+\s*/g) ?? []).map((t) => ({ t }))
const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five"]

/** The answer for a query: how many records match, then a line for the top two, each cited. */
const answerPieces = (query: string): ReadonlyArray<Piece> => {
  const q = query.trim()
  const found = search(q)
  if (found.length === 0) return words(`No records match “${q}”. Try a patient name, a room or a clinic. `)
  const count = found.length
  const head = `${NUMBER_WORDS[count] ?? String(count)} ${count === 1 ? "record matches" : "records match"} “${q}”. `
  return [
    ...words(head),
    ...found.slice(0, 2).flatMap((r, i): ReadonlyArray<Piece> => [...words(`${r.gist} `), { c: i + 1 }])
  ]
}

/** Ticks of waiting before the first word. */
const LEAD = 8
const WORD_MS = 38
const plainAnswer = (pieces: ReadonlyArray<Piece>) =>
  pieces.map((p) => ("t" in p ? p.t : `[${p.c}] `)).join("").replace(/\s+/g, " ").trim()

// ----- Rows ----------------------------------------------------------------------

type Entry =
  | { readonly type: "recent"; readonly query: string }
  | { readonly type: "try"; readonly query: string }
  | { readonly type: "ask" }
  | { readonly type: "record"; readonly record: Record_; readonly n: number }

const entriesFor = (query: string, recents: ReadonlyArray<string>): ReadonlyArray<Entry> =>
  query.trim() === ""
    ? [
        ...recents.map((q): Entry => ({ type: "recent", query: q })),
        ...TRY.map((q): Entry => ({ type: "try", query: q }))
      ]
    : [{ type: "ask" }, ...search(query).map((record, i): Entry => ({ type: "record", record, n: i + 1 }))]

const textOf = (e: Entry): string => (e.type === "ask" ? "Ask" : e.type === "record" ? e.record.title : e.query)

// ----- Component -------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Moved: { delta: Schema.Number },
  Hovered: { index: Schema.Number },
  Chose: { index: Schema.Number },
  Entered: {},
  Escaped: {},
  Cleared: {},
  Stopped: {},
  Dismissed: {},
  Tick: { n: Schema.Number }
})

const Streamer = makeStreamer("SearchAnswerStreamer", (n) => Message.Tick({ n }))

export const AiSearchBar = Html.component({
  name: "AiSearchBarBlock",
  model: Schema.Struct({
    query: Schema.String,
    /** The highlighted row, or -1 for none. */
    active: Schema.Number,
    recents: Schema.Array(Schema.String),
    /** The answer: none, running (waiting, then streaming), done, or stopped. */
    answer: Schema.Literals(["none", "running", "done", "stopped"]),
    /** What the answer was asked about. */
    asked: Schema.String,
    run: Schema.Number,
    tick: Schema.Number,
    opened: Schema.String,
    focusSeq: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    query: "",
    active: -1,
    recents: [...INITIAL_RECENT] as ReadonlyArray<string>,
    answer: "none" as const,
    asked: "",
    run: 0,
    tick: 0,
    opened: "",
    focusSeq: 0
  }),
  update: {
    Typed: ($, { value }) =>
      $.evolve({ query: value, active: -1, answer: "none", asked: "", tick: 0, run: $.model.run + 1, opened: "" }),
    Moved: ($, { delta }) => {
      const count = entriesFor($.model.query, $.model.recents).length
      if (count === 0) return $.model
      const from = $.model.active
      const next = from < 0 ? (delta > 0 ? 0 : count - 1) : (from + delta + count) % count
      return $.evolve({ active: next })
    },
    Hovered: ($, { index }) => ($.model.active === index ? $.model : $.evolve({ active: index })),
    Chose: ($, { index }) => choose($, index),
    Entered: ($) => choose($, $.model.query.trim() === "" ? $.model.active : Math.max(0, $.model.active)),
    Escaped: ($) => {
      const m = $.model
      if (m.answer === "running") return $.evolve({ answer: "stopped" })
      if (m.answer !== "none") return $.evolve({ answer: "none", asked: "", tick: 0, run: m.run + 1 })
      if (m.query !== "") return $.evolve({ query: "", active: -1, opened: "" })
      return m
    },
    Cleared: ($) => $.evolve({ query: "", active: -1, answer: "none", asked: "", tick: 0, run: $.model.run + 1, opened: "", focusSeq: $.model.focusSeq + 1 }),
    Stopped: ($) => ($.model.answer === "running" ? $.evolve({ answer: "stopped" }) : $.model),
    Dismissed: ($) => $.evolve({ answer: "none", asked: "", tick: 0, run: $.model.run + 1, focusSeq: $.model.focusSeq + 1 }),
    Tick: ($, { n }) => {
      const m = $.model
      if (m.answer !== "running") return m
      const total = LEAD + answerPieces(m.asked).length
      return $.evolve(n >= total ? { tick: total, answer: "done" } : { tick: n })
    }
  },
  view: (h, model) => {
    const query = model.query
    const searching = query.trim() !== ""
    const entries = entriesFor(query, model.recents)
    const found = search(query)
    const pieces = model.answer === "none" ? [] : answerPieces(model.asked)
    const running = model.answer === "running"
    const shown = pieces.slice(0, Math.max(0, model.tick - LEAD))
    const optionId = (i: number) => `search-option-${i}`

    // ----- Rows -----
    const kbd = h.kbd
      .attr("class", "rounded border border-border px-1.5 py-0.5 font-mono text-[11px] leading-4 text-muted-foreground")
      .children("Enter")

    const row = (e: Entry, i: number) => {
      const active = model.active === i
      return h.div
        .key(`row-${i}-${e.type}-${textOf(e)}`)
        .attr("id", optionId(i))
        .attr("role", "option")
        .attr("aria-selected", active ? "true" : "false")
        .attr(
          "class",
          cn(
            "mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-3 transition-colors duration-100",
            e.type === "record" ? "min-h-[3.25rem] py-1.5" : "h-11",
            active ? "bg-secondary" : "hover:bg-secondary/50"
          )
        )
        .on("pointermove", Message.Hovered({ index: i }))
        .on("click", Message.Chose({ index: i }))
        .children(
          ...(e.type === "record"
            ? [
                h.span
                  .attr("class", "min-w-0 flex-1")
                  .children(
                    h.span.attr("class", "block truncate text-sm leading-5 text-foreground").children(...highlight(h, e.record.title, query)),
                    h.span.attr("class", "block truncate text-xs leading-4 text-muted-foreground").children(e.record.meta)
                  ),
                h.span
                  .attr("class", cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs", BADGE[e.record.kind].tint))
                  .children(BADGE[e.record.kind].label)
              ]
            : e.type === "ask"
            ? [
                Icon(h, SparklesIcon, { className: "size-4 shrink-0 text-primary" }),
                h.span.attr("class", "min-w-0 flex-1 truncate text-sm text-foreground").children(`Ask Fernhill about “${query.trim()}”`),
                kbd
              ]
            : [
                e.type === "recent"
                  ? Icon(h, ClockIcon, { className: "size-4 shrink-0 text-muted-foreground" })
                  : Icon(h, Search, { className: "size-4 shrink-0 text-muted-foreground" }),
                h.span.attr("class", "min-w-0 flex-1 truncate text-sm text-foreground").children(e.query)
              ])
        )
    }

    const label = (text: string) =>
      h.p.key(`label-${text}`).attr("class", "px-5 pb-1 pt-4 text-xs leading-4 text-muted-foreground").attr("role", "presentation").children(text)

    const listChildren: Array<unknown> = []
    if (!searching) {
      listChildren.push(label("Recent"))
      entries.forEach((e, i) => {
        if (e.type === "recent") listChildren.push(row(e, i))
      })
      listChildren.push(label("Try"))
      entries.forEach((e, i) => {
        if (e.type === "try") listChildren.push(row(e, i))
      })
    } else {
      const ask = entries[0]!
      listChildren.push(h.div.key("ask-wrap").attr("class", "pt-2").children(row(ask, 0)))
      for (const kind of KINDS) {
        const inKind = entries.map((e, i) => ({ e, i })).filter(({ e }) => e.type === "record" && e.record.kind === kind)
        if (inKind.length === 0) continue
        listChildren.push(label(kind))
        for (const { e, i } of inKind) listChildren.push(row(e, i))
      }
      if (found.length === 0) {
        listChildren.push(
          h.p.key("empty").attr("class", "px-5 pt-8 text-center text-sm text-muted-foreground").children("No records match. Ask Fernhill instead.")
        )
      }
    }

    // ----- The answer card -----
    const chip = (n: number) =>
      h.button
        .key(`cite-${n}`)
        .attr("type", "button")
        .attr("aria-label", `Record ${n}: ${found[n - 1]?.title ?? ""}`)
        .attr(
          "class",
          "ml-1 inline-flex size-5 -translate-y-px items-center justify-center rounded-full border border-border bg-background text-[11px] font-semibold tabular-nums leading-none text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )
        .on("click", Message.Hovered({ index: n }))
        .children(String(n))

    const answerBody: Array<unknown> = []
    shown.forEach((p, i) => {
      if ("t" in p) answerBody.push(p.t)
      else answerBody.push(h.span.key(`c-${i}`).attr("class", "whitespace-nowrap").children(chip(p.c)), " ")
    })
    if (running && shown.length > 0) {
      answerBody.push(h.span.key("caret").attr("aria-hidden", "true").attr("class", "ml-0.5 inline-block h-[1.05em] w-px translate-y-[0.2em] animate-pulse bg-primary"))
    }

    const answerCard =
      model.answer === "none"
        ? ""
        : h.div
            .key("answer")
            .attr("class", "mx-2 mt-2 flex items-start gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-3")
            .children(
              Icon(h, SparklesIcon, { className: cn("mt-0.5 size-4 shrink-0 text-primary", running && shown.length === 0 && "animate-pulse") }),
              h.p
                .attr("class", "min-h-5 min-w-0 flex-1 text-sm leading-5 text-foreground")
                .attr("aria-live", "polite")
                .children(
                  ...(shown.length === 0
                    ? [h.span.attr("class", "text-muted-foreground").children("Reading records")]
                    : (answerBody as never[]))
                ),
              h.div
                .attr("class", "flex shrink-0 items-center gap-1")
                .children(
                  running
                    ? Button(h, { variant: "ghost", size: "icon-sm", className: "size-7" })
                        .key("stop")
                        .attr("type", "button")
                        .attr("aria-label", "Stop the answer")
                        .on("click", Message.Stopped())
                        .children(StopGlyph(h, "size-2.5"))
                    : CopyButton(h, { key: "copy-answer", value: plainAnswer(pieces), label: "Copy the answer", className: "size-7" }),
                  Button(h, { variant: "ghost", size: "icon-sm", className: "size-7" })
                    .key("dismiss")
                    .attr("type", "button")
                    .attr("aria-label", "Dismiss the answer")
                    .on("click", Message.Dismissed())
                    .children(Icon(h, X, { className: "size-3.5" }))
                )
            )

    // ----- Footer -----
    const footer =
      running
        ? "Asking Fernhill"
        : model.answer === "stopped"
        ? "Answer stopped"
        : model.opened !== ""
        ? `Opened ${model.opened}`
        : searching
        ? `${found.length} ${found.length === 1 ? "result" : "results"}`
        : "Arrows move, Enter opens, Escape clears"

    return h.section
      .attr("class", "flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .attr("aria-label", "Search with answers")
      .onMount(Streamer({ run: model.run, on: running, total: LEAD + pieces.length, ms: WORD_MS }))
      .on(
        "keydown",
        ({ key }: { readonly key: string }) => (key === "Escape" ? Message.Escaped() : undefined),
        { preventDefault: false }
      )
      .children(
        h.div
          .attr("class", "flex items-center gap-3 border-b border-border px-4 py-[0.8125rem]")
          .onMount(FocusMover({ seq: model.focusSeq, target: "input" }))
          .children(
            Icon(h, Search, { className: "size-4 shrink-0 text-muted-foreground" }),
            Input(h, { className: "h-[2.125rem] flex-1 bg-background text-base" })
              .attr("data-focus", "input")
              .attr("role", "combobox")
              .attr("aria-label", "Search Fernhill")
              .attr("aria-expanded", "true")
              .attr("aria-controls", "search-listbox")
              .attr("aria-autocomplete", "list")
              .attr("aria-activedescendant", model.active >= 0 && model.active < entries.length ? optionId(model.active) : undefined)
              .attr("placeholder", "Search patients, bookings and guides")
              .attr("autocomplete", "off")
              .attr("spellcheck", "false")
              .value(query)
              .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
              .on(
                "keydown",
                ({ key }: { readonly key: string }) =>
                  key === "ArrowDown"
                    ? Message.Moved({ delta: 1 })
                    : key === "ArrowUp"
                    ? Message.Moved({ delta: -1 })
                    : key === "Enter"
                    ? Message.Entered()
                    : undefined,
                { preventDefault: true }
              ),
            searching
              ? Button(h, { variant: "ghost", size: "icon-sm", className: "size-7 shrink-0" })
                  .key("clear")
                  .attr("type", "button")
                  .attr("aria-label", "Clear the search")
                  .on("click", Message.Cleared())
                  .children(Icon(h, X, { className: "size-3.5" }))
              : ""
          ),
        h.div
          .attr("class", "h-[26rem] overflow-y-auto pb-2")
          .children(
            answerCard,
            h.div
              .attr("id", "search-listbox")
              .attr("role", "listbox")
              .attr("aria-label", searching ? "Results" : "Suggestions")
              .children(...(listChildren as never[]))
          ),
        h.p.attr("role", "status").attr("class", "border-t border-border px-4 py-2.5 text-xs leading-4 text-muted-foreground").children(footer)
      )
  }
})

// ----- Shared helpers ----------------------------------------------------------------

type Ctx = {
  readonly model: {
    readonly query: string
    readonly recents: ReadonlyArray<string>
    readonly run: number
  }
  readonly evolve: (patch: Record<string, unknown>) => unknown
}

/** Run what a row does: a recent or suggestion fills the box, Ask starts the answer, a record opens. */
function choose($: any, index: number) {
  const m = $.model as Ctx["model"]
  const entry = entriesFor(m.query, m.recents)[index]
  if (entry === undefined) return $.model
  const remember = (q: string) => [q, ...m.recents.filter((r) => r !== q)].slice(0, 4)
  if (entry.type === "recent" || entry.type === "try") {
    return $.evolve({ query: entry.query, active: -1, answer: "none", asked: "", tick: 0, run: m.run + 1, opened: "" })
  }
  if (entry.type === "ask") {
    return $.evolve({
      answer: "running",
      asked: m.query.trim(),
      tick: 0,
      run: m.run + 1,
      active: index,
      opened: "",
      recents: remember(m.query.trim())
    })
  }
  return $.evolve({ opened: entry.record.title, active: index, recents: remember(m.query.trim()) })
}

/** The title with the matched part marked. */
function highlight(h: Html.H<any>, text: string, query: string): ReadonlyArray<unknown> {
  const q = query.trim()
  const at = q === "" ? -1 : text.toLowerCase().indexOf(q.toLowerCase())
  if (at < 0) return [text]
  return [
    text.slice(0, at),
    h.mark.attr("class", "rounded-sm bg-amber-400/20 text-foreground").children(text.slice(at, at + q.length)),
    text.slice(at + q.length)
  ]
}

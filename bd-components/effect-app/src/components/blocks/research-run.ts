// Research run: the assistant plans and runs its searches, then writes a cited
// answer. Every claim carries numbered source chips; point at a chip (or tab
// to it) and its source lights up. All of it is canned sample text, streamed
// by one mount from an Effect Stream (see _ai-kit). Stop, Escape and the stop
// button in the input all interrupt that stream.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ArrowUp, Check, ChevronDown, ChevronUp } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { Caret, clock, Icon, makeStreamer, plural, RotateCcwIcon, SourceTile, StopGlyph } from "./_ai-kit"
import { CopyButton } from "./_devtools"

// ----- Sample data ---------------------------------------------------------------

interface Source {
  readonly title: string
  readonly kind: string
}

/** Sources are numbered once; an answer cites them by that number. */
const SOURCES: ReadonlyArray<Source> = [
  { title: "Booking log, Harbour Street", kind: "Bookings" },
  { title: "Booking log, Mill Lane", kind: "Bookings" },
  { title: "Replies to reminder texts", kind: "Messages" },
  { title: "Front desk notes", kind: "Notes" },
  { title: "Waitlist report, October", kind: "Report" },
  { title: "Clinic fee policy", kind: "Document" }
]

interface Step {
  readonly label: string
  readonly metric: string
  /** The sources this search reads, by number. */
  readonly sources: ReadonlyArray<number>
}

/** A piece of an answer: some words, or the citation chips that close a claim. */
type Piece = { readonly t: string } | { readonly c: ReadonlyArray<number> }

interface Run {
  readonly question: string
  readonly steps: ReadonlyArray<Step>
  readonly answer: ReadonlyArray<Piece>
}

/** A claim and the sources behind it, split into one piece per word, then the chips. */
const claim = (text: string, ...cites: ReadonlyArray<number>): ReadonlyArray<Piece> => [
  ...(text.match(/\S+\s*/g) ?? []).map((t) => ({ t })),
  { c: cites }
]

const MAIN: Run = {
  question: "Why do Harbour Street and Mill Lane lose so many bookings to late cancellations?",
  steps: [
    { label: "Late cancellations by clinic, last 90 days", metric: "412 bookings", sources: [1, 2] },
    { label: "Reasons patients gave when they cancelled", metric: "1,086 replies", sources: [3] },
    { label: "When reminder texts reached patients", metric: "2,240 texts", sources: [4] },
    { label: "Freed slots refilled from the waitlist", metric: "318 slots", sources: [5] },
    { label: "Cancellation fee rules at each clinic", metric: "4 pages", sources: [6] }
  ],
  answer: [
    ...claim("Both clinics lose about one booking in nine to a late cancellation, against one in sixteen at the other clinics. ", 1, 2),
    ...claim("Most of them come on Monday mornings, when the reminder text reaches the patient less than a day before the visit. ", 3),
    ...claim("Mill Lane patients often say they could not get time off work, and the front desk notes show few evening slots there. ", 4),
    ...claim("Harbour Street refills only a third of freed slots from its waitlist, so a cancellation usually becomes an empty room. ", 5),
    ...claim("Neither clinic charges a fee for cancelling more than 12 hours ahead, while the others set the line at 24 hours. ", 6)
  ]
}

/** Follow-up questions, offered as chips once a run is done. */
const FOLLOW_UPS: ReadonlyArray<Run> = [
  {
    question: "What would earlier reminder texts change?",
    steps: [
      { label: "Cancellations by hours of notice", metric: "412 bookings", sources: [1, 2] },
      { label: "Replies to reminders, by send time", metric: "2,240 texts", sources: [3] }
    ],
    answer: [
      ...claim("A text sent on Sunday morning instead of Sunday evening gives patients a full day to reply. ", 3),
      ...claim("Slots freed that early have time to be refilled from the waitlist before Monday opens. ", 1, 5)
    ]
  },
  {
    question: "How many evening slots does Mill Lane need?",
    steps: [
      { label: "Requests for visits after 5 pm at Mill Lane", metric: "187 requests", sources: [4] },
      { label: "Room use after 5 pm, Mill Lane", metric: "42 evenings", sources: [2] }
    ],
    answer: [
      ...claim("Patients asked for 187 visits after 5 pm last quarter, about 14 a week. ", 4),
      ...claim("Two rooms open until 8 pm on three evenings would cover them. ", 2)
    ]
  },
  {
    question: "Should both clinics move the fee line to 24 hours?",
    steps: [
      { label: "Cancellation fee rules at each clinic", metric: "4 pages", sources: [6] },
      { label: "Cancellations inside 24 hours, by clinic", metric: "412 bookings", sources: [1, 2] },
      { label: "How often the fee was waived", metric: "37 notes", sources: [4] }
    ],
    answer: [
      ...claim("Moving to 24 hours would match the other clinics and cover most of the late cancellations. ", 6, 1),
      ...claim("Front desk notes say staff often waive the fee, so the rule alone may change little. ", 4)
    ]
  }
]

/** A question typed into the box: matched by keyword, else this general run. */
const GENERAL = (question: string): Run => ({
  question,
  steps: [
    { label: "Bookings that match the question", metric: "412 bookings", sources: [1, 2] },
    { label: "Notes that mention it", metric: "68 notes", sources: [4] }
  ],
  answer: [
    ...claim("The sources point the same way: late cancellations cluster on Monday mornings and where evening slots are few. ", 1, 2),
    ...claim("The front desk notes say the same, and they suggest where to look next. ", 4)
  ]
})

const answerFor = (text: string): Run => {
  const q = text.toLowerCase()
  if (/remind|text/.test(q)) return { ...FOLLOW_UPS[0]!, question: text }
  if (/evening|slot|after 5/.test(q)) return { ...FOLLOW_UPS[1]!, question: text }
  if (/fee|24|policy/.test(q)) return { ...FOLLOW_UPS[2]!, question: text }
  return GENERAL(text)
}

// ----- The timeline of one run ---------------------------------------------------

/** Ticks one search takes; the answer starts writing near the end of the last one. */
const STEP_TICKS = 22
const ANSWER_LEAD = 6
const TICK_MS = 30

const answerStart = (run: Run) => (run.steps.length - 1) * STEP_TICKS + ANSWER_LEAD
const totalTicks = (run: Run) => answerStart(run) + run.answer.length
const stepsDone = (run: Run, tick: number) => Math.min(run.steps.length, Math.floor(tick / STEP_TICKS))
/** The pieces of the answer shown after `tick` ticks. */
const shownPieces = (run: Run, tick: number) => run.answer.slice(0, Math.max(0, tick - answerStart(run)))
const secondsAt = (tick: number) => Math.floor((tick * TICK_MS) / 1000)
const sourcesRead = (run: Run, done: number): ReadonlyArray<number> => {
  const read = new Set<number>()
  for (const s of run.steps.slice(0, done)) for (const n of s.sources) read.add(n)
  return [...read].sort((a, b) => a - b)
}
/** The numbers an answer cites, in order, each once. */
const cited = (run: Run): ReadonlyArray<number> => {
  const seen = new Set<number>()
  for (const p of run.answer) if ("c" in p) for (const n of p.c) seen.add(n)
  return [...seen].sort((a, b) => a - b)
}
const plainAnswer = (run: Run) =>
  run.answer.map((p) => ("t" in p ? p.t : ` [${p.c.join(", ")}] `)).join("").replace(/\s+/g, " ").replace(/ \[/g, " [").trim()

// ----- Component -------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Tick: { n: Schema.Number },
  Stopped: {},
  Restarted: {},
  Asked: { index: Schema.Number },
  Typed: { value: Schema.String },
  Submitted: {},
  ToggledSteps: {},
  Peek: { n: Schema.Number },
  Unpeek: {},
  Pinned: { n: Schema.Number }
})

const Streamer = makeStreamer("ResearchStreamer", (n) => Message.Tick({ n }))

export const ResearchRun = Html.component({
  name: "ResearchRunBlock",
  model: Schema.Struct({
    phase: Schema.Literals(["running", "done", "stopped"]),
    run: Schema.Number,
    tick: Schema.Number,
    /** Which question is on screen: -1 the first, 0..2 a chip, 3 a typed one. */
    which: Schema.Number,
    typed: Schema.String,
    stepsOpen: Schema.Boolean,
    draft: Schema.String,
    /** The source under the pointer or focus, and the source pinned by a click: 0 for none. */
    peek: Schema.Number,
    pinned: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    phase: "running" as const,
    run: 1,
    tick: 0,
    which: -1,
    typed: "",
    stepsOpen: true,
    draft: "",
    peek: 0,
    pinned: 0
  }),
  update: {
    Tick: ($, { n }) => {
      const m = $.model
      if (m.phase !== "running") return m
      const run = current(m.which, m.typed)
      return $.evolve(n >= totalTicks(run) ? { tick: totalTicks(run), phase: "done" } : { tick: n })
    },
    Stopped: ($) => ($.model.phase === "running" ? $.evolve({ phase: "stopped" }) : $.model),
    Restarted: ($) => $.evolve({ phase: "running", run: $.model.run + 1, tick: 0, peek: 0, pinned: 0 }),
    Asked: ($, { index }) =>
      $.evolve({ phase: "running", run: $.model.run + 1, tick: 0, which: index, typed: "", draft: "", peek: 0, pinned: 0 }),
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Submitted: ($) => {
      const text = $.model.draft.trim()
      if (text === "" || $.model.phase === "running") return $.model
      return $.evolve({ phase: "running", run: $.model.run + 1, tick: 0, which: 3, typed: text, draft: "", peek: 0, pinned: 0 })
    },
    ToggledSteps: ($) => $.evolve({ stepsOpen: !$.model.stepsOpen }),
    Peek: ($, { n }) => $.evolve({ peek: n }),
    Unpeek: ($) => $.evolve({ peek: 0 }),
    Pinned: ($, { n }) => $.evolve({ pinned: $.model.pinned === n ? 0 : n })
  },
  view: (h, model) => {
    const run = current(model.which, model.typed)
    const running = model.phase === "running"
    const done = model.phase === "done"
    const stopped = model.phase === "stopped"
    const tick = model.tick
    const finished = stepsDone(run, tick)
    const read = sourcesRead(run, done ? run.steps.length : finished)
    const pieces = shownPieces(run, tick)
    const writing = running && pieces.length > 0
    const active = model.peek || model.pinned
    const seconds = secondsAt(tick)
    const hasDraft = model.draft.trim() !== ""

    // ----- Header -----
    const statusText = running
      ? `Researching for ${clock(seconds)}, ${finished} of ${run.steps.length} searches done`
      : done
      ? `Researched in ${clock(seconds)}, ${plural(read.length, "source")} read`
      : `Stopped after ${clock(seconds)}`

    const statusIcon = done
      ? Icon(h, Check, { className: "size-3.5 text-success" })
      : h.span
          .attr("aria-hidden", "true")
          .attr(
            "class",
            cn("inline-block size-2 shrink-0 rounded-full", running ? "animate-pulse bg-blue-400" : "bg-muted-foreground")
          )

    const stepsToggle = Button(h, { variant: "ghost", className: "h-8 gap-2 px-3 text-sm font-semibold text-foreground" })
      .key("steps-toggle")
      .attr("type", "button")
      .attr("aria-expanded", model.stepsOpen ? "true" : "false")
      .attr("aria-controls", "research-steps")
      .on("click", Message.ToggledSteps())
      .children(model.stepsOpen ? "Hide steps" : "Show steps", Icon(h, model.stepsOpen ? ChevronUp : ChevronDown, { className: "size-3.5" }))

    const stop = Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold" })
      .key("stop")
      .attr("type", "button")
      .attr("aria-label", "Stop the research")
      .on("click", Message.Stopped())
      .children(StopGlyph(h), "Stop")

    // ----- Steps -----
    const stepRow = (s: Step, i: number) => {
      const isDone = i < finished || done
      const isActive = running && i === finished
      return h.li
        .key(`step-${i}`)
        .attr("class", "flex h-8 items-center gap-3")
        .children(
          h.span
            .attr("aria-hidden", "true")
            .attr(
              "class",
              cn(
                "inline-flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                isDone ? "border-success/30 bg-success/20 text-success" : "border-border text-transparent"
              )
            )
            .children(
              isDone
                ? Icon(h, Check, { className: "size-3" })
                : isActive
                ? h.span.attr("class", "size-1.5 animate-pulse rounded-full bg-blue-400")
                : ""
            ),
          h.span
            .attr("class", cn("min-w-0 flex-1 truncate text-sm transition-colors duration-300", isDone || isActive ? "text-foreground" : "text-muted-foreground/70"))
            .children(s.label, h.span.attr("class", "sr-only").children(isDone ? ", finished" : isActive ? ", running" : ", waiting")),
          h.span
            .attr("class", cn("shrink-0 text-xs tabular-nums text-muted-foreground transition-opacity duration-300", isDone ? "opacity-100" : "opacity-0"))
            .children(s.metric)
        )
    }

    const steps = h.div
      .key("steps")
      .attr("id", "research-steps")
      .attr("class", "mt-5 flex overflow-hidden rounded-xl border border-border bg-background")
      .children(
        h.ol.attr("aria-label", "Searches").attr("class", "flex min-w-0 flex-1 flex-col gap-0 px-4 py-4").children(...run.steps.map(stepRow)),
        h.div
          .attr("class", "w-52 shrink-0 border-l border-border px-4 py-4")
          .children(
            h.p
              .attr("class", "flex items-baseline gap-1.5")
              .children(
                h.span.attr("class", "text-3xl font-semibold leading-8 tabular-nums text-foreground").children(String(read.length)),
                h.span.attr("class", "text-sm text-muted-foreground").children(read.length === 1 ? "source read" : "sources read")
              ),
            h.ul
              .attr("aria-label", "Sources read")
              .attr("class", "mt-2 flex flex-wrap gap-1")
              .children(
                ...read.map((n) =>
                  h.li.key(`read-${n}`).children(
                    SourceTile(h, n, cn("size-5 rounded-[5px] text-[11px]", active === n && "ring-1 ring-foreground/60")).attr("title", SOURCES[n - 1]!.title)
                  )
                )
              )
          )
      )

    // ----- Answer -----
    const chip = (n: number) =>
      h.button
        .key(`cite-${n}`)
        .attr("type", "button")
        .attr("aria-label", `Source ${n}: ${SOURCES[n - 1]!.title}`)
        .attr("aria-pressed", model.pinned === n ? "true" : "false")
        .attr(
          "class",
          cn(
            "mx-0.5 inline-flex size-5 -translate-y-px items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums leading-none text-foreground transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            active === n ? "border-foreground/60 bg-secondary" : "border-border bg-background hover:bg-secondary"
          )
        )
        .on("pointerenter", Message.Peek({ n }))
        .on("pointerleave", Message.Unpeek())
        .on("focus", Message.Peek({ n }))
        .on("blur", Message.Unpeek())
        .on("click", Message.Pinned({ n }))
        .children(String(n))

    const answerChildren: Array<unknown> = []
    pieces.forEach((p, i) => {
      if ("t" in p) answerChildren.push(p.t)
      else answerChildren.push(h.span.key(`cites-${i}`).attr("class", "whitespace-nowrap").children(...p.c.map(chip)), " ")
    })
    if (writing) answerChildren.push(Caret(h))

    const showAnswer = pieces.length > 0
    const answer = h.p
      .key("answer")
      .attr("class", "text-[15px] leading-[29px] text-foreground")
      .children(...(answerChildren as never[]))

    const actions = h.div
      .key("actions")
      .attr("class", "mt-5 flex items-center gap-2")
      .children(
        CopyButton(h, {
          key: "copy-answer",
          value: plainAnswer(run),
          label: "Copy the answer",
          labelled: true,
          className: "h-8 border border-border px-3 text-sm font-semibold text-foreground"
        }),
        Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold" })
          .attr("type", "button")
          .on("click", Message.Restarted())
          .children(Icon(h, RotateCcwIcon, { className: "size-3.5" }), "Research again")
      )

    const sourceRow = (n: number) => {
      const s = SOURCES[n - 1]!
      return h.li.key(`source-${n}`).children(
        h.button
          .attr("type", "button")
          .attr("aria-label", `Source ${n}: ${s.title}, ${s.kind}`)
          .attr("aria-pressed", model.pinned === n ? "true" : "false")
          .attr(
            "class",
            cn(
              "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active === n ? "bg-secondary" : "hover:bg-secondary/60"
            )
          )
          .on("pointerenter", Message.Peek({ n }))
          .on("pointerleave", Message.Unpeek())
          .on("focus", Message.Peek({ n }))
          .on("blur", Message.Unpeek())
          .on("click", Message.Pinned({ n }))
          .children(
            SourceTile(h, n),
            h.span
              .attr("class", "min-w-0")
              .children(
                h.span.attr("class", "block truncate text-sm leading-5 text-foreground").children(s.title),
                h.span.attr("class", "block text-xs leading-4 text-muted-foreground").children(s.kind)
              )
          )
      )
    }

    const sources = h.div
      .key("sources")
      .attr("class", "mt-5")
      .children(
        h.p.attr("class", "text-xs leading-4 text-muted-foreground").children("Sources"),
        h.ul.attr("class", "-mx-2 mt-2 grid grid-cols-2 gap-x-6").children(...cited(run).map(sourceRow))
      )

    const chips = h.div
      .key("chips")
      .attr("class", "mt-5 flex flex-wrap gap-2")
      .children(
        ...FOLLOW_UPS.map((f, i) => ({ f, i }))
          .filter(({ i }) => i !== model.which)
          .map(({ f, i }) =>
            Button(h, { variant: "secondary", className: "h-9 border-transparent bg-secondary/60 px-3 text-sm font-semibold text-muted-foreground hover:text-foreground" })
              .key(`chip-${i}`)
              .attr("type", "button")
              .on("click", Message.Asked({ index: i }))
              .children(f.question)
          )
      )

    // ----- Follow-up box -----
    const send = Button(h, { variant: running ? "outline" : "default", size: "icon", className: cn("shrink-0", !running && !hasDraft && "opacity-40") })
      .key("send")
      .attr("type", "button")
      .attr("aria-label", running ? "Stop the research" : "Send the question")
      .attr("aria-disabled", !running && !hasDraft ? "true" : undefined)
      .on("click", running ? Message.Stopped() : Message.Submitted())
      .children(running ? StopGlyph(h) : Icon(h, ArrowUp, { className: "size-4" }))

    const box = h.div
      .attr("class", "mt-auto flex items-center gap-2 pt-6")
      .children(
        Input(h, { className: "h-10 flex-1 bg-background text-base" })
          .attr("aria-label", "Ask a follow-up")
          .attr("aria-describedby", "research-hint")
          .attr("placeholder", "Ask a follow-up")
          .attr("autocomplete", "off")
          .value(model.draft)
          .on("input", ({ value }: { readonly value: string }) => Message.Typed({ value }))
          .on("keydown", ({ key }: { readonly key: string }) => (key === "Enter" ? Message.Submitted() : undefined), { preventDefault: false }),
        send,
        h.span.attr("id", "research-hint").attr("class", "sr-only").children("Enter sends. Escape stops the research.")
      )

    return h.section
      .attr("class", "flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-card px-5 pb-5 pt-6 text-card-foreground")
      .attr("aria-label", "Research run")
      .onMount(Streamer({ run: model.run, on: running, total: totalTicks(run), ms: TICK_MS }))
      .on(
        "keydown",
        ({ key }: { readonly key: string }) => (key === "Escape" && running ? Message.Stopped() : undefined),
        { preventDefault: false }
      )
      .children(
        h.h2.attr("class", "text-lg font-semibold leading-7 text-foreground").children(run.question),
        h.div
          .attr("class", "mt-3 flex items-center justify-between gap-4")
          .children(
            h.p
              .attr("role", "status")
              .attr("class", "flex min-w-0 items-center gap-2 text-sm text-muted-foreground")
              .children(statusIcon, h.span.attr("class", "truncate").children(statusText)),
            h.div.attr("class", "flex shrink-0 items-center gap-2").children(stepsToggle, running ? stop : "")
          ),
        model.stepsOpen ? steps : "",
        h.div
          .attr("class", cn("mt-5 min-h-[9.75rem]"))
          .children(
            showAnswer ? answer : "",
            stopped
              ? h.div.key("again").attr("class", "mt-4").children(
                  Button(h, { variant: "outline", className: "h-8 gap-2 px-3 text-sm font-semibold" })
                    .attr("type", "button")
                    .on("click", Message.Restarted())
                    .children(Icon(h, RotateCcwIcon, { className: "size-3.5" }), "Start again")
                )
              : "",
            done ? actions : "",
            done ? sources : "",
            done ? chips : ""
          ),
        box
      )
  }
})

/** The run on screen: the first question, a chip's, or the typed one. */
function current(which: number, typed: string): Run {
  return which < 0 ? MAIN : which < FOLLOW_UPS.length ? FOLLOW_UPS[which]! : answerFor(typed)
}

import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Check, Icon, LoaderCircle } from "@/lib/icons"
import { define } from "@/lib/icons"
import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import SparklesNode from "lucide/dist/esm/icons/sparkles.js"

const Sparkles = define("sparkles", SparklesNode)

// Welcome survey: three quick questions after sign-up. Pick with the pointer,
// the arrow keys or the digits 1 to 4, or skip a question. Once the last one
// is answered the workspace sets itself up from the answers (visit types for
// the practice, calendars for the team, an import or reminders for how
// patients book today), and a summary lets you change any answer.

interface Option {
  readonly label: string
  readonly hint: string
}

interface Question {
  readonly title: string
  readonly hint: string
  readonly summary: string
  readonly options: ReadonlyArray<Option>
}

const QUESTIONS: ReadonlyArray<Question> = [
  {
    title: "What kind of practice do you run?",
    hint: "We set up visit types that fit your work.",
    summary: "What kind of practice do you run?",
    options: [
      { label: "Physiotherapy", hint: "Assessments, follow-ups, classes" },
      { label: "Dental", hint: "Check-ups, hygiene, treatment" },
      { label: "Talking therapy", hint: "Weekly sessions, intake calls" },
      { label: "General practice", hint: "Short visits, same-day slots" }
    ]
  },
  {
    title: "How many practitioners take bookings?",
    hint: "Each one gets a calendar of their own.",
    summary: "How many practitioners take bookings?",
    options: [
      { label: "Just me", hint: "One calendar" },
      { label: "2 to 5", hint: "A small team" },
      { label: "6 to 15", hint: "Several rooms" },
      { label: "More than 15", hint: "More than one site" }
    ]
  },
  {
    title: "How do patients book today?",
    hint: "We bring your existing bookings across.",
    summary: "How do patients book today?",
    options: [
      { label: "Phone calls", hint: "The front desk takes them" },
      { label: "Another booking site", hint: "We import the calendar" },
      { label: "A paper diary", hint: "We help you type it in" },
      { label: "Mostly walk-ins", hint: "Queue and same-day slots" }
    ]
  }
]

const PRACTICE_NAMES = ["physiotherapy", "dental", "talking therapy", "general practice"]
const CALENDARS = [1, 5, 15, 20]

/** What "" and "skip" mean in an answer slot. */
const UNANSWERED = ""
const SKIPPED = "skip"

/** The four setup tasks, worded from the answers. */
export const setupTasks = (answers: ReadonlyArray<string>): ReadonlyArray<string> => {
  const picked = (q: number) => (answers[q] === UNANSWERED || answers[q] === SKIPPED ? -1 : Number(answers[q]))
  const practice = picked(0)
  const team = picked(1)
  const booking = picked(2)
  const calendars = team < 0 ? 1 : CALENDARS[team]!
  return [
    `Add visit types for ${practice < 0 ? "your practice" : PRACTICE_NAMES[practice]}`,
    calendars === 1 ? "Create your calendar" : `Create ${calendars} practitioner calendars`,
    booking === 1 ? "Import bookings from your old site" : "Turn on text reminders",
    "Prepare your booking page"
  ]
}

/** One task finishes this often while the workspace sets up. */
const TASK_MS = 600

const Message = UiSchema.TaggedEnum({
  Picked: { index: Schema.Number, byArrow: Schema.Boolean },
  Continued: {},
  Skipped: {},
  WentBack: {},
  Changed: { question: Schema.Number },
  Ticked: {},
  Opened: {}
})

/** Ticks `Ticked` every `TASK_MS` while `running`; stops when it is false. */
const SetupClock = Mount.makeStream(
  "OnboardingSurveyClock",
  { args: { running: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setInterval> | undefined
        const apply = (args: { readonly running: boolean }) => {
          if (args.running && timer === undefined) {
            timer = setInterval(() => Queue.offerUnsafe(queue, Message.Ticked()), TASK_MS)
          } else if (!args.running && timer !== undefined) {
            clearInterval(timer)
            timer = undefined
          }
        }
        apply(first)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearInterval(timer)))
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => apply(next))))
      })
    )
)

/** Focuses its card when an arrow key moved the pick to it (and only then). */
const FocusOnArrow = Mount.make(
  "OnboardingSurveyFocusOnArrow",
  { args: { want: Schema.Boolean, seq: Schema.Number } },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let seen = first.seq
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq !== seen && next.want) requestAnimationFrame(() => node.focus())
          seen = next.seq
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/**
 * Keeps the section's keyboard shortcut reachable. A key only reaches the
 * section while focus is inside it, and the focused node is often replaced
 * or disabled when the panel swaps (Continue is disabled again on the next
 * question), which drops focus to the page without any event. When `at`
 * changes, focus that is on the page or inside the section moves to the
 * section itself, the way a wizard focuses its new step. Mounted on the panel
 * wrapper, which finds its section when it needs it (the section is not yet
 * its ancestor while it mounts).
 */
const KeepFocus = Mount.make(
  "OnboardingSurveyKeepFocus",
  { args: { at: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let seen = first.at
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.at === seen) return
          seen = next.at
          const section = node.closest("section")
          const active = document.activeElement
          if (section && (!active || active === document.body || section.contains(active))) {
            // After the swap has painted: the old focus target may still be in the DOM.
            requestAnimationFrame(() => {
              const now = document.activeElement
              if (!now || now === document.body || section.contains(now)) section.focus({ preventScroll: true })
            })
          }
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const Phase = Schema.Literals(["ask", "setup", "ready"])

export const OnboardingSurvey = Html.component({
  name: "OnboardingSurvey",
  model: Schema.Struct({
    phase: Phase,
    question: Schema.Number,
    answers: Schema.Array(Schema.String),
    /** A question reopened from the summary: Save answer returns there. */
    editing: Schema.Boolean,
    /** Tasks finished so far; one more tick after the last one opens the summary. */
    finished: Schema.Number,
    seq: Schema.Number,
    opening: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({
    phase: "ask" as const,
    question: 0,
    answers: ["", "", ""],
    editing: false,
    finished: 0,
    seq: 0,
    opening: false
  }),
  update: {
    Picked: ($, { index, byArrow }) => {
      if ($.model.phase !== "ask") return $.model
      const options = QUESTIONS[$.model.question]!.options.length
      if (index < 0 || index >= options) return $.model
      return $.evolve({
        answers: $.model.answers.map((a, q) => (q === $.model.question ? String(index) : a)),
        seq: byArrow ? $.model.seq + 1 : $.model.seq
      })
    },
    Continued: ($) => {
      const m = $.model
      if (m.phase !== "ask" || m.answers[m.question] === UNANSWERED) return m
      return advance($, m)
    },
    Skipped: ($) => {
      const m = $.model
      if (m.phase !== "ask") return m
      return advance(
        $,
        { ...m, answers: m.answers.map((a, q) => (q === m.question ? SKIPPED : a)) }
      )
    },
    WentBack: ($) => {
      const m = $.model
      if (m.phase !== "ask") return m
      if (m.editing) return $.evolve({ phase: "ready" as const, editing: false })
      return m.question === 0 ? m : $.evolve({ question: m.question - 1 })
    },
    Changed: ($, { question }) => ($.model.phase === "ready" ? $.evolve({ phase: "ask" as const, question, editing: true }) : $.model),
    Ticked: ($) => {
      if ($.model.phase !== "setup") return $.model
      const total = setupTasks($.model.answers).length
      return $.model.finished >= total
        ? $.evolve({ phase: "ready" as const })
        : $.evolve({ finished: $.model.finished + 1 })
    },
    Opened: ($) => ($.model.phase === "ready" ? $.evolve({ opening: true }) : $.model)
  },
  view: (h, model) => {
    const q = QUESTIONS[model.question]!
    const answer = model.answers[model.question]!
    const picked = answer === UNANSWERED || answer === SKIPPED ? -1 : Number(answer)
    const total = QUESTIONS.length
    const tasks = setupTasks(model.answers)
    const reduced = reducedMotion()

    const status =
      model.phase === "ask" ? `Step ${model.question + 1} of ${total}` : model.phase === "setup" ? "Setting up" : "Ready"
    const progress = model.phase === "ask" ? (model.question + 1) / (total + 1) : 1

    const enter = {
      initial: reduced ? (false as const) : { opacity: 0, x: 12 },
      animate: { opacity: 1, x: 0 },
      transition: { duration: 0.25, ease: [0.23, 1, 0.32, 1] as const }
    }

    const panel = (key: string) =>
      h.div.key(key).class("flex flex-col gap-4 pb-1").style(firstStyle(enter)).onMount(motion(enter))

    const ask = panel(`ask-${model.question}`).children(
      h.div.children(
        h.h3.attr("id", "onboarding-survey-question").class("text-lg font-semibold").children(q.title),
        h.p.class("text-sm text-muted-foreground").children(`${q.hint} Press 1 to ${q.options.length} to pick.`)
      ),
      h.div
        .attr("role", "radiogroup")
        .attr("aria-labelledby", "onboarding-survey-question")
        .class("grid gap-2 @lg:grid-cols-2")
        .children(
          q.options.map((o, i) => {
            const on = picked === i
            // The pick holds the one tab stop; with none, the first card does.
            const stop = on || (picked < 0 && i === 0)
            return h.div
              .key(`option-${model.question}-${i}`)
              .attrs({
                role: "radio",
                "aria-checked": on ? "true" : "false",
                "aria-keyshortcuts": String(i + 1),
                tabindex: stop ? "0" : "-1"
              })
              .class(
                cn(
                  "relative isolate flex cursor-pointer items-center gap-3 rounded-xl border p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors",
                  on ? "border-blue-400" : "border-border hover:border-foreground/30"
                )
              )
              .on("click", Message.Picked({ index: i, byArrow: false }))
              .on(
                "keydown",
                ({ key }) => {
                  const n = q.options.length
                  if (key === " " || key === "Enter") return Message.Picked({ index: i, byArrow: false })
                  if (/^[1-9]$/.test(key)) return Number(key) <= n ? Message.Picked({ index: Number(key) - 1, byArrow: false }) : undefined
                  if (key === "ArrowDown" || key === "ArrowRight") return Message.Picked({ index: (i + 1) % n, byArrow: true })
                  if (key === "ArrowUp" || key === "ArrowLeft") return Message.Picked({ index: (i + n - 1) % n, byArrow: true })
                  return undefined
                },
                { preventDefault: true }
              )
              .onMount(FocusOnArrow({ want: on, seq: model.seq }))
              .children(
                h.span.attr("aria-hidden", "true").class(cn("absolute inset-0 -z-10 rounded-xl", on && "bg-blue-400/10")),
                h.span
                  .attr("aria-hidden", "true")
                  .class(
                    cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums",
                      on ? "border-transparent bg-blue-400 text-primary-foreground" : "border-border text-muted-foreground"
                    )
                  )
                  .children(String(i + 1)),
                h.span.class("flex min-w-0 flex-col").children(
                  h.span.class("text-sm font-medium").children(o.label),
                  h.span.class("text-xs text-muted-foreground").children(o.hint)
                )
              )
          })
        )
    )

    const setup = panel("setup").children(
      h.div.children(
        h.h3.class("flex items-center gap-2 text-lg font-semibold").children(
          Icon(h, Sparkles, { className: "size-4 text-blue-400" }),
          "Setting up your workspace"
        ),
        h.p.class("text-sm text-muted-foreground").children("This takes a few seconds.")
      ),
      h.ul.class("flex flex-col gap-2.5").children(
        tasks.map((task, i) => {
          const done = model.finished > i
          const active = model.finished === i
          return h.li
            .key(`task-${i}`)
            .class(cn("flex items-center gap-3 text-sm motion-safe:transition-colors", done || active ? "text-foreground" : "text-muted-foreground"))
            .children(
              h.span
                .attr("aria-hidden", "true")
                .class(
                  cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border motion-safe:transition-colors",
                    done ? "border-green-400 bg-green-400 text-background" : "border-border"
                  )
                )
                .children(
                  done
                    ? Icon(h, Check, { className: "size-3", strokeWidth: 3 })
                    : active
                      ? Icon(h, LoaderCircle, { className: "size-3.5 motion-safe:animate-spin" })
                      : ""
                ),
              task
            )
        })
      ),
      h.p
        .attr("role", "status")
        .class("sr-only")
        .children(model.finished > 0 ? `${tasks[Math.min(model.finished, tasks.length) - 1]}, done.` : "")
    )

    const label = (qi: number) => {
      const a = model.answers[qi]!
      return a === SKIPPED ? "Skipped" : a === UNANSWERED ? "Skipped" : QUESTIONS[qi]!.options[Number(a)]!.label
    }

    const ready = panel("ready").children(
      h.div.children(
        h.h3.class("text-lg font-semibold").children("You are all set"),
        h.p.class("text-sm text-muted-foreground").children("Change any answer and we adjust your workspace.")
      ),
      h.dl.class("flex flex-col rounded-xl border border-border py-1").children(
        QUESTIONS.map((qq, i) =>
          h.div.key(`summary-${i}`).class("flex items-center justify-between gap-3 px-4 py-2").children(
            h.div.class("min-w-0").children(
              h.dt.class("text-xs text-muted-foreground").children(qq.summary),
              h.dd.class("text-sm font-medium").children(label(i))
            ),
            Button(h, { variant: "ghost", size: "sm", className: "text-sm text-foreground" })
              .attr("aria-label", `Change: ${qq.summary}`)
              .attr("disabled", model.opening ? "" : undefined)
              .on("click", Message.Changed({ question: i }))
              .children("Change")
          )
        )
      )
    )

    return h.section
      .class("@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm outline-none")
      .attr("aria-labelledby", "onboarding-survey-title")
      // Focusable (not a tab stop) so a click on the heading or empty space
      // keeps focus inside the section, where the digit shortcut can hear it.
      .attr("tabindex", "-1")
      .onMount(SetupClock({ running: model.phase === "setup" }))
      .on("keydown", ({ key }) => {
        if (model.phase !== "ask" || !/^[1-9]$/.test(key)) return undefined
        const index = Number(key) - 1
        return index < q.options.length ? Message.Picked({ index, byArrow: false }) : undefined
      })
      .children(
        h.header.class("flex flex-col gap-3 border-b border-border px-5 py-4").children(
          h.div.class("flex items-center justify-between gap-3").children(
            h.h2.attr("id", "onboarding-survey-title").class("text-base font-semibold").children("Welcome to Fernhill"),
            h.span.class("text-xs tabular-nums text-muted-foreground").children(status)
          ),
          h.div
            .attrs({
              role: "progressbar",
              "aria-label": "Survey progress",
              "aria-valuemin": "0",
              "aria-valuemax": "100",
              "aria-valuenow": String(Math.round(progress * 100))
            })
            .class("h-1.5 overflow-hidden rounded-full bg-muted")
            .children(
              h.span
                .class("block h-full origin-left rounded-full bg-blue-400 motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out")
                .style({ transform: `scaleX(${progress})` })
            )
        ),
        h.div.class("p-5").onMount(KeepFocus({ at: `${model.phase}-${model.question}` })).children(model.phase === "ask" ? ask : model.phase === "setup" ? setup : ready),
        model.phase === "ask"
          ? h.footer.key("footer-ask").class("flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-4").children(
            Button(h, { variant: "ghost", className: "text-sm" })
              .key("back")
              .attr("disabled", model.question === 0 && !model.editing ? "" : undefined)
              .on("click", Message.WentBack())
              .children("Back"),
            h.div.class("flex gap-2").children(
              Button(h, { variant: "ghost", className: "text-sm text-foreground" })
                .key("skip")
                .on("click", Message.Skipped())
                .children("Skip"),
              Button(h, { variant: "default", className: "text-sm" })
                .key("continue")
                .attr("disabled", picked < 0 ? "" : undefined)
                .on("click", Message.Continued())
                .children(model.editing ? "Save answer" : "Continue")
            )
          )
          : model.phase === "ready"
            ? h.footer.key("footer-ready").class("flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-4").children(
              h.p.attr("role", "status").class("text-sm text-muted-foreground").children(model.opening ? "Opening your workspace." : ""),
              Button(h, { variant: "default", className: "text-sm" })
                .key("open")
                .attr("disabled", model.opening ? "" : undefined)
                .on("click", Message.Opened())
                .children("Open my workspace")
            )
            : null
      )
  }
})

type ModelLike = {
  readonly phase: "ask" | "setup" | "ready"
  readonly question: number
  readonly answers: ReadonlyArray<string>
  readonly editing: boolean
  readonly finished: number
  readonly seq: number
  readonly opening: boolean
}

/** Moves on from an answered or skipped question: back to the summary when editing, else the next question or the setup. */
const advance = ($: { readonly evolve: (patch: any) => any }, m: ModelLike) => {
  if (m.editing) return $.evolve({ answers: m.answers, phase: "ready" as const, editing: false })
  if (m.question < QUESTIONS.length - 1) return $.evolve({ answers: m.answers, question: m.question + 1 })
  return $.evolve({ answers: m.answers, phase: "setup" as const, finished: 0 })
}

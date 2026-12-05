// Goal planner: turn a goal into a streamed task plan, reorder it (drag the
// grip or use Up and Down on it), edit or redraft a task, and check the ship
// date against the deadline. The stream is simulated: a timer reveals the
// plan one word at a time.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  Chip,
  CircleCheckIcon,
  CornerDownRightIcon,
  FocusMover,
  GripVerticalIcon,
  Icon,
  makeTicker,
  PencilIcon,
  PEOPLE,
  RotateCcwIcon,
  SparklesIcon,
  SquareIcon
} from "./_planner"

// ----- Plans -----------------------------------------------------------------

const DEFAULT_GOAL = "Let patients join a waitlist for cancelled slots"
/** Two people work in parallel, so the plan takes half its effort in working days. */
const TEAM = 2
/** The plan starts Monday, November 16, 2026. */
const START = Date.UTC(2026, 10, 16)
const DEADLINE_DAY = 15
const WORD_MS = 80
const SEND_MS = 450

const Task = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  days: Schema.Number,
  after: Schema.NullOr(Schema.String),
  owner: Schema.String,
  /** How many times the task has been redrafted. */
  drafts: Schema.Number
})
type Task = typeof Task.Type

interface Alt {
  readonly title: string
  readonly days: number
}
interface Template {
  readonly id: string
  readonly title: string
  readonly days: number
  readonly after: string | null
  readonly owner: string
  readonly alts: ReadonlyArray<Alt>
}

const defaultPlan: ReadonlyArray<Template> = [
  {
    id: "p1", title: "Map how front desks fill a cancelled slot today", days: 2, after: null, owner: "noor",
    alts: [{ title: "Sit with two front desks for a morning of cancellations", days: 1 }, { title: "Review last month's cancelled slots and who filled them", days: 2 }]
  },
  {
    id: "p2", title: "Store a waitlist per practitioner and visit type", days: 4, after: "p1", owner: "kofi",
    alts: [{ title: "Design the waitlist table and who may see it", days: 3 }, { title: "Prototype the waitlist on one practitioner", days: 2 }]
  },
  {
    id: "p3", title: "Let patients join the waitlist from the booking page", days: 5, after: "p2", owner: "ines",
    alts: [{ title: "Add a join button to the booking page", days: 4 }, { title: "Let patients join from the confirmation email", days: 5 }]
  },
  {
    id: "p4", title: "Text the first patient in line when a slot opens", days: 4, after: "p2", owner: "lena",
    alts: [{ title: "Send one text to the first patient when a slot opens", days: 3 }, { title: "Notify the whole waitlist and let the fastest reply win", days: 5 }]
  },
  {
    id: "p5", title: "Give the slot to whoever replies yes first", days: 3, after: "p4", owner: "kofi",
    alts: [{ title: "Hold the slot for ten minutes after a yes", days: 2 }, { title: "Release the slot to the next patient on a no", days: 3 }]
  },
  {
    id: "p6", title: "Pilot at Harbour Street and measure filled slots", days: 5, after: "p5", owner: "tomas",
    alts: [{ title: "Run a two-week pilot at Harbour Street", days: 5 }, { title: "Pilot at Harbour Street and compare no-shows", days: 6 }]
  }
]

/** A plan for any other goal: the same shape, worded around the goal. */
const planFor = (goal: string): ReadonlyArray<Template> => {
  if (goal.trim().toLowerCase() === DEFAULT_GOAL.toLowerCase()) return defaultPlan
  const phrase = goal.trim().replace(/[.!?]+$/, "").replace(/^./, (c) => c.toLowerCase()).slice(0, 44).trim()
  return [
    { id: "p1", title: `Find out how clinics handle "${phrase}" today`, days: 2, after: null, owner: "noor",
      alts: [{ title: `Interview two front desks about "${phrase}"`, days: 1 }, { title: "Read last month's requests on the same topic", days: 2 }] },
    { id: "p2", title: "Write down the rules and the data the change needs", days: 3, after: "p1", owner: "kofi",
      alts: [{ title: "Sketch the screens and the data in one page", days: 2 }, { title: "List the edge cases with a practitioner", days: 3 }] },
    { id: "p3", title: "Build the first version behind a setting", days: 5, after: "p2", owner: "ines",
      alts: [{ title: "Build the smallest slice that works end to end", days: 4 }, { title: "Build it for one clinic first", days: 5 }] },
    { id: "p4", title: "Add messages and reminders where patients see it", days: 4, after: "p2", owner: "lena",
      alts: [{ title: "Write the texts and emails patients receive", days: 3 }, { title: "Add a reminder the day before", days: 4 }] },
    { id: "p5", title: "Test with two clinics and fix what they find", days: 3, after: "p4", owner: "kofi",
      alts: [{ title: "Watch two front desks use it for a day", days: 2 }, { title: "Run a test week and log every snag", days: 3 }] },
    { id: "p6", title: "Pilot at Harbour Street and measure the result", days: 5, after: "p5", owner: "tomas",
      alts: [{ title: "Run a two-week pilot and compare the numbers", days: 5 }, { title: "Pilot at Harbour Street and gather feedback", days: 6 }] }
  ]
}

// ----- Dates and numbers -----------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
/** The date of the nth working day (1 is the start day). */
const workingDay = (n: number) => {
  const offset = Math.floor((Math.max(1, n) - 1) / 5) * 7 + ((Math.max(1, n) - 1) % 5)
  const d = new Date(START + offset * 86_400_000)
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`
}
const wordsOf = (title: string) => title.split(" ").filter(Boolean)
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const move = <T>(list: ReadonlyArray<T>, from: number, to: number): Array<T> => {
  const next = [...list]
  const [taken] = next.splice(from, 1)
  if (taken !== undefined) next.splice(Math.max(0, Math.min(next.length, to)), 0, taken)
  return next
}

// ----- Component -------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  GoalEdited: { value: Schema.String },
  Submitted: {},
  Stopped: {},
  Tick: {},
  Moved: { id: Schema.String, to: Schema.Number },
  Stepped: { id: Schema.String, delta: Schema.Number },
  EditStarted: { id: Schema.String },
  EditTyped: { value: Schema.String },
  EditCommitted: {},
  EditCancelled: {},
  Redrafted: { id: Schema.String },
  Sent: {}
})

const Ticker = makeTicker("TaskBreakdownTicker", Message.Tick())

/**
 * Drags a task by its grip. The row follows the pointer; when the pointer
 * passes the middle of a neighbour the component is told the row's new place,
 * and the row's offset is worked out again against its new natural place.
 */
const RowDrag = behavior(
  "TaskBreakdownRowDrag",
  {},
  ({ node, send }) => {
    let drag: { row: HTMLElement; id: string; grab: number; pointerId: number } | null = null
    const rows = () => [...node.children].filter((c): c is HTMLElement => c instanceof HTMLElement)

    const down = (event: PointerEvent) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return
      const grip = event.target.closest<HTMLElement>("[data-grip]")
      const row = grip?.closest<HTMLElement>("li")
      if (grip === null || grip === undefined || row === null || row === undefined || grip.dataset.grip === undefined) return
      drag = { row, id: grip.dataset.grip, grab: event.clientY - row.getBoundingClientRect().top, pointerId: event.pointerId }
      row.dataset.dragging = "true"
      node.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      if (drag === null) return
      const { row, grab } = drag
      row.style.transform = "none"
      const natural = row.getBoundingClientRect()
      const top = event.clientY - grab
      row.style.transform = `translateY(${top - natural.top}px)`
      const center = top + natural.height / 2
      const others = rows().filter((r) => r !== row)
      const to = others.filter((r) => {
        const box = r.getBoundingClientRect()
        return box.top + box.height / 2 < center
      }).length
      if (to !== rows().indexOf(row)) send(Message.Moved({ id: drag.id, to }) as never)
    }
    const up = (event: PointerEvent) => {
      if (drag === null) return
      drag.row.style.transform = ""
      delete drag.row.dataset.dragging
      if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId)
      drag = null
    }
    node.addEventListener("pointerdown", down)
    node.addEventListener("pointermove", move)
    node.addEventListener("pointerup", up)
    node.addEventListener("pointercancel", up)
    return () => {
      node.removeEventListener("pointerdown", down)
      node.removeEventListener("pointermove", move)
      node.removeEventListener("pointerup", up)
      node.removeEventListener("pointercancel", up)
    }
  },
  { restart: false }
)

export const TaskBreakdown = Html.component({
  name: "TaskBreakdownBlock",
  model: Schema.Struct({
    goal: Schema.String,
    phase: Schema.Literals(["idle", "streaming", "done"]),
    tick: Schema.Number,
    tasks: Schema.Array(Task),
    redraft: Schema.NullOr(Schema.Struct({ id: Schema.String, words: Schema.Number, title: Schema.String, days: Schema.Number })),
    editing: Schema.NullOr(Schema.Struct({ id: Schema.String, draft: Schema.String })),
    sent: Schema.Number,
    sending: Schema.Boolean,
    alts: Schema.Record(Schema.String, Schema.Array(Schema.Struct({ title: Schema.String, days: Schema.Number }))),
    focusSeq: Schema.Number,
    focusTarget: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    goal: DEFAULT_GOAL,
    phase: "idle" as const,
    tick: 0,
    tasks: [],
    redraft: null,
    editing: null,
    sent: 0,
    sending: false,
    alts: {},
    focusSeq: 0,
    focusTarget: ""
  }),
  update: {
    GoalEdited: ($, { value }) => $.evolve({ goal: value }),
    Submitted: ($) => {
      if ($.model.phase === "streaming" || $.model.goal.trim() === "") return $.model
      const plan = planFor($.model.goal)
      const alts: Record<string, ReadonlyArray<Alt>> = {}
      for (const t of plan) alts[t.id] = t.alts
      return $.evolve({
        phase: "streaming",
        tick: 0,
        tasks: plan.map((t) => ({ id: t.id, title: t.title, days: t.days, after: t.after, owner: t.owner, drafts: 0 })),
        redraft: null,
        editing: null,
        sent: 0,
        sending: false,
        alts
      })
    },
    Stopped: ($) => {
      // Keep the tasks that finished writing.
      let left = $.model.tick
      const kept: Array<Task> = []
      for (const t of $.model.tasks) {
        const n = wordsOf(t.title).length
        if (left < n) break
        kept.push(t)
        left -= n
      }
      return $.evolve({ phase: "done", tasks: kept.map((t) => (t.after !== null && !kept.some((k) => k.id === t.after) ? { ...t, after: null } : t)) })
    },
    Tick: ($) => {
      const m = $.model
      if (m.phase === "streaming") {
        const total = m.tasks.reduce((sum, t) => sum + wordsOf(t.title).length, 0)
        const tick = m.tick + 1
        return $.evolve(tick >= total ? { tick, phase: "done" } : { tick })
      }
      if (m.redraft !== null) {
        const words = m.redraft.words + 1
        const { id, title, days } = m.redraft
        if (words < wordsOf(title).length) return $.evolve({ redraft: { ...m.redraft, words } })
        return $.evolve({ redraft: null, tasks: m.tasks.map((t) => (t.id === id ? { ...t, title, days, drafts: t.drafts + 1 } : t)) })
      }
      if (m.sending) {
        const sent = m.sent + 1
        return $.evolve({ sent, sending: sent < m.tasks.length })
      }
      return m
    },
    Moved: ($, { id, to }) => {
      const from = $.model.tasks.findIndex((t) => t.id === id)
      return from < 0 || from === to ? $.model : $.evolve({ tasks: move($.model.tasks, from, to) })
    },
    Stepped: ($, { id, delta }) => {
      const from = $.model.tasks.findIndex((t) => t.id === id)
      const to = from + delta
      if (from < 0 || to < 0 || to >= $.model.tasks.length) return $.model
      return $.evolve({ tasks: move($.model.tasks, from, to), focusSeq: $.model.focusSeq + 1, focusTarget: `grip-${id}` })
    },
    EditStarted: ($, { id }) => {
      const t = $.model.tasks.find((x) => x.id === id)
      return t === undefined
        ? $.model
        : $.evolve({ editing: { id, draft: t.title }, focusSeq: $.model.focusSeq + 1, focusTarget: "edit" })
    },
    EditTyped: ($, { value }) => ($.model.editing === null ? $.model : $.evolve({ editing: { ...$.model.editing, draft: value } })),
    EditCommitted: ($) => {
      const e = $.model.editing
      if (e === null) return $.model
      const title = e.draft.trim()
      return $.evolve({
        editing: null,
        tasks: title === "" ? $.model.tasks : $.model.tasks.map((t) => (t.id === e.id ? { ...t, title } : t)),
        focusSeq: $.model.focusSeq + 1,
        focusTarget: `edit-${e.id}`
      })
    },
    EditCancelled: ($) =>
      $.model.editing === null
        ? $.model
        : $.evolve({ editing: null, focusSeq: $.model.focusSeq + 1, focusTarget: `edit-${$.model.editing.id}` }),
    Redrafted: ($, { id }) => {
      const t = $.model.tasks.find((x) => x.id === id)
      const options = $.model.alts[id] ?? []
      const next = options[t === undefined ? 0 : t.drafts % Math.max(1, options.length)]
      if (t === undefined || next === undefined || $.model.redraft !== null) return $.model
      return $.evolve({ redraft: { id, words: 0, title: next.title, days: next.days }, editing: null })
    },
    Sent: ($) => ($.model.sending || $.model.tasks.length === 0 ? $.model : $.evolve({ sent: 0, sending: true }))
  },
  view: (h, model) => {
    const streaming = model.phase === "streaming"
    const redrafting = model.redraft !== null
    const busy = streaming || redrafting || model.sending

    // What the stream has written so far: tasks in full, and one in progress.
    const written: Array<{ readonly task: Task; readonly words: number }> = []
    if (streaming) {
      let left = model.tick
      for (const task of model.tasks) {
        if (left <= 0) break
        const words = Math.min(left, wordsOf(task.title).length)
        written.push({ task, words })
        left -= words
      }
    } else {
      for (const task of model.tasks) written.push({ task, words: wordsOf(task.title).length })
    }
    const finished = written.filter((w) => w.words === wordsOf(w.task.title).length).map((w) => w.task)
    const effort = (streaming ? model.tasks : model.tasks).reduce((sum, t) => sum + t.days, 0)
    const workDays = Math.ceil(finished.reduce((sum, t) => sum + t.days, 0) / TEAM)
    const spare = DEADLINE_DAY - workDays
    const scale = Math.max(workDays, DEADLINE_DAY) * 1.1
    const late = spare < 0
    const sentAll = model.tasks.length > 0 && model.sent >= model.tasks.length && !model.sending

    const stat = (label: string, value: unknown[]) =>
      h.div.children(
        h.dt.attr("class", "text-xs text-muted-foreground").children(label),
        h.dd.attr("class", "text-lg font-semibold tabular-nums").children(...(value as Array<any>))
      )

    const stats = h.dl.attr("class", "grid grid-cols-2 gap-3 text-sm").children(
      stat("Tasks", [String(model.tasks.length)]),
      stat("Effort", [`${plural(effort, "day", "days")} `, h.span.attr("class", "text-sm font-normal text-muted-foreground").children(`across ${TEAM} people`)])
    )

    const verdict = h.div.attr("class", "flex flex-col gap-2").children(
      h.p.attr("class", "text-sm").attr("aria-live", "polite").children(
        workDays === 0
          ? h.span.attr("class", "text-muted-foreground").children("Drafting the plan")
          : h.span.attr("class", cn("font-medium", late ? "text-amber-300" : "text-emerald-400")).children(`Ships ${workingDay(workDays)}`),
        workDays === 0
          ? ""
          : h.span
              .attr("class", "text-muted-foreground")
              .children(
                late
                  ? `, ${plural(-spare, "working day", "working days")} after the deadline`
                  : spare === 0
                  ? ", right on the deadline"
                  : `, ${plural(spare, "working day", "working days")} to spare`
              )
      ),
      h.div.attr("aria-hidden", "true").attr("class", "relative h-2 rounded-full").children(
        h.span.attr("class", "absolute inset-0 rounded-full bg-muted-foreground/20"),
        h.span
          .attr("class", cn("absolute inset-y-0 left-0 w-full origin-left rounded-full transition-transform duration-500", late ? "bg-amber-400" : "bg-emerald-500"))
          .style({ transform: `scaleX(${workDays / scale})` }),
        h.span
          .attr("class", "absolute -inset-y-1.5 w-0.5 rounded-full bg-foreground")
          .style({ left: `${(DEADLINE_DAY / scale) * 100}%` })
      ),
      h.div.attr("aria-hidden", "true").attr("class", "relative h-4 text-xs text-muted-foreground").children(
        h.span.attr("class", "absolute left-0").children(workingDay(1)),
        h.span
          .attr("class", "absolute -translate-x-1/2")
          .style({ left: `${(DEADLINE_DAY / scale) * 100}%` })
          .children(`Deadline ${workingDay(DEADLINE_DAY)}`)
      )
    )

    const row = (entry: { readonly task: Task; readonly words: number }, index: number) => {
      const { task } = entry
      const words = wordsOf(task.title)
      const typing = model.redraft !== null && model.redraft.id === task.id
      const shownWords = typing ? wordsOf(model.redraft!.title).slice(0, model.redraft!.words).join(" ") : words.slice(0, entry.words).join(" ")
      const complete = !typing && entry.words === words.length
      const owner = PEOPLE[task.owner]
      const depIndex = task.after === null ? -1 : model.tasks.findIndex((t) => t.id === task.after)
      const later = depIndex > index
      const editing = model.editing !== null && model.editing.id === task.id
      const created = model.sent > index
      const showActions = complete && !model.sending && !streaming
      const showStatus = model.sending || model.sent > 0

      return h.li
        .key(`task-${task.id}`)
        .attr(
          "class",
          cn(
            "relative flex items-start gap-2 rounded-xl border border-border bg-card px-2 py-2.5",
            "data-[dragging=true]:z-10 data-[dragging=true]:shadow-lg",
            complete ? "" : "text-muted-foreground"
          )
        )
        .children(
          h.button
            .attr("type", "button")
            .attr("data-grip", task.id)
            .attr("data-focus", `grip-${task.id}`)
            .attr("disabled", streaming || model.sending ? "" : undefined)
            .attr("aria-label", `Move task ${index + 1}, ${task.title}. Use up and down.`)
            .attr(
              "class",
              "mt-0.5 grid size-6 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing disabled:cursor-default disabled:opacity-50"
            )
            .on(
              "keydown",
              ({ key }: { readonly key: string }) =>
                key === "ArrowUp"
                  ? Message.Stepped({ id: task.id, delta: -1 })
                  : key === "ArrowDown"
                  ? Message.Stepped({ id: task.id, delta: 1 })
                  : undefined,
              { preventDefault: true }
            )
            .children(Icon(h, GripVerticalIcon, { size: 16 })),
          h.span.attr("class", "w-5 shrink-0 pt-1 text-xs font-medium tabular-nums text-muted-foreground").children(String(index + 1)),
          h.div.attr("class", "flex min-w-0 flex-1 flex-col gap-1.5").children(
            editing
              ? Input(h, { className: "h-9 bg-background text-base" })
                  .attr("data-focus", "edit")
                  .attr("aria-label", `Task ${index + 1} title`)
                  .attr("autocomplete", "off")
                  .value(model.editing!.draft)
                  .on("input", ({ value }: { readonly value: string }) => Message.EditTyped({ value }))
                  .on(
                    "keydown",
                    ({ key }: { readonly key: string }) =>
                      key === "Enter" ? Message.EditCommitted() : key === "Escape" ? Message.EditCancelled() : undefined,
                    { preventDefault: true }
                  )
                  .on("blur", Message.EditCommitted())
              : h.span.attr("class", "flex items-start gap-1").children(
                  h.span
                    .attr("class", cn("min-w-0 flex-1 px-1 py-0.5 text-sm font-medium", complete ? "text-foreground" : "text-foreground/80"))
                    .children(shownWords),
                  showActions
                    ? Button(h, { variant: "ghost", size: "icon-sm", className: "size-6 text-foreground" })
                        .attr("data-focus", `edit-${task.id}`)
                        .attr("aria-label", `Edit task ${index + 1}, ${task.title}`)
                        .on("click", Message.EditStarted({ id: task.id }))
                        .children(Icon(h, PencilIcon, { size: 14 }))
                    : ""
                ),
            complete && !editing
              ? h.div.attr("class", "flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-muted-foreground").children(
                  depIndex >= 0
                    ? h.span
                        .key("dep")
                        .attr("class", cn("flex items-center gap-1", later ? "text-amber-300" : ""))
                        .children(
                          Icon(h, CornerDownRightIcon, { size: 14 }),
                          `After ${depIndex + 1}${later ? ", which now comes later" : ""}`
                        )
                    : "",
                  h.span.key("days").attr("class", "tabular-nums").children(plural(task.days, "day", "days")),
                  owner === undefined
                    ? ""
                    : h.span.key("owner").attr("class", "flex items-center gap-1.5").children(Chip(h, owner), owner.first),
                  showStatus
                    ? created
                      ? h.span
                          .key("status")
                          .attr("class", "flex items-center gap-1 text-emerald-400")
                          .children(Icon(h, CircleCheckIcon, { size: 14 }), `Created FH-${301 + index}`)
                      : h.span.key("status").children("Waiting")
                    : ""
                )
              : ""
          ),
          showActions
            ? Button(h, { variant: "ghost", size: "icon-sm", className: "size-8 text-foreground" })
                .attr("aria-label", `Draft task ${index + 1} again`)
                .on("click", Message.Redrafted({ id: task.id }))
                .children(Icon(h, RotateCcwIcon, { size: 16 }))
            : ""
        )
    }

    const list = h.ul
      .attr("aria-label", "Tasks")
      .attr("aria-busy", busy ? "true" : "false")
      .attr("class", "flex flex-col gap-2")
      .style({ overflowAnchor: "none" })
      .onMount(RowDrag({}))
      .children(written.map(row))

    const hasPlan = model.tasks.length > 0 || streaming

    return h.section
      .attr("aria-labelledby", "task-breakdown-title")
      .attr("class", "w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        h.form
          .attr("class", "flex flex-col gap-3 border-b border-border px-5 py-4")
          .on("submit", streaming ? Message.Stopped() : Message.Submitted(), { preventDefault: true })
          .children(
            h.h2.attr("id", "task-breakdown-title").attr("class", "text-base font-semibold").children("Plan a goal"),
            h.div.attr("class", "flex flex-wrap gap-2").children(
              h.label.attr("for", "task-breakdown-goal").attr("class", "sr-only").children("Goal"),
              Input(h, { className: "min-w-0 flex-1 basis-60 bg-background text-base" })
                .attr("id", "task-breakdown-goal")
                .attr("autocomplete", "off")
                .attr("readonly", streaming ? "" : undefined)
                .value(model.goal)
                .on("input", ({ value }: { readonly value: string }) => Message.GoalEdited({ value })),
              streaming
                ? Button(h, { variant: "outline" })
                    .attr("type", "submit")
                    .onMount(Ticker({ on: true, ms: WORD_MS }))
                    .children(Icon(h, SquareIcon, { size: 12, className: "fill-current" }), "Stop")
                : Button(h)
                    .attr("type", "submit")
                    .onMount(Ticker({ on: redrafting || model.sending, ms: model.sending ? SEND_MS : WORD_MS }))
                    .children(Icon(h, SparklesIcon, { size: 16 }), "Break it down")
            )
          ),
        hasPlan
          ? h.div.attr("class", "flex flex-col gap-4 px-5 py-4").children(
              stats,
              verdict,
              list,
              h.div.attr("class", "flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground").children(
                h.span.attr("class", "flex items-center gap-1.5").children(Icon(h, SparklesIcon, { size: 14, className: "text-chart-1" }), "Drafted by Fernhill Planner 2"),
                h.span.attr("class", "flex items-center gap-3").children(
                  model.sent > 0 ? h.span.attr("role", "status").attr("class", "tabular-nums").children(`${model.sent} of ${model.tasks.length} issues created`) : "",
                  Button(h, { variant: "outline", disabled: busy || sentAll || model.tasks.length === 0, className: "text-foreground" })
                    .on("click", Message.Sent())
                    .children("Send to tracker")
                )
              )
            )
          : h.p.attr("class", "px-5 py-6 text-center text-sm text-muted-foreground").children("Write a goal and press Enter to draft the tasks.")
      )
  }
})

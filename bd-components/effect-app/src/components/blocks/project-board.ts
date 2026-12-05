// Sprint board: move tasks between four stages with arrow buttons and watch
// the sprint fill up. Points done drive the progress bar; a task can be added
// to the first stage, and the board can be narrowed to one person's work.
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  AvatarRow,
  CalendarIcon,
  Initials,
  MessageSquareIcon,
  PillSwitch,
  PlusIcon,
  type Person,
  type Tone,
  TONE
} from "./_board-kit"
import { RollingNumber } from "./_roll"

const PEOPLE: Record<string, Person> = {
  iv: { id: "iv", name: "Ines Varga", initials: "IV", tone: "blue" },
  tr: { id: "tr", name: "Tomas Reyes", initials: "TR", tone: "green" },
  nh: { id: "nh", name: "Noor Haddad", initials: "NH", tone: "orange" },
  km: { id: "km", name: "Kofi Mensah", initials: "KM", tone: "violet" },
  lb: { id: "lb", name: "Lena Brandt", initials: "LB", tone: "pink" },
  ap: { id: "ap", name: "Arjun Patel", initials: "AP", tone: "green" }
}

/** The person "My work" shows. */
const ME = "iv"

const TEAM = ["iv", "tr", "nh", "km", "lb", "ap"].map((id) => PEOPLE[id]!)

const STAGES = ["Planned", "In progress", "Review", "Done"] as const

const TAGS: Record<string, Tone> = { Booking: "blue", Rooms: "orange", Reminders: "violet", Billing: "pink" }

const Task = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  tag: Schema.String,
  date: Schema.String,
  owner: Schema.String,
  comments: Schema.Number,
  points: Schema.Number,
  stage: Schema.Number
})
type Task = typeof Task.Type

const initialTasks: ReadonlyArray<Task> = [
  { id: "t1", title: "Let patients pick a room type when they book", tag: "Booking", date: "Nov 20", owner: "iv", comments: 2, points: 3, stage: 0 },
  { id: "t2", title: "Warn when two practitioners share a room", tag: "Rooms", date: "Nov 21", owner: "km", comments: 0, points: 2, stage: 0 },
  { id: "t3", title: "Send the reminder text 24 hours ahead", tag: "Reminders", date: "Nov 13", owner: "nh", comments: 5, points: 3, stage: 1 },
  { id: "t4", title: "Show deposit owed on the booking page", tag: "Billing", date: "Nov 14", owner: "iv", comments: 1, points: 2, stage: 1 },
  { id: "t5", title: "Room calendar loads in under a second", tag: "Rooms", date: "Nov 12", owner: "tr", comments: 3, points: 3, stage: 2 },
  { id: "t6", title: "Front desk can rebook a missed visit in one step", tag: "Booking", date: "Nov 12", owner: "iv", comments: 4, points: 5, stage: 2 },
  { id: "t7", title: "Reminder replies mark the visit confirmed", tag: "Reminders", date: "Nov 9", owner: "lb", comments: 2, points: 2, stage: 3 },
  { id: "t8", title: "Clinic invoices group by practitioner", tag: "Billing", date: "Nov 6", owner: "ap", comments: 0, points: 3, stage: 3 }
]

const Message = UiSchema.TaggedEnum({
  Moved: { id: Schema.String, dir: Schema.Number },
  Filtered: { value: Schema.String },
  OpenedAdd: {},
  ClosedAdd: {},
  EditedDraft: { value: Schema.String },
  Added: {}
})

/**
 * Focuses its element when a move names it (`want`) and the move counter has
 * advanced since the mount last looked, so later renders never steal focus.
 * A moved task's button lands in another column, so focus follows it.
 */
const FocusOnMove = Mount.make(
  "ProjectBoardFocusOnMove",
  { args: { want: Schema.Boolean, seq: Schema.Number } },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let seen = first.seq
      const focus = () => requestAnimationFrame(() => node.focus())
      if (first.want) focus()
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq !== seen && next.want) focus()
          seen = next.seq
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/** Focuses its element when it is created (the new-task input). */
const FocusOnCreate = Mount.make("ProjectBoardFocus", { args: { token: Schema.Number } }, (node: unknown) =>
  Effect.gen(function*() {
    if (node instanceof HTMLElement) requestAnimationFrame(() => node.focus())
    return Component.noop
  }).pipe(Effect.scoped)
)

export const ProjectBoard = Html.component({
  name: "ProjectBoardBlock",
  model: Schema.Struct({
    tasks: Schema.Array(Task),
    filter: Schema.String,
    adding: Schema.Boolean,
    draft: Schema.String,
    nextId: Schema.Number,
    announcement: Schema.String,
    seq: Schema.Number,
    focus: Schema.NullOr(Schema.Struct({ id: Schema.String, dir: Schema.Number }))
  }),
  message: Message
}).make({
  init: () => ({ tasks: initialTasks, filter: "all", adding: false, draft: "", nextId: 9, announcement: "", seq: 0, focus: null }),
  update: {
    Moved: ($, { id, dir }) => {
      const task = $.model.tasks.find((t) => t.id === id)
      if (task === undefined) return $.model
      const stage = task.stage + dir
      if (stage < 0 || stage >= STAGES.length) return $.model
      return $.evolve({
        tasks: $.model.tasks.map((t) => (t.id === id ? { ...t, stage } : t)),
        announcement: `Moved "${task.title}" to ${STAGES[stage]}.`,
        seq: $.model.seq + 1,
        focus: { id, dir }
      })
    },
    Filtered: ($, { value }) => $.evolve({ filter: value }),
    OpenedAdd: ($) => $.evolve({ adding: true }),
    ClosedAdd: ($) => $.evolve({ adding: false, draft: "" }),
    EditedDraft: ($, { value }) => $.evolve({ draft: value }),
    Added: ($) => {
      const title = $.model.draft.trim()
      if (title === "") return $.model
      const task: Task = {
        id: `n${$.model.nextId}`,
        title,
        tag: "Booking",
        date: "Nov 27",
        owner: ME,
        comments: 0,
        points: 1,
        stage: 0
      }
      return $.evolve({
        tasks: [task, ...$.model.tasks],
        nextId: $.model.nextId + 1,
        draft: "",
        announcement: `Added "${title}" to Planned.`
      })
    }
  },
  view: (h, model) => {
    const total = model.tasks.reduce((sum, t) => sum + t.points, 0)
    const done = model.tasks.filter((t) => t.stage === STAGES.length - 1).reduce((sum, t) => sum + t.points, 0)
    const fraction = total === 0 ? 0 : done / total
    const visible = model.filter === "mine" ? model.tasks.filter((t) => t.owner === ME) : model.tasks

    const moveButton = (t: Task, dir: -1 | 1) => {
      const target = t.stage + dir
      const disabled = target < 0 || target >= STAGES.length
      const label = disabled
        ? dir < 0 ? "Already in the first stage" : "Already done"
        : `Move "${t.title}" to ${STAGES[target]}`
      // The button that had focus; once the task is at the end of the board, the opposite one.
      const preferred = model.focus === null ? 0 : (t.stage + model.focus.dir >= 0 && t.stage + model.focus.dir < STAGES.length ? model.focus.dir : -model.focus.dir)
      const focusHere = model.focus !== null && model.focus.id === t.id && dir === preferred
      const button = Button(h, { variant: "ghost", disabled })
        .key(`${t.id}-${dir}`)
        .attr("type", "button")
        .attr("class", "relative inline-flex size-7 items-center justify-center rounded-lg p-0 text-foreground disabled:text-muted-foreground")
        .attr("aria-label", label)
        .on("click", Message.Moved({ id: t.id, dir }))
        .children(Icon(h, dir < 0 ? ArrowLeftIcon : ArrowRightIcon, { size: 16 }))
      return button.onMount(FocusOnMove({ want: focusHere, seq: model.seq }))
    }

    const card = (t: Task) => {
      const tone = TAGS[t.tag] ?? "blue"
      const doneTask = t.stage === STAGES.length - 1
      return h.li
        .key(t.id)
        .attr("data-task", t.id)
        .attr("class", "flex flex-col gap-2 rounded-xl border border-border bg-card p-3 shadow-xs")
        .children(
          h.div.attr("class", "flex items-center justify-between gap-2 text-xs text-muted-foreground").children(
            h.span.attr("class", "flex items-center gap-1.5").children(
              h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", TONE[tone].dot)),
              t.tag
            ),
            h.span.attr("class", "flex items-center gap-1").children(Icon(h, CalendarIcon, { size: 16, className: "size-3.5" }), t.date)
          ),
          h.h4
            .attr("class", cn("text-sm font-medium", doneTask && "text-muted-foreground line-through"))
            .children(t.title),
          h.div.attr("class", "flex items-center gap-2").children(
            Initials(h, PEOPLE[t.owner]!),
            h.span.attr("class", "flex items-center gap-1 text-xs text-muted-foreground").children(
              Icon(h, MessageSquareIcon, { size: 16, className: "size-3.5" }),
              String(t.comments),
              h.span.attr("class", "sr-only").children("comments")
            ),
            h.span.attr("class", "ml-auto flex gap-0.5").children(moveButton(t, -1), moveButton(t, 1))
          )
        )
    }

    const addForm = h.form
      .key("add-form")
      .attr("class", "flex flex-col gap-2 rounded-xl border border-dashed border-border p-2")
      .on("submit", Message.Added(), { preventDefault: true })
      .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.ClosedAdd() : undefined))
      .children(
        Input(h)
          .attr("aria-label", "New task title")
          .attr("placeholder", "What needs doing?")
          .attr("autocomplete", "off")
          .value(model.draft)
          .on("input", ({ value }: { readonly value: string }) => Message.EditedDraft({ value }))
          .onMount(FocusOnCreate({ token: 2 })),
        h.div.attr("class", "flex justify-end gap-2").children(
          Button(h, { variant: "ghost", size: "sm" }).attr("type", "button").on("click", Message.ClosedAdd()).children("Done"),
          Button(h, { size: "sm", disabled: model.draft.trim() === "" }).attr("type", "submit").children("Add")
        )
      )

    const column = (stage: number) => {
      const tasks = visible.filter((t) => t.stage === stage)
      const headingId = `project-board-stage-${stage}`
      return h.section.key(`stage-${stage}`).attr("aria-labelledby", headingId).attr("class", "flex min-w-0 flex-col gap-2").children(
        h.h3.attr("id", headingId).attr("class", "flex items-center gap-2 px-1 text-sm font-medium").children(
          STAGES[stage]!,
          h.span
            .attr("class", "rounded-full border border-border px-1.5 text-xs tabular-nums text-muted-foreground")
            .children(String(tasks.length))
        ),
        stage === 0 && model.adding ? addForm : "",
        h.ul
          .attr("class", cn("flex min-h-16 flex-col gap-2 rounded-xl", tasks.length === 0 && "border border-dashed border-border"))
          .children(tasks.map(card))
      )
    }

    return Card(h, { className: "@container w-full overflow-hidden rounded-2xl bg-card shadow-sm" })
      .attr("role", "region")
      .attr("aria-label", "Booking sprint 14")
      .children(
        h.header.attr("class", "flex flex-col gap-3 border-b border-border px-5 py-4").children(
          h.div.attr("class", "flex flex-wrap items-center justify-between gap-3").children(
            h.div.attr("class", "min-w-0").children(
              h.h2.attr("class", "text-base font-semibold").children("Booking sprint 14"),
              h.p
                .attr("class", "text-sm tabular-nums text-muted-foreground")
                .children(RollingNumber(h, { key: "points-done", text: String(done) }), ` of ${total} points done this sprint`)
            ),
            h.div.attr("class", "flex flex-wrap items-center gap-3").children(
              AvatarRow(h, TEAM.slice(0, 4), { size: "size-7", more: TEAM.length - 4, label: TEAM.map((p) => p.name).join(", ") }),
              PillSwitch(h, {
                key: "project-board-filter",
                label: "Show",
                value: model.filter,
                options: [
                  { value: "all", label: "All work" },
                  { value: "mine", label: "My work" }
                ],
                onChange: (value) => Message.Filtered({ value })
              }),
              Button(h, { size: "sm", className: "gap-1.5 px-3 text-sm font-semibold" })
                .attr("type", "button")
                .attr("aria-expanded", model.adding ? "true" : "false")
                .on("click", Message.OpenedAdd())
                .children(Icon(h, PlusIcon, { size: 16 }), "Add task")
            )
          ),
          h.span
            .attr("role", "progressbar")
            .attr("aria-label", "Sprint points done")
            .attr("aria-valuemin", "0")
            .attr("aria-valuemax", "100")
            .attr("aria-valuenow", String(Math.round(fraction * 100)))
            .attr("class", "relative block h-1.5 w-full overflow-hidden rounded-full")
            .children(
              h.span.attr("aria-hidden", "true").attr("class", "absolute inset-0 bg-muted-foreground/20"),
              h.span
                .attr("aria-hidden", "true")
                .attr("class", "absolute inset-0 origin-left rounded-full bg-green-400 transition-transform duration-300")
                .attr("style", `transform: scaleX(${fraction})`)
            )
        ),
        h.p.attr("class", "sr-only").attr("role", "status").attr("aria-live", "polite").children(model.announcement),
        h.div.attr("class", "grid gap-4 p-4 @md:grid-cols-2 @4xl:grid-cols-4").children(STAGES.map((_, i) => column(i)))
      )
  }
})

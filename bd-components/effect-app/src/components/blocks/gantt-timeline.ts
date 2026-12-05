// Project timeline: drag task bars to move them or pull an edge to stretch
// them (the keyboard does both too), and the dependency arrows and group bars
// follow. Zoom between days, weeks and months, fold a group, undo, reset.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { BORDER, Chip, ChevronDownIcon, Icon, PEOPLE, pillGroup, RotateCcwIcon, TINT, Undo2Icon } from "./_planner"
import { RollingNumber } from "./_roll"

// ----- Data ------------------------------------------------------------------

/** Day 0 is Monday, October 19, 2026. */
const ORIGIN = Date.UTC(2026, 9, 19)
/** The chart covers days 0 to 73, through December 31. */
const TOTAL_DAYS = 74
/** Noon on Wednesday, November 11, 2026, as a day count from the origin. */
const TODAY = 23.5
/** The shortest a task can be, in days. */
const MIN_DAYS = 2
const ROW_REM = 2.25

const Zoom = Schema.Literals(["day", "week", "month"])
type Zoom = typeof Zoom.Type
/** Rem per day at each zoom. */
const REM_PER_DAY: Record<Zoom, number> = { day: 2.25, week: 0.9, month: 0.4 }
const ZOOM_LABEL: Record<Zoom, string> = { day: "Day", week: "Week", month: "Month" }

const Task = Schema.Struct({
  id: Schema.String,
  group: Schema.String,
  name: Schema.String,
  owner: Schema.String,
  start: Schema.Number,
  dur: Schema.Number,
  pct: Schema.Number,
  after: Schema.NullOr(Schema.String)
})
type Task = typeof Task.Type

const GROUPS: ReadonlyArray<{ readonly id: string; readonly name: string }> = [
  { id: "research", name: "Research" },
  { id: "build", name: "Build" },
  { id: "rollout", name: "Rollout" }
]

const initialTasks: ReadonlyArray<Task> = [
  { id: "survey", group: "research", name: "Patient demand survey", owner: "noor", start: 0, dur: 9, pct: 100, after: null },
  { id: "staffing", group: "research", name: "Staffing model", owner: "tomas", start: 7, dur: 11, pct: 80, after: "survey" },
  { id: "rota", group: "build", name: "Evening rota in the app", owner: "ines", start: 18, dur: 14, pct: 45, after: "staffing" },
  { id: "booking", group: "build", name: "Late slots on booking page", owner: "kofi", start: 21, dur: 14, pct: 30, after: null },
  { id: "reminders", group: "build", name: "Evening reminder texts", owner: "lena", start: 32, dur: 8, pct: 0, after: "rota" },
  { id: "pilot", group: "rollout", name: "Pilot at Harbour Street", owner: "arjun", start: 40, dur: 10, pct: 0, after: "reminders" },
  { id: "train", group: "rollout", name: "Train front desks", owner: "noor", start: 44, dur: 10, pct: 0, after: "booking" },
  { id: "launch", group: "rollout", name: "Open in ten clinics", owner: "ines", start: 54, dur: 12, pct: 0, after: "pilot" }
]

// ----- Dates -----------------------------------------------------------------

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const dateOf = (day: number) => new Date(ORIGIN + Math.round(day) * 86_400_000)
const shortDate = (day: number) => {
  const d = dateOf(day)
  return `${MONTHS[d.getUTCMonth()]?.slice(0, 3)} ${d.getUTCDate()}`
}
/** A task's last day is its start plus its length, less one. */
const range = (t: { readonly start: number; readonly dur: number }) =>
  `${shortDate(t.start)} to ${shortDate(t.start + t.dur - 1)}`

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

interface Tick {
  readonly day: number
  readonly label: string
}

const ticksFor = (zoom: Zoom): ReadonlyArray<Tick> => {
  const out: Array<Tick> = []
  for (let day = 0; day < TOTAL_DAYS; day++) {
    const d = dateOf(day)
    if (zoom === "day") out.push({ day, label: String(d.getUTCDate()) })
    else if (zoom === "week" && day % 7 === 0) out.push({ day, label: shortDate(day) })
    else if (zoom === "month" && (day === 0 || d.getUTCDate() === 1)) out.push({ day, label: MONTHS[d.getUTCMonth()] ?? "" })
  }
  return out
}
const rangeLabel = () => `${MONTHS[dateOf(0).getUTCMonth()]} to ${MONTHS[dateOf(TOTAL_DAYS - 1).getUTCMonth()]}`

// ----- State -----------------------------------------------------------------

const DragMode = Schema.Literals(["move", "start", "end"])
type DragMode = typeof DragMode.Type

const Message = UiSchema.TaggedEnum({
  Zoomed: { zoom: Zoom },
  Toggled: { group: Schema.String },
  Focused: { id: Schema.String },
  DragStarted: { id: Schema.String, mode: DragMode },
  DragMoved: { days: Schema.Number },
  DragEnded: {},
  DragCancelled: {},
  Nudged: { id: Schema.String, start: Schema.Number, dur: Schema.Number },
  Undone: {},
  Reset: {},
  WentToday: {}
})

type Model = {
  readonly tasks: ReadonlyArray<Task>
  readonly past: ReadonlyArray<ReadonlyArray<Task>>
  readonly zoom: Zoom
  readonly collapsed: ReadonlyArray<string>
  readonly drag: { readonly id: string; readonly mode: DragMode; readonly days: number } | null
  readonly active: string
  readonly announce: string
  readonly scrollSeq: number
}

/** Where a task sits right now: its saved place, or the place a drag holds it. */
const placed = (model: Pick<Model, "drag">, t: Task): { readonly start: number; readonly dur: number } => {
  const drag = model.drag
  if (drag === null || drag.id !== t.id) return { start: t.start, dur: t.dur }
  const end = t.start + t.dur
  if (drag.mode === "move") return { start: clamp(t.start + drag.days, 0, TOTAL_DAYS - t.dur), dur: t.dur }
  if (drag.mode === "start") {
    const start = clamp(t.start + drag.days, 0, end - MIN_DAYS)
    return { start, dur: end - start }
  }
  const stop = clamp(end + drag.days, t.start + MIN_DAYS, TOTAL_DAYS)
  return { start: t.start, dur: stop - t.start }
}

/** The place a drag settles in: whole days, at least MIN_DAYS long. */
const snapped = (p: { readonly start: number; readonly dur: number }) => {
  const start = Math.round(p.start)
  const end = Math.max(start + MIN_DAYS, Math.round(p.start + p.dur))
  return { start, dur: end - start }
}

const sameTasks = (a: ReadonlyArray<Task>, b: ReadonlyArray<Task>) =>
  a.length === b.length && a.every((t, i) => t.start === b[i]?.start && t.dur === b[i]?.dur)

const withTask = (tasks: ReadonlyArray<Task>, id: string, next: { readonly start: number; readonly dur: number }) =>
  tasks.map((t) => (t.id === id ? { ...t, start: next.start, dur: next.dur } : t))

const settle = (model: Model, tasks: ReadonlyArray<Task>, id: string): Model => {
  const t = tasks.find((x) => x.id === id)
  return {
    ...model,
    tasks,
    past: [...model.past, model.tasks],
    drag: null,
    announce: t === undefined ? "" : `${t.name} now runs ${range(t)}.`
  }
}

/** Percent done of a set of tasks, weighted by length. */
const weighted = (tasks: ReadonlyArray<{ readonly dur: number; readonly pct: number }>) => {
  const total = tasks.reduce((sum, t) => sum + t.dur, 0)
  return total === 0 ? 0 : tasks.reduce((sum, t) => sum + t.dur * t.pct, 0) / total
}

// ----- Mounts ----------------------------------------------------------------

/**
 * Pointer drags on the bars and their edges, and Up and Down between bars.
 * A drag sends how many days the pointer has moved (a fraction while it is
 * in flight), so the bar follows the pointer exactly and snaps on release.
 */
const TimelineGestures = behavior(
  "GanttTimelineGestures",
  {},
  ({ node, send }) => {
    const tell = (m: typeof Message.Type) => send(m as never)
    let drag: { readonly x: number; readonly pointerId: number } | null = null
    const pxPerDay = () => node.getBoundingClientRect().width / TOTAL_DAYS

    const down = (event: PointerEvent) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return
      const bar = event.target.closest<HTMLElement>("[data-bar]")
      if (bar === null || bar.dataset.bar === undefined) return
      const handle = event.target.closest<HTMLElement>("[data-handle]")?.dataset.handle
      const mode: DragMode = handle === "start" || handle === "end" ? handle : "move"
      drag = { x: event.clientX, pointerId: event.pointerId }
      node.setPointerCapture(event.pointerId)
      tell(Message.DragStarted({ id: bar.dataset.bar, mode }))
    }
    const move = (event: PointerEvent) => {
      if (drag !== null) tell(Message.DragMoved({ days: (event.clientX - drag.x) / pxPerDay() }))
    }
    const finish = (message: typeof Message.Type) => (event: PointerEvent) => {
      if (drag === null) return
      if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId)
      drag = null
      tell(message)
    }
    const up = finish(Message.DragEnded())
    const cancel = finish(Message.DragCancelled())

    const key = (event: KeyboardEvent) => {
      if (!(event.target instanceof HTMLElement)) return
      if (event.key === "Escape" && drag !== null) {
        drag = null
        tell(Message.DragCancelled())
        return
      }
      if ((event.key !== "ArrowUp" && event.key !== "ArrowDown") || event.altKey) return
      const bar = event.target.closest<HTMLElement>("[data-bar]")
      if (bar === null) return
      const bars = [...node.querySelectorAll<HTMLElement>("[data-bar]")]
      const next = bars[bars.indexOf(bar) + (event.key === "ArrowDown" ? 1 : -1)]
      event.preventDefault()
      next?.focus()
    }
    const focusin = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement)) return
      const id = event.target.dataset.bar
      if (id !== undefined) tell(Message.Focused({ id }))
    }

    node.addEventListener("pointerdown", down)
    node.addEventListener("pointermove", move)
    node.addEventListener("pointerup", up)
    node.addEventListener("pointercancel", cancel)
    node.addEventListener("keydown", key)
    node.addEventListener("focusin", focusin)
    return () => {
      node.removeEventListener("pointerdown", down)
      node.removeEventListener("pointermove", move)
      node.removeEventListener("pointerup", up)
      node.removeEventListener("pointercancel", cancel)
      node.removeEventListener("keydown", key)
      node.removeEventListener("focusin", focusin)
    }
  },
  { restart: false }
)

/** Scrolls the chart so today sits a third of the way in, each time `seq` changes. */
const ScrollToToday = behavior("GanttScrollToToday", { seq: Schema.Number, today: Schema.Number }, ({ node, args }) => {
  if (args.seq === Number(node.dataset.scrollSeq ?? "0")) return undefined
  node.dataset.scrollSeq = String(args.seq)
  const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  node.scrollTo({ left: Math.max(0, args.today * root - node.clientWidth * 0.366), behavior: "smooth" })
  return undefined
})

// ----- Component -------------------------------------------------------------

export const GanttTimeline = Html.component({
  name: "GanttTimelineBlock",
  model: Schema.Struct({
    tasks: Schema.Array(Task),
    past: Schema.Array(Schema.Array(Task)),
    zoom: Zoom,
    collapsed: Schema.Array(Schema.String),
    drag: Schema.NullOr(Schema.Struct({ id: Schema.String, mode: DragMode, days: Schema.Number })),
    active: Schema.String,
    announce: Schema.String,
    scrollSeq: Schema.Number
  }),
  message: Message
}).make({
  init: (): Model => ({
    tasks: initialTasks,
    past: [],
    zoom: "week",
    collapsed: [],
    drag: null,
    active: "survey",
    announce: "",
    scrollSeq: 0
  }),
  update: {
    Zoomed: ($, { zoom }) => $.evolve({ zoom }),
    Toggled: ($, { group }) =>
      $.evolve({
        collapsed: $.model.collapsed.includes(group)
          ? $.model.collapsed.filter((g) => g !== group)
          : [...$.model.collapsed, group]
      }),
    Focused: ($, { id }) => ($.model.active === id ? $.model : $.evolve({ active: id })),
    DragStarted: ($, { id, mode }) => $.evolve({ drag: { id, mode, days: 0 }, active: id }),
    DragMoved: ($, { days }) => ($.model.drag === null ? $.model : $.evolve({ drag: { ...$.model.drag, days } })),
    DragEnded: ($) => {
      const drag = $.model.drag
      const task = drag === null ? undefined : $.model.tasks.find((t) => t.id === drag.id)
      if (drag === null || task === undefined) return $.model
      const next = snapped(placed($.model, task))
      if (next.start === task.start && next.dur === task.dur) return $.evolve({ drag: null })
      return $.evolve(settle($.model as Model, withTask($.model.tasks, task.id, next), task.id))
    },
    DragCancelled: ($) => $.evolve({ drag: null }),
    Nudged: ($, { id, start, dur }) => {
      const task = $.model.tasks.find((t) => t.id === id)
      if (task === undefined) return $.model
      const nextDur = clamp(task.dur + dur, MIN_DAYS, TOTAL_DAYS - task.start)
      const nextStart = clamp(task.start + start, 0, TOTAL_DAYS - nextDur)
      if (nextStart === task.start && nextDur === task.dur) return $.model
      return $.evolve(settle($.model as Model, withTask($.model.tasks, id, { start: nextStart, dur: nextDur }), id))
    },
    Undone: ($) => {
      const last = $.model.past[$.model.past.length - 1]
      if (last === undefined) return $.model
      return $.evolve({ tasks: last, past: $.model.past.slice(0, -1), drag: null, announce: "Undid the last change." })
    },
    Reset: ($) =>
      sameTasks($.model.tasks, initialTasks)
        ? $.model
        : $.evolve({ tasks: initialTasks, past: [...$.model.past, $.model.tasks], drag: null, announce: "Timeline reset." }),
    WentToday: ($) => $.evolve({ scrollSeq: $.model.scrollSeq + 1 })
  },
  view: (h, model) => {
    const z = REM_PER_DAY[model.zoom]
    const width = TOTAL_DAYS * z
    const hidden = (group: string) => model.collapsed.includes(group)
    const at = (t: Task) => placed(model, t)
    const byId = new Map(model.tasks.map((t) => [t.id, t]))

    // Rows, top to bottom: a group row, then its tasks unless it is folded.
    type Row = { readonly kind: "group"; readonly group: (typeof GROUPS)[number] } | { readonly kind: "task"; readonly task: Task }
    const rows: Array<Row> = GROUPS.flatMap((g): Array<Row> => [
      { kind: "group", group: g },
      ...(hidden(g.id) ? [] : model.tasks.filter((t) => t.group === g.id).map((task): Row => ({ kind: "task", task })))
    ])
    const rowOf = new Map<string, number>()
    rows.forEach((r, i) => r.kind === "task" && rowOf.set(r.task.id, i))
    const mid = (i: number) => i * ROW_REM + ROW_REM / 2

    const overall = Math.round(weighted(model.tasks))
    const draggingId = model.drag?.id
    const ticks = ticksFor(model.zoom)
    const px = (days: number) => `${days * z}rem`

    // ----- Dependency arrows -------------------------------------------------
    const arrows = model.tasks.flatMap((b) => {
      const a = b.after === null ? undefined : byId.get(b.after)
      const ia = a === undefined ? undefined : rowOf.get(a.id)
      const ib = rowOf.get(b.id)
      if (a === undefined || ia === undefined || ib === undefined) return []
      const pa = at(a)
      const pb = at(b)
      const xa = (pa.start + pa.dur) * z
      const xb = pb.start * z
      const ya = mid(ia)
      const yb = mid(ib)
      const line = xb - xa >= 1.1
        ? `M${xa} ${ya}H${xa + 0.5}V${yb}H${xb}`
        : `M${xa} ${ya}H${xa + 0.5}V${ib * ROW_REM}H${xb - 0.6}V${yb}H${xb}`
      const head = `M${xb - 0.35} ${yb - 0.22}L${xb} ${yb}L${xb - 0.35} ${yb + 0.22}`
      return [
        h.g
          .key(`arrow-${b.id}`)
          .attrs({ stroke: "currentColor", "stroke-width": "1.25", "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" })
          .children(
            h.path.attrs({ d: line, "vector-effect": "non-scaling-stroke" }),
            h.path.attrs({ d: head, "vector-effect": "non-scaling-stroke" })
          )
      ]
    })

    // ----- Left column -------------------------------------------------------
    const names = h.ul.attr("aria-label", "Tasks").attr("class", "border-r border-border").children(
      h.li
        .key("tasks-head")
        .attr("aria-hidden", "true")
        .attr("class", "flex h-11 items-end border-b border-border px-3 pb-1.5 text-xs text-muted-foreground")
        .children("Tasks"),
      rows.map((row) => {
        if (row.kind === "task") {
          const owner = PEOPLE[row.task.owner]
          return h.li
            .key(`name-${row.task.id}`)
            .attr("class", "flex h-9 items-center gap-2 pl-7 pr-2 text-sm")
            .children(
              owner === undefined ? "" : Chip(h, owner),
              h.span.attr("class", "min-w-0 truncate").children(row.task.name)
            )
        }
        const count = model.tasks.filter((t) => t.group === row.group.id).length
        const shown = !hidden(row.group.id)
        return h.li
          .key(`name-${row.group.id}`)
          .attr("class", "h-9")
          .children(
            h.button
              .attr("type", "button")
              .attr("aria-pressed", shown ? "true" : "false")
              .attr("aria-label", `${row.group.name}, ${count} tasks, ${shown ? "shown" : "hidden"}`)
              .attr(
                "class",
                "group relative isolate flex h-full w-full cursor-pointer items-center gap-1.5 px-2 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              )
              .on("click", Message.Toggled({ group: row.group.id }))
              .children(
                h.span.attr("aria-hidden", "true").attr("class", "absolute inset-0 -z-10 group-hover:bg-muted/40"),
                Icon(h, ChevronDownIcon, {
                  size: 16,
                  className: cn("text-muted-foreground transition-transform", shown ? "" : "-rotate-90")
                }),
                h.span.attr("class", "min-w-0 flex-1 truncate").children(row.group.name),
                h.span.attr("class", "text-xs tabular-nums text-muted-foreground").children(String(count))
              )
          )
      })
    )

    // ----- Right column ------------------------------------------------------
    const header = h.div
      .attr("aria-hidden", "true")
      .attr("class", "relative h-11 border-b border-border")
      .children(
        ticks.map((t) =>
          h.span
            .key(`tick-${model.zoom}-${t.day}`)
            .attr("class", "absolute bottom-1.5 whitespace-nowrap text-xs tabular-nums text-muted-foreground")
            .style({ left: px(t.day) })
            .children(t.label)
        ),
        h.span.attr("class", "absolute left-1 top-1.5 text-xs font-medium").children(rangeLabel()),
        h.span
          .attr("class", "absolute top-1 -translate-x-1/2 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground")
          .style({ left: px(TODAY) })
          .children("Today")
      )

    const bar = (t: Task) => {
      const p = at(t)
      const owner = PEOPLE[t.owner]
      const color = owner?.color ?? 1
      const dragging = draggingId === t.id
      return h.li.key(`bar-${t.id}`).attr("class", "relative h-9").children(
        dragging
          ? h.span
              .attr("aria-hidden", "true")
              .attr("class", "absolute -top-1 z-20 whitespace-nowrap rounded bg-popover px-1.5 text-xs text-popover-foreground shadow")
              .style({ left: px(snapped(p).start) })
              .children(range(snapped(p)))
          : "",
        h.div
          .attr("role", "button")
          .attr("data-bar", t.id)
          .attr("tabindex", model.active === t.id ? "0" : "-1")
          .attr("aria-label", `${t.name}, ${range(snapped(p))}, ${t.pct}% done`)
          .attr("aria-describedby", "gantt-timeline-help")
          .attr(
            "class",
            cn(
              "group absolute top-1.5 isolate flex h-6 touch-none items-center overflow-hidden rounded-md border text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
              BORDER[color],
              dragging ? "z-10 cursor-grabbing shadow-lg" : "cursor-grab transition-[left,width] duration-300 ease-out"
            )
          )
          .style({ left: px(p.start), width: px(p.dur) })
          .on(
            "keydown",
            ({ key, alt, shift }: { readonly key: string; readonly alt: boolean; readonly shift: boolean }) => {
              if (!alt) return undefined
              const dir = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0
              if (dir === 0) return undefined
              return shift ? Message.Nudged({ id: t.id, start: 0, dur: dir }) : Message.Nudged({ id: t.id, start: dir, dur: 0 })
            },
            { preventDefault: true }
          )
          .children(
            h.span.attr("aria-hidden", "true").attr("class", cn("absolute inset-0 -z-10 opacity-20", TINT[color])),
            h.span
              .attr("aria-hidden", "true")
              .attr("class", cn("absolute inset-y-0 left-0 -z-10 opacity-40", TINT[color]))
              .style({ width: `${t.pct}%` }),
            h.span.attr("class", "truncate px-2 font-medium").children(t.name),
            h.span.attr("class", "ml-auto pr-2 tabular-nums text-muted-foreground").children(`${t.pct}%`),
            h.span.attr("aria-hidden", "true").attr("data-handle", "start").attr("class", "absolute inset-y-0 left-0 w-2 cursor-ew-resize"),
            h.span.attr("aria-hidden", "true").attr("data-handle", "end").attr("class", "absolute inset-y-0 right-0 w-2 cursor-ew-resize")
          )
      )
    }

    const groupBar = (g: (typeof GROUPS)[number]) => {
      const kids = model.tasks.filter((t) => t.group === g.id)
      const spans = kids.map((t) => ({ ...at(t), pct: t.pct }))
      const start = Math.min(...spans.map((s) => s.start))
      const end = Math.max(...spans.map((s) => s.start + s.dur))
      const pct = weighted(spans)
      return h.li
        .key(`bar-${g.id}`)
        .attr("class", "relative h-9")
        .attr("aria-label", `${g.name}, ${Math.round(pct)}% done`)
        .children(
          h.span
            .attr("aria-hidden", "true")
            .attr(
              "class",
              cn(
                "absolute top-3.5 h-2 overflow-hidden rounded-full bg-muted-foreground/30",
                draggingId === undefined ? "transition-[left,width] duration-300" : ""
              )
            )
            .style({ left: px(start), width: px(end - start) })
            .children(h.span.attr("class", "absolute inset-y-0 left-0 rounded-full bg-foreground/70").style({ width: `${pct}%` }))
        )
    }

    const timeline = h.div
      .attr("class", "relative")
      .onMount(TimelineGestures({}))
      .children(
        ticks.map((t) =>
          h.span
            .key(`line-${model.zoom}-${t.day}`)
            .attr("aria-hidden", "true")
            .attr("class", "absolute inset-y-0 border-l border-border")
            .style({ left: px(t.day) })
        ),
        h.span
          .attr("aria-hidden", "true")
          .attr("class", "absolute inset-y-0 z-10 border-l-2 border-pink-400")
          .style({ left: px(TODAY) }),
        h.svg
          .attrs({ "aria-hidden": "true", viewBox: `0 0 ${width} ${rows.length * ROW_REM}`, preserveAspectRatio: "none", fill: "none" })
          .attr("class", "pointer-events-none absolute left-0 top-0 text-muted-foreground")
          .style({ width: `${width}rem`, height: `${rows.length * ROW_REM}rem` })
          .children(arrows),
        h.ul
          .attr("aria-label", "Timeline")
          .attr("class", cn("relative", draggingId === undefined ? "" : "select-none"))
          .children(rows.map((row) => (row.kind === "task" ? bar(row.task) : groupBar(row.group))))
      )

    const scroller = h.div
      .attr("class", "scroll-fade-effect-x scrollbar-none min-w-0 overflow-x-auto")
      .onMount(ScrollToToday({ seq: model.scrollSeq, today: TODAY * z }))
      .children(
        h.div
          .attr("class", "transition-[width] duration-300")
          .style({ width: `${width}rem` })
          .children(header, timeline)
      )

    return h.section
      .attr("aria-labelledby", "gantt-timeline-title")
      .attr("class", "@container w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .children(
        h.header.attr("class", "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
          h.h2.attr("id", "gantt-timeline-title").attr("class", "flex items-baseline gap-2 text-base font-semibold").children(
            "Evening hours launch",
            h.span
              .attr("class", "text-sm font-normal tabular-nums text-muted-foreground")
              .children(RollingNumber(h, { key: "overall-pct", text: `${overall}%` }), " done")
          ),
          h.div.attr("class", "flex flex-wrap items-center gap-2").children(
            pillGroup(h, {
              label: "Zoom",
              value: model.zoom,
              options: (["day", "week", "month"] as const).map((value) => ({ value, children: ZOOM_LABEL[value] })),
              select: (value) => Message.Zoomed({ zoom: value as Zoom })
            }),
            Button(h, { variant: "outline", size: "sm", className: "text-sm font-semibold" })
              .on("click", Message.WentToday())
              .children("Today")
          )
        ),
        h.p
          .attr("id", "gantt-timeline-help")
          .attr("class", "sr-only")
          .children("Up and down move between bars. Alt with left or right moves the task a day. Shift and Alt with left or right changes its length."),
        h.p.attr("class", "sr-only").attr("aria-live", "polite").children(model.announce),
        h.div.attr("class", "grid grid-cols-[9.5rem_1fr] @xl:grid-cols-[14rem_1fr]").children(names, scroller),
        h.footer.attr("class", "flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3").children(
          h.p.attr("class", "text-xs text-muted-foreground").children("Drag a bar to move it, or pull an edge to change its dates."),
          h.div.attr("class", "flex gap-1").children(
            Button(h, { variant: "ghost", size: "sm", disabled: model.past.length === 0 })
              .on("click", Message.Undone())
              .children(Icon(h, Undo2Icon, { size: 16 }), "Undo"),
            Button(h, { variant: "ghost", size: "sm", disabled: sameTasks(model.tasks, initialTasks) })
              .on("click", Message.Reset())
              .children(Icon(h, RotateCcwIcon, { size: 16 }), "Reset")
          )
        )
      )
  }
})

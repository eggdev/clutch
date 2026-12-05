// Week calendar: draw, move and stretch clinic visits on a week grid (pointer
// and keyboard), and switch between week, work week, day and agenda views.
//
// Days are whole numbers: day 0 is Monday, Nov 9, 2026. Times are minutes after
// midnight, in 15 minute steps, on a grid from 7 am to 7 pm.
//
// All pointer and keyboard gestures on the grid run in one mount
// (`GridGestures`), which reads the grid's geometry from the DOM and reports
// each snapped change as a message.
import { Effect, Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { RovingFocus } from "@/components/ui/_roving"
import { behavior } from "@/components/ui/_motion-small"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuLabel } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { ChevronDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { ChevronLeftIcon, ChevronRightIcon, GlobeIcon, PillSwitch, PlusIcon, type Tone, TONE } from "./_board-kit"

// -----------------------------------------------------------------------------
// Dates and times
// -----------------------------------------------------------------------------

const BASE = Date.UTC(2026, 10, 9)
const TODAY = 2
/** The clock the "now" line shows: Wednesday, 10:40 am. */
const NOW = 640

const dateOf = (day: number) => new Date(BASE + day * 86_400_000)
const fmt = (day: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(dateOf(day))
const weekdayShort = (day: number) => fmt(day, { weekday: "short" })
const weekdayLong = (day: number) => fmt(day, { weekday: "long" })
const monthDay = (day: number) => fmt(day, { month: "short", day: "numeric" })
const dayNumber = (day: number) => dateOf(day).getUTCDate()
const mod = (n: number, m: number) => ((n % m) + m) % m
const weekStart = (day: number) => day - mod(day, 7)

const clock = (minutes: number): string => {
  const h24 = Math.floor(minutes / 60)
  const m = minutes % 60
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${String(m).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`
}
const hourLabel = (hour: number) => `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "am" : "pm"}`
const timeRange = (start: number, end: number) => `${clock(start)} to ${clock(end)}`

const FIRST_HOUR = 7
const LAST_HOUR = 19
const GRID_START = FIRST_HOUR * 60
const GRID_END = LAST_HOUR * 60
const HOUR_PX = 56
const STEP = 15
const DEFAULT_LENGTH = 45

type View = "week" | "work" | "day" | "agenda"

const rangeDays = (view: View, anchor: number): ReadonlyArray<number> => {
  const first = weekStart(anchor)
  const count = view === "work" ? 5 : 7
  return view === "day" ? [anchor] : Array.from({ length: count }, (_, i) => first + i)
}

const rangeLabel = (view: View, days: ReadonlyArray<number>): string =>
  view === "day" ? fmt(days[0]!, { weekday: "short", month: "short", day: "numeric" }) : `${monthDay(days[0]!)} to ${monthDay(days[days.length - 1]!)}, 2026`

// -----------------------------------------------------------------------------
// Data
// -----------------------------------------------------------------------------

const CALENDARS: ReadonlyArray<{ readonly name: string; readonly tone: Tone }> = [
  { name: "Dr. Ines Varga", tone: "blue" },
  { name: "Dr. Tomas Reyes", tone: "green" },
  { name: "Treatment room 2", tone: "orange" },
  { name: "Clinic admin", tone: "violet" }
]

const Visit = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  cal: Schema.Number,
  day: Schema.Number,
  start: Schema.Number,
  end: Schema.Number
})
type Visit = typeof Visit.Type

const AllDay = Schema.Struct({ id: Schema.String, title: Schema.String, cal: Schema.Number, from: Schema.Number, to: Schema.Number })
type AllDay = typeof AllDay.Type

const Draft = Schema.Struct({
  day: Schema.Number,
  start: Schema.Number,
  end: Schema.Number,
  title: Schema.String,
  cal: Schema.Number,
  /** Set once the pointer is released (or the draft comes from "New event"): the form shows. */
  ready: Schema.Boolean
})
type Draft = typeof Draft.Type

const t = (h: number, m = 0) => h * 60 + m

/** One week of visits: day, title, calendar, start, end. */
const WEEK: ReadonlyArray<readonly [number, string, number, number, number]> = [
  [0, "Knee follow-up, R. Okafor", 0, t(9, 30), t(10, 15)],
  [0, "New patient, J. Lindqvist", 1, t(10), t(11)],
  [0, "Rehab session", 2, t(10, 30), t(11, 30)],
  [0, "Rota planning", 3, t(13, 30), t(14, 30)],
  [1, "Practice meeting", 3, t(9), t(9, 45)],
  [1, "Shoulder review, M. Duarte", 0, t(10, 30), t(11, 15)],
  [1, "Hydrotherapy group", 2, t(14, 30), t(16)],
  [2, "Back pain, A. Nowak", 0, t(10), t(10, 45)],
  [2, "Sports injury, K. Ito", 1, t(10, 30), t(11, 30)],
  [2, "Gait assessment", 2, t(10, 45), t(12)],
  [2, "Supplier call", 3, t(12, 30), t(13)],
  [2, "Post-op check, L. Moreau", 1, t(15), t(15, 45)],
  [3, "Ankle rehab, S. Brennan", 0, t(11, 30), t(12, 15)],
  [3, "Home visit", 1, t(13, 30), t(15, 30)],
  [4, "Weekly case review", 3, t(9, 30), t(10, 30)],
  [4, "Hip follow-up, P. Haas", 0, t(11), t(11, 45)],
  [4, "Pilates class", 2, t(17, 30), t(18, 30)]
]

/** The clinic's week repeats: the visits are seeded for the weeks around this one. */
const initialVisits: ReadonlyArray<Visit> = [-1, 0, 1, 2].flatMap((w) =>
  WEEK.map(([day, title, cal, start, end], i) => ({ id: `v${w}-${i}`, title, cal, day: day + w * 7, start, end }))
)

const initialAllDay: ReadonlyArray<AllDay> = [
  { id: "a1", title: "Northgate audit", cal: 3, from: 1, to: 3 },
  { id: "a2", title: "Dr. Reyes at the sports conference", cal: 1, from: 4, to: 6 }
]

// -----------------------------------------------------------------------------
// Messages
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Viewed: { view: Schema.String },
  Stepped: { dir: Schema.Number },
  WentToday: {},
  Picked: { day: Schema.Number },
  Toggled: { cal: Schema.Number, shown: Schema.Boolean },
  Drew: { day: Schema.Number, start: Schema.Number, end: Schema.Number, final: Schema.Boolean },
  DrawCancelled: {},
  Moved: { id: Schema.String, day: Schema.Number, start: Schema.Number, final: Schema.Boolean },
  Resized: { id: Schema.String, end: Schema.Number, final: Schema.Boolean },
  Keyed: { key: Schema.String },
  NewEvent: {},
  EditedTitle: { value: Schema.String },
  PickedCalendar: { cal: Schema.Number },
  Saved: {},
  Cancelled: {}
})

// -----------------------------------------------------------------------------
// Grid gestures
// -----------------------------------------------------------------------------

const snap = (minutes: number) => Math.round(minutes / STEP) * STEP
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

const eventData = (el: Element) => ({
  id: el.getAttribute("data-event") ?? "",
  day: Number(el.getAttribute("data-day")),
  start: Number(el.getAttribute("data-start")),
  end: Number(el.getAttribute("data-end"))
})

type Gesture =
  | { readonly kind: "draw"; readonly day: number; readonly anchor: number; start: number; end: number }
  | {
    readonly kind: "move"
    readonly origin: ReturnType<typeof eventData>
    readonly grab: number
    readonly x: number
    readonly y: number
    active: boolean
    day: number
    start: number
  }
  | { readonly kind: "resize"; readonly origin: ReturnType<typeof eventData>; end: number; active: boolean }

const GridGestures = behavior("WeekCalendarGestures", { view: Schema.String }, ({ node, send }) => {
  const emit = (message: unknown) => send(message as never)
  const body = () => node.querySelector<HTMLElement>("[data-grid-body]")
  const columns = () => [...node.querySelectorAll<HTMLElement>("[data-day-col]")]
  const dayAt = (x: number) => {
    const cols = columns()
    let best = cols[0]
    for (const col of cols) {
      const r = col.getBoundingClientRect()
      if (x >= r.left) best = col
    }
    return Number(best?.getAttribute("data-day") ?? 0)
  }
  const minutesAt = (y: number) => {
    const r = body()?.getBoundingClientRect()
    return r === undefined ? GRID_START : GRID_START + ((y - r.top) / HOUR_PX) * 60
  }
  const firstDay = () => Number(body()?.getAttribute("data-first-day") ?? 0)
  const lastDay = () => Number(body()?.getAttribute("data-last-day") ?? 0)
  const refocus = (id: string) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => node.querySelector<HTMLElement>(`[data-event="${CSS.escape(id)}"]`)?.focus())
    )

  let gesture: Gesture | null = null
  let capture: number | null = null

  const stop = () => {
    if (capture !== null && node.hasPointerCapture(capture)) node.releasePointerCapture(capture)
    capture = null
    gesture = null
    document.removeEventListener("keydown", onEscape)
  }

  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || gesture === null) return
    const g = gesture
    stop()
    if (g.kind === "draw") emit(Message.DrawCancelled())
    else if (g.kind === "move") emit(Message.Moved({ id: g.origin.id, day: g.origin.day, start: g.origin.start, final: false }))
    else emit(Message.Resized({ id: g.origin.id, end: g.origin.end, final: false }))
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || gesture !== null) return
    const target = event.target instanceof Element ? event.target : null
    if (target === null) return
    const ev = target.closest("[data-event]")
    if (ev !== null) {
      const origin = eventData(ev)
      gesture = target.closest("[data-resize]") !== null
        ? { kind: "resize", origin, end: origin.end, active: false }
        : {
          kind: "move",
          origin,
          grab: minutesAt(event.clientY) - origin.start,
          x: event.clientX,
          y: event.clientY,
          active: false,
          day: origin.day,
          start: origin.start
        }
    } else if (target.closest("[data-day-col]") !== null && event.pointerType === "mouse") {
      const day = dayAt(event.clientX)
      const anchor = clamp(snap(minutesAt(event.clientY)), GRID_START, GRID_END - STEP)
      gesture = { kind: "draw", day, anchor, start: anchor, end: anchor }
      event.preventDefault()
      node.focus({ preventScroll: true })
    } else return
    capture = event.pointerId
    node.setPointerCapture(event.pointerId)
    document.addEventListener("keydown", onEscape)
  }

  const onPointerMove = (event: PointerEvent) => {
    const g = gesture
    if (g === null) return
    if (g.kind === "draw") {
      const cur = clamp(snap(minutesAt(event.clientY)), GRID_START, GRID_END)
      const start = Math.min(g.anchor, cur)
      const end = Math.max(g.anchor, cur)
      if (start === g.start && end === g.end) return
      g.start = start
      g.end = end
      emit(Message.Drew({ day: g.day, start, end: Math.max(end, start + STEP), final: false }))
    } else if (g.kind === "move") {
      if (!g.active && Math.hypot(event.clientX - g.x, event.clientY - g.y) < 4) return
      const length = g.origin.end - g.origin.start
      const start = clamp(snap(minutesAt(event.clientY) - g.grab), GRID_START, GRID_END - length)
      const day = clamp(dayAt(event.clientX), firstDay(), lastDay())
      if (g.active && start === g.start && day === g.day) return
      g.active = true
      g.start = start
      g.day = day
      emit(Message.Moved({ id: g.origin.id, day, start, final: false }))
    } else {
      const end = clamp(snap(minutesAt(event.clientY)), g.origin.start + STEP, GRID_END)
      if (g.active && end === g.end) return
      g.active = true
      g.end = end
      emit(Message.Resized({ id: g.origin.id, end, final: false }))
    }
  }

  const onPointerUp = () => {
    const g = gesture
    if (g === null) return
    stop()
    if (g.kind === "draw") {
      const start = g.start
      const end = g.end - g.start < STEP ? Math.min(start + DEFAULT_LENGTH, GRID_END) : g.end
      emit(Message.Drew({ day: g.day, start: Math.min(start, end - STEP), end, final: true }))
    } else if (g.kind === "move") {
      if (g.active) {
        emit(Message.Moved({ id: g.origin.id, day: g.day, start: g.start, final: true }))
        refocus(g.origin.id)
      }
    } else if (g.active) {
      emit(Message.Resized({ id: g.origin.id, end: g.end, final: true }))
      refocus(g.origin.id)
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target instanceof Element ? event.target : null
    if (target === null) return
    const ev = target.closest("[data-event]")
    if (ev !== null) {
      if (!event.altKey || !event.key.startsWith("Arrow")) return
      event.preventDefault()
      const d = eventData(ev)
      const length = d.end - d.start
      if (event.shiftKey) {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          const end = clamp(d.end + (event.key === "ArrowDown" ? STEP : -STEP), d.start + STEP, GRID_END)
          emit(Message.Resized({ id: d.id, end, final: true }))
          refocus(d.id)
        }
        return
      }
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const start = clamp(d.start + (event.key === "ArrowDown" ? STEP : -STEP), GRID_START, GRID_END - length)
        emit(Message.Moved({ id: d.id, day: d.day, start, final: true }))
      } else {
        const day = clamp(d.day + (event.key === "ArrowRight" ? 1 : -1), firstDay(), lastDay())
        emit(Message.Moved({ id: d.id, day, start: d.start, final: true }))
      }
      refocus(d.id)
      return
    }
    if (target !== node || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === "ArrowLeft") emit(Message.Keyed({ key: "left" }))
    else if (event.key === "ArrowRight") emit(Message.Keyed({ key: "right" }))
    else if (event.key === "t" || event.key === "T") emit(Message.Keyed({ key: "today" }))
    else if (event.key === "n" || event.key === "N") emit(Message.Keyed({ key: "new" }))
    else return
    event.preventDefault()
  }

  const listeners: ReadonlyArray<readonly [string, EventListener]> = [
    ["pointerdown", onPointerDown as EventListener],
    ["pointermove", onPointerMove as EventListener],
    ["pointerup", onPointerUp as EventListener],
    ["pointercancel", ((event: Event) => onEscape(Object.assign(new KeyboardEvent("keydown", { key: "Escape" }), { event }))) as EventListener],
    ["keydown", onKeyDown as EventListener]
  ]
  for (const [name, listener] of listeners) node.addEventListener(name, listener)
  return () => {
    stop()
    for (const [name, listener] of listeners) node.removeEventListener(name, listener)
  }
})

/** Focuses its element once it is on the page (the new event's title). */
const FocusOnCreate = Mount.make("WeekCalendarFocus", { args: { token: Schema.Number } }, (node: unknown) =>
  Effect.gen(function*() {
    if (node instanceof HTMLElement) requestAnimationFrame(() => node.focus())
    return Component.noop
  }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// Layout
// -----------------------------------------------------------------------------

/** Side by side columns for visits that overlap in time. */
const lanesFor = (visits: ReadonlyArray<Visit>): Map<string, { readonly lane: number; readonly lanes: number }> => {
  const sorted = [...visits].sort((a, b) => a.start - b.start || a.end - b.end)
  const out = new Map<string, { lane: number; lanes: number }>()
  let cluster: Array<{ lane: number; lanes: number }> = []
  let laneEnds: Array<number> = []
  let clusterEnd = -1
  const close = () => {
    for (const member of cluster) member.lanes = laneEnds.length
    cluster = []
    laneEnds = []
  }
  for (const v of sorted) {
    if (v.start >= clusterEnd) close()
    let lane = laneEnds.findIndex((end) => end <= v.start)
    if (lane < 0) lane = laneEnds.length
    laneEnds[lane] = v.end
    clusterEnd = cluster.length === 0 ? v.end : Math.max(clusterEnd, v.end)
    const entry = { lane, lanes: 1 }
    cluster.push(entry)
    out.set(v.id, entry)
  }
  close()
  return out
}

const pct = (minutes: number) => ((minutes - GRID_START) / (GRID_END - GRID_START)) * 100

export const WeekCalendar = Html.component({
  name: "WeekCalendarBlock",
  model: Schema.Struct({
    view: Schema.String,
    anchor: Schema.Number,
    visits: Schema.Array(Visit),
    allDay: Schema.Array(AllDay),
    hidden: Schema.Array(Schema.Number),
    draft: Schema.NullOr(Draft),
    nextId: Schema.Number,
    announcement: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    view: "week",
    anchor: TODAY,
    visits: initialVisits,
    allDay: initialAllDay,
    hidden: [],
    draft: null,
    nextId: 1,
    announcement: ""
  }),
  update: {
    Viewed: ($, { view }) => $.evolve({ view }),
    Stepped: ($, { dir }) => $.evolve({ anchor: $.model.anchor + dir * ($.model.view === "day" ? 1 : 7) }),
    WentToday: ($) => $.evolve({ anchor: TODAY }),
    Picked: ($, { day }) => $.evolve({ anchor: day }),
    Toggled: ($, { cal, shown }) =>
      $.evolve({ hidden: shown ? $.model.hidden.filter((c) => c !== cal) : [...$.model.hidden.filter((c) => c !== cal), cal] }),
    Drew: ($, { day, start, end, final }) =>
      $.evolve({
        draft: {
          day,
          start,
          end,
          title: $.model.draft?.title ?? "",
          cal: $.model.draft?.cal ?? 0,
          ready: final
        }
      }),
    DrawCancelled: ($) => $.evolve({ draft: null }),
    Moved: ($, { id, day, start, final }) => {
      const visit = $.model.visits.find((v) => v.id === id)
      if (visit === undefined) return $.model
      const end = start + (visit.end - visit.start)
      const visits = $.model.visits.map((v) => (v.id === id ? { ...v, day, start, end } : v))
      return $.evolve({
        visits,
        ...(final ? { announcement: `Moved ${visit.title} to ${weekdayLong(day)}, ${monthDay(day)}, ${timeRange(start, end)}.` } : {})
      })
    },
    Resized: ($, { id, end, final }) => {
      const visit = $.model.visits.find((v) => v.id === id)
      if (visit === undefined) return $.model
      return $.evolve({
        visits: $.model.visits.map((v) => (v.id === id ? { ...v, end } : v)),
        ...(final ? { announcement: `${visit.title} now runs ${timeRange(visit.start, end)}.` } : {})
      })
    },
    Keyed: ($, { key }) => {
      if (key === "left") return $.evolve({ anchor: $.model.anchor - 1 })
      if (key === "right") return $.evolve({ anchor: $.model.anchor + 1 })
      if (key === "today") return $.evolve({ anchor: TODAY })
      return $.evolve({
        draft: { day: $.model.anchor, start: t(9), end: t(9) + DEFAULT_LENGTH, title: "", cal: 0, ready: true }
      })
    },
    NewEvent: ($) =>
      $.evolve({ draft: { day: $.model.anchor, start: t(9), end: t(9) + DEFAULT_LENGTH, title: "", cal: 0, ready: true } }),
    EditedTitle: ($, { value }) => ($.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, title: value } })),
    PickedCalendar: ($, { cal }) => ($.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, cal } })),
    Saved: ($) => {
      const draft = $.model.draft
      if (draft === null) return $.model
      const title = draft.title.trim() === "" ? "New visit" : draft.title.trim()
      const visit: Visit = { id: `n${$.model.nextId}`, title, cal: draft.cal, day: draft.day, start: draft.start, end: draft.end }
      return $.evolve({
        visits: [...$.model.visits, visit],
        draft: null,
        nextId: $.model.nextId + 1,
        announcement: `Added ${title}.`
      })
    },
    Cancelled: ($) => $.evolve({ draft: null })
  },
  view: (h, model) => {
    const view = model.view as View
    const days = rangeDays(view, model.anchor)
    const first = days[0]!
    const last = days[days.length - 1]!
    const shownVisits = model.visits.filter((v) => !model.hidden.includes(v.cal))
    const shownAllDay = model.allDay.filter((a) => !model.hidden.includes(a.cal))
    const cols = `repeat(${days.length}, minmax(0, 1fr))`
    const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i)
    const hintId = h.id("week-calendar", "hint")
    const draft = model.draft

    const toolbar = h.div.attr("class", "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
      h.div.attr("class", "flex items-center gap-1").children(
        Button(h, { variant: "outline", className: "h-9 px-3 font-semibold" })
          .attr("type", "button")
          .on("click", Message.WentToday())
          .children("Today"),
        Button(h, { variant: "ghost", size: "icon-sm" })
          .attr("type", "button")
          .attr("aria-label", "Previous range")
          .on("click", Message.Stepped({ dir: -1 }))
          .children(Icon(h, ChevronLeftIcon, { size: 16 })),
        Button(h, { variant: "ghost", size: "icon-sm" })
          .attr("type", "button")
          .attr("aria-label", "Next range")
          .on("click", Message.Stepped({ dir: 1 }))
          .children(Icon(h, ChevronRightIcon, { size: 16 })),
        h.span.attr("class", "ml-1 text-sm font-medium tabular-nums").attr("aria-live", "polite").children(rangeLabel(view, days))
      ),
      h.div.attr("class", "flex flex-wrap items-center gap-2").children(
        PillSwitch(h, {
          key: "week-calendar-view",
          label: "View",
          value: model.view,
          options: [
            { value: "week", label: "Week" },
            { value: "work", label: "Work week" },
            { value: "day", label: "Day" },
            { value: "agenda", label: "Agenda" }
          ],
          onChange: (value) => Message.Viewed({ view: value })
        }),
        DropdownMenu(h, {
          key: "week-calendar-calendars",
          trigger: Button(h, { variant: "outline", className: "h-9 gap-2 px-3 font-semibold" }).children(
            "Calendars",
            Icon(h, ChevronDown, { size: 16, className: "text-muted-foreground" })
          ),
          align: "end",
          className: "w-56",
          nodes: [
            DropdownMenuLabel({}, "Show calendars"),
            ...CALENDARS.map((c, i) =>
              DropdownMenuCheckboxItem(
                {
                  value: `cal-${i}`,
                  label: c.name,
                  checked: !model.hidden.includes(i),
                  onCheckedChange: (checked: boolean) => Message.Toggled({ cal: i, shown: checked })
                },
                h.span.attr("aria-hidden", "true").attr("class", cn("mr-2 size-2 rounded-full", TONE[c.tone].dot)),
                c.name
              )
            )
          ]
        } as any),
        Button(h, { className: "h-9 gap-2 px-3 font-semibold" })
          .attr("type", "button")
          .on("click", Message.NewEvent())
          .children(Icon(h, PlusIcon, { size: 16 }), "New event")
      )
    )

    const draftForm = draft !== null && draft.ready
      ? h.form
        .key("draft-form")
        .attr("aria-label", "New event")
        .attr("class", "flex flex-col gap-3 border-b border-border px-5 py-3")
        .on("submit", Message.Saved(), { preventDefault: true })
        .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.Cancelled() : undefined))
        .children(
          h.div.attr("class", "flex flex-wrap items-center gap-3").children(
            Input(h, { className: "max-w-xs" })
              .attr("aria-label", "Event title")
              .attr("placeholder", "New visit")
              .attr("autocomplete", "off")
              .value(draft.title)
              .on("input", ({ value }: { readonly value: string }) => Message.EditedTitle({ value }))
              .onMount(FocusOnCreate({ token: 1 })),
            h.span
              .attr("class", "text-sm tabular-nums text-muted-foreground")
              .children(`${weekdayLong(draft.day)}, ${monthDay(draft.day)}, ${timeRange(draft.start, draft.end)}`)
          ),
          h.div.attr("class", "flex flex-wrap items-center justify-between gap-3").children(
            h.div
              .attr("role", "radiogroup")
              .attr("aria-label", "Calendar")
              .attr("class", "flex flex-wrap gap-1")
              .onMount(RovingFocus({ selectOnArrow: true, loop: true }))
              .children(
                CALENDARS.map((c, i) => {
                  const on = i === draft.cal
                  return h.div
                    .key(`cal-${i}`)
                    .attr("role", "radio")
                    .attr("aria-checked", on ? "true" : "false")
                    .attr("data-radix-collection-item", "")
                    .attr("data-state", on ? "checked" : "unchecked")
                    .attr("tabindex", on ? "0" : "-1")
                    .attr(
                      "class",
                      cn(
                        "flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        on ? "border-transparent bg-muted font-medium text-foreground" : "border-border text-muted-foreground"
                      )
                    )
                    .on("click", Message.PickedCalendar({ cal: i }))
                    .children(h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", TONE[c.tone].dot)), c.name)
                })
              ),
            h.div.attr("class", "flex gap-2").children(
              Button(h, { variant: "ghost" }).attr("type", "button").on("click", Message.Cancelled()).children("Cancel"),
              Button(h).attr("type", "submit").children("Save")
            )
          )
        )
      : ""

    // ---- the grid ----------------------------------------------------------

    const headerCell = (day: number) => {
      const today = day === TODAY
      const selected = day === model.anchor
      return h.button
        .key(`head-${day}`)
        .attr("type", "button")
        .attr("aria-label", `${weekdayLong(day)}, ${monthDay(day)}`)
        .attr("aria-pressed", selected ? "true" : "false")
        .attr("class", "flex flex-col items-center gap-0.5 py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")
        .on("click", Message.Picked({ day }))
        .children(
          h.span.attr("class", today ? "text-foreground" : "text-muted-foreground").children(weekdayShort(day)),
          h.span
            .attr(
              "class",
              cn(
                "grid size-7 place-items-center rounded-full text-sm font-semibold tabular-nums",
                today && "bg-primary text-primary-foreground",
                selected && !today && "ring-2 ring-foreground"
              )
            )
            .children(String(dayNumber(day)))
        )
    }

    const allDayRows = (() => {
      const rows: Array<number> = []
      return shownAllDay
        .filter((a) => a.to >= first && a.from <= last)
        .map((a) => {
          const from = Math.max(a.from, first)
          const to = Math.min(a.to, last)
          let row = rows.findIndex((end) => end < from)
          if (row < 0) row = rows.length
          rows[row] = to
          return { a, from, to, row }
        })
    })()

    const allDay = h.div.attr("class", "flex border-b border-border").children(
      h.span.attr("class", "w-14 shrink-0 py-1.5 pr-2 text-right text-xs text-muted-foreground").children("All day"),
      h.ul
        .attr("aria-label", "All-day events")
        .attr("class", "grid min-h-8 flex-1 gap-y-1 py-1")
        .style({ gridTemplateColumns: cols })
        .children(
          allDayRows.map(({ a, from, to, row }) =>
            h.li
              .key(a.id)
              .attr("class", cn("relative isolate mx-0.5 truncate rounded-md border-l-2 px-1.5 py-0.5 text-xs font-medium", TONE[CALENDARS[a.cal]!.tone].border))
              .style({ gridColumn: `${from - first + 1} / ${to - first + 2}`, gridRow: String(row + 1) })
              .children(
                h.span.attr("aria-hidden", "true").attr("class", cn("absolute inset-0 -z-10 rounded-r-md opacity-20", TONE[CALENDARS[a.cal]!.tone].bg)),
                a.title,
                h.span.attr("class", "sr-only").children(`, ${monthDay(a.from)} to ${monthDay(a.to)}`)
              )
          )
        )
    )

    const visitBox = (v: Visit, layout: { readonly lane: number; readonly lanes: number }) => {
      const tone = TONE[CALENDARS[v.cal]!.tone]
      const width = 100 / layout.lanes
      return h.div
        .key(v.id)
        .attr("class", "absolute px-0.5")
        .style({
          top: `${pct(v.start)}%`,
          height: `${((v.end - v.start) / (GRID_END - GRID_START)) * 100}%`,
          left: `${layout.lane * width}%`,
          width: `${width}%`
        })
        .children(
          h.div
            .attr("role", "button")
            .attr("tabindex", "0")
            .attr("data-event", v.id)
            .attr("data-day", String(v.day))
            .attr("data-start", String(v.start))
            .attr("data-end", String(v.end))
            .attr(
              "aria-label",
              `${v.title}, ${CALENDARS[v.cal]!.name}, ${weekdayLong(v.day)}, ${monthDay(v.day)}, ${timeRange(v.start, v.end)}`
            )
            .attr("aria-describedby", hintId)
            .attr(
              "class",
              cn(
                "group relative isolate flex h-full cursor-grab touch-none flex-col overflow-hidden rounded-md border-l-2 px-1.5 py-0.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                tone.border
              )
            )
            .children(
              h.span.attr("aria-hidden", "true").attr("class", cn("absolute inset-0 -z-10 opacity-20 group-hover:opacity-30", tone.bg)),
              h.span.attr("class", "truncate text-xs font-medium").children(v.title),
              v.end - v.start >= 45
                ? h.span.attr("class", "truncate text-xs tabular-nums text-muted-foreground").children(timeRange(v.start, v.end))
                : "",
              h.span.attr("aria-hidden", "true").attr("data-resize", "").attr("class", "absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize")
            )
        )
    }

    const dayColumn = (day: number) => {
      const visits = shownVisits.filter((v) => v.day === day)
      const lanes = lanesFor(visits)
      return h.div
        .key(`col-${day}`)
        .attr("role", "group")
        .attr("aria-label", `Events on ${weekdayLong(day)}, ${monthDay(day)}`)
        .attr("data-day-col", "")
        .attr("data-day", String(day))
        .attr("class", "relative cursor-crosshair border-l border-border")
        .children(
          day === TODAY ? h.span.key("today").attr("aria-hidden", "true").attr("class", "pointer-events-none absolute inset-0 bg-muted/40") : "",
          visits.map((v) => visitBox(v, lanes.get(v.id) ?? { lane: 0, lanes: 1 })),
          draft !== null && draft.day === day
            ? h.div
              .key("draft")
              .attr("aria-hidden", "true")
              .attr(
                "class",
                cn(
                  "pointer-events-none absolute inset-x-0.5 rounded-md border-2 border-dashed px-1.5 py-0.5 text-xs",
                  TONE[CALENDARS[draft.cal]!.tone].border
                )
              )
              .style({ top: `${pct(draft.start)}%`, height: `${((draft.end - draft.start) / (GRID_END - GRID_START)) * 100}%` })
              .children(h.span.attr("class", "tabular-nums text-muted-foreground").children(timeRange(draft.start, draft.end)))
            : "",
          day === TODAY && NOW >= GRID_START && NOW <= GRID_END
            ? h.span
              .key("now")
              .attr("aria-hidden", "true")
              .attr("class", "pointer-events-none absolute inset-x-0 z-10 h-px bg-pink-400")
              .style({ top: `${pct(NOW)}%` })
              .children(h.span.attr("class", "absolute -left-1 -top-[0.3125rem] size-2.5 rounded-full bg-pink-400"))
            : ""
        )
    }

    const grid = h.div
      .key("grid")
      .attr("tabindex", "0")
      .attr(
        "aria-label",
        `Calendar grid, ${rangeLabel(view, days)}. Left and right pick a day, T goes to today, N drafts an event.`
      )
      .attr(
        "class",
        "overflow-auto outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      )
      .style({ maxHeight: "510px" })
      .onMount(GridGestures({ view: model.view }))
      .children(
        h.div.attr("class", "min-w-[40rem]").children(
          h.div.attr("class", "sticky top-0 z-20 border-b border-border bg-card").children(
            h.div.attr("class", "flex").children(
              h.span.attr("class", "w-14 shrink-0"),
              h.div.attr("class", "grid flex-1").style({ gridTemplateColumns: cols }).children(days.map(headerCell))
            ),
            allDay
          ),
          h.div.attr("class", "flex").children(
            h.p.attr("id", hintId).attr("class", "sr-only").children(
              "Alt with an arrow key moves the event. Shift, Alt and up or down changes its length."
            ),
            h.div.attr("aria-hidden", "true").attr("class", "relative w-14 shrink-0").children(
              hours.map((hour) =>
                h.span
                  .key(`label-${hour}`)
                  .attr("class", "absolute right-2 -translate-y-1/2 whitespace-nowrap text-xs tabular-nums text-muted-foreground")
                  .style({ top: `${pct(hour * 60)}%` })
                  .children(hour === FIRST_HOUR ? "" : hourLabel(hour))
              )
            ),
            h.div
              .attr("data-grid-body", "")
              .attr("data-first-day", String(first))
              .attr("data-last-day", String(last))
              .attr("class", "relative grid flex-1 select-none")
              .style({ gridTemplateColumns: cols, height: `${((GRID_END - GRID_START) / 60) * HOUR_PX}px` })
              .children(
                hours.map((hour) =>
                  h.span
                    .key(`line-${hour}`)
                    .attr("aria-hidden", "true")
                    .attr("class", "pointer-events-none absolute inset-x-0 border-t border-border")
                    .style({ top: `${pct(hour * 60)}%` })
                ),
                days.map(dayColumn)
              )
          )
        )
      )

    // ---- the agenda ----------------------------------------------------------

    const agenda = h.div
      .key("agenda")
      .attr("aria-label", "Agenda")
      .attr("role", "list")
      .attr("class", "flex flex-col gap-4 overflow-auto px-5 py-4")
      .style({ maxHeight: "510px" })
      .children(
        days.map((day) => {
          const visits = shownVisits.filter((v) => v.day === day).sort((a, b) => a.start - b.start)
          return h.section
            .key(`agenda-${day}`)
            .attr("role", "listitem")
            .attr("class", "grid grid-cols-[10.5rem_1fr] gap-x-3 text-sm")
            .children(
              h.h3.attr("class", "font-medium").children(`${weekdayLong(day)}, ${monthDay(day)}`),
              visits.length === 0
                ? h.p.attr("class", "text-muted-foreground").children("Nothing booked")
                : h.ul.attr("class", "flex flex-col gap-2").children(
                  visits.map((v) =>
                    h.li.key(v.id).attr("class", "grid grid-cols-[auto_11rem_1fr] items-baseline gap-x-2").children(
                      h.span.attr("aria-hidden", "true").attr("class", cn("size-2 rounded-full", TONE[CALENDARS[v.cal]!.tone].dot)),
                      h.span.attr("class", "text-muted-foreground").children(timeRange(v.start, v.end)),
                      h.span.children(v.title)
                    )
                  )
                )
            )
        })
      )

    return Card(h, { className: "@container w-full overflow-hidden rounded-2xl bg-card shadow-sm" })
      .attr("role", "region")
      .attr("aria-label", "Harbour Street clinic calendar")
      .children(
        h.header.attr("class", "flex flex-wrap items-center justify-between gap-3 px-5 pt-6 pb-2").children(
          h.h2.attr("class", "text-base font-semibold").children("Harbour Street clinic"),
          h.span.attr("class", "flex items-center gap-1.5 text-xs text-muted-foreground").children(
            Icon(h, GlobeIcon, { size: 14 }),
            "London time"
          )
        ),
        toolbar,
        draftForm,
        h.p.attr("class", "sr-only").attr("role", "status").attr("aria-live", "polite").children(model.announcement),
        h.div.attr("class", "relative overflow-hidden").children(view === "agenda" ? agenda : grid)
      )
  }
})

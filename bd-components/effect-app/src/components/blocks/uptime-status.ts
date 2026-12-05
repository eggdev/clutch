// Service status page: five services over 90 days as strips of daily marks,
// the selected service's response time over the last 24 hours, and the
// incidents behind the marks. A strip reads by pointer (a tooltip per day) or
// by keyboard (arrow keys walk the days); a day with an incident opens it in
// the incidents column. "Simulate incident" shows how the page looks when a
// service goes down, with nobody affected.
import { area, curveLinear, line } from "d3-shape"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  addDays,
  ArrowLeftIcon,
  clamp,
  FloatingTip,
  FocusOn,
  fmtMonthDay,
  fmtWeekdayMonthDay,
  fmt,
  ink,
  Panel,
  PanelHeader,
  pointerTrack,
  rng,
  StatusMark,
  statusLabel,
  type Status
} from "./_charts-kit"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Data
// -----------------------------------------------------------------------------

const DAYS = 90
/** The first of the 90 days: 3 August 2026; the last is 31 October. */
const FIRST_DAY = new Date(2026, 7, 3)
const POINTS = 48
const dayDate = (day: number) => addDays(FIRST_DAY, day)

interface Service {
  readonly name: string
  readonly uptime: number
  /** Response time over 24 hours: its mean, lowest and highest, in milliseconds. */
  readonly mean: number
  readonly low: number
  readonly high: number
}

const services: ReadonlyArray<Service> = [
  { name: "Booking page", uptime: 99.96, mean: 189, low: 158, high: 212 },
  { name: "Clinic calendar", uptime: 99.95, mean: 142, low: 118, high: 171 },
  { name: "Reminders", uptime: 99.96, mean: 233, low: 201, high: 268 },
  { name: "Patient records", uptime: 99.98, mean: 121, low: 98, high: 149 },
  { name: "Sign-in", uptime: 99.97, mean: 96, low: 74, high: 122 }
]
const REMINDERS = 2

interface Incident {
  readonly id: string
  readonly service: number
  /** The day's index in the 90, or -1 for today's simulated outage. */
  readonly day: number
  readonly status: Exclude<Status, "good">
  readonly title: string
  readonly minutes: number
  readonly started: string
  readonly effect: string
}

const incidents: ReadonlyArray<Incident> = [
  {
    id: "reminders-oct-24",
    service: 2,
    day: 82,
    status: "risk",
    title: "Reminder texts sent late",
    minutes: 47,
    started: "07:40",
    effect: "Appointment reminders left the queue up to 47 minutes late. No texts were lost."
  },
  {
    id: "booking-oct-12",
    service: 0,
    day: 70,
    status: "watch",
    title: "Booking page slow to load",
    minutes: 12,
    started: "12:05",
    effect: "The page took several seconds to open. Bookings still went through."
  },
  {
    id: "calendar-oct-5",
    service: 1,
    day: 63,
    status: "risk",
    title: "Calendar changes did not save",
    minutes: 64,
    started: "09:18",
    effect: "Changes made in the calendar were not kept. Clinics were asked to re-enter them once the fix was live."
  },
  {
    id: "signin-sep-28",
    service: 4,
    day: 56,
    status: "watch",
    title: "Sign-in codes arrived late",
    minutes: 8,
    started: "08:52",
    effect: "One-time sign-in codes took up to a minute to arrive."
  },
  {
    id: "records-sep-20",
    service: 3,
    day: 48,
    status: "watch",
    title: "Patient records slow to open",
    minutes: 9,
    started: "15:31",
    effect: "Records opened slowly. Nothing was changed or lost."
  },
  {
    id: "booking-sep-3",
    service: 0,
    day: 31,
    status: "risk",
    title: "Booking page would not open",
    minutes: 31,
    started: "06:12",
    effect: "The booking page showed an error. Phone and front-desk bookings were not affected."
  },
  {
    id: "signin-aug-9",
    service: 4,
    day: 6,
    status: "watch",
    title: "Sign-in asked twice",
    minutes: 5,
    started: "10:44",
    effect: "Some people were asked to sign in a second time."
  }
]

const simulated: Incident = {
  id: "simulated",
  service: REMINDERS,
  day: -1,
  status: "risk",
  title: "Simulated outage",
  minutes: 38,
  started: "13:20",
  effect: "This is a simulation. No clinic is affected."
}

const incidentOn = (service: number, day: number, simulating: boolean): Incident | undefined =>
  simulating && service === REMINDERS && day === DAYS - 1
    ? simulated
    : incidents.find((i) => i.service === service && i.day === day)

const statusOn = (service: number, day: number, simulating: boolean): Status => incidentOn(service, day, simulating)?.status ?? "good"

const SIM_UPTIME = 99.89

const dateText = (i: Incident) => (i.day < 0 ? "Today" : fmtMonthDay(dayDate(i.day)))

const clock = (start: string, add: number) => {
  const [hh, mm] = start.split(":").map(Number) as [number, number]
  const total = hh * 60 + mm + add
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

// -----------------------------------------------------------------------------
// Response time: 48 half-hour points, 14:30 on 30 October to 14:00 on 31 October
// -----------------------------------------------------------------------------

/** A series between `low` and `high` whose mean is `mean`, from a lumpy shape. */
const fitted = (shape: ReadonlyArray<number>, low: number, high: number, mean: number): ReadonlyArray<number> => {
  const lo = Math.min(...shape)
  const hi = Math.max(...shape)
  const unit = shape.map((s) => (s - lo) / (hi - lo || 1))
  const target = (mean - low) / (high - low)
  const avg = (p: number) => unit.reduce((a, u) => a + u ** p, 0) / unit.length
  let a = 0.1
  let b = 12
  for (let k = 0; k < 40; k++) {
    const mid = (a + b) / 2
    if (avg(mid) > target) a = mid
    else b = mid
  }
  const p = (a + b) / 2
  return unit.map((u) => Math.round(low + (high - low) * u ** p))
}

const normal = (service: number): ReadonlyArray<number> => {
  const s = services[service]!
  const next = rng(service * 7919 + 13)
  const p1 = next() * 6
  const p2 = next() * 6
  const p3 = next() * 6
  const shape = Array.from({ length: POINTS }, (_, i) => 0.55 * Math.sin(i * 0.31 + p1) + 0.4 * Math.sin(i * 0.83 + p2) + 0.25 * Math.sin(i * 1.7 + p3) + (next() - 0.5) * 0.3)
  return fitted(shape, s.low, s.high, s.mean)
}

const spiking = (): ReadonlyArray<number> => {
  const next = rng(4242)
  const shape = Array.from({ length: POINTS }, (_, i) => 0.06 + next() * 0.07 + Math.exp(-(((i - 41) / 3.2) ** 2)) + 0.5 * Math.exp(-(((i - 33) / 2.6) ** 2)) + 0.22 * Math.exp(-(((i - 45) / 1.6) ** 2)))
  return fitted(shape, 136, 1037, 294)
}

const normalSeries = services.map((_, i) => normal(i))
const spikeSeries = spiking()
const mean = (v: ReadonlyArray<number>) => Math.round(v.reduce((a, b) => a + b, 0) / v.length)

const pointTime = (index: number) => {
  const d = new Date(2026, 9, 30, 14, 30 + index * 30)
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return { clock: `${hh}:${mm}`, long: `${fmtMonthDay(d)}, ${hh}:${mm}` }
}

const BLUE = "oklch(0.72 0.12 250)"
/** The strip's marks: the status inks, with a softer green than the icons use. */
const barInk: Record<Status, string> = { ...ink, good: "oklch(0.84 0.13 145)" }

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number },
  RadioKey: { key: Schema.String },
  BarHovered: { service: Schema.Number, day: Schema.Number },
  BarClicked: { service: Schema.Number, day: Schema.Number },
  StripFocused: { service: Schema.Number },
  StripBlurred: {},
  StripKey: { service: Schema.Number, key: Schema.String },
  ChartHovered: { index: Schema.Number },
  ChartFocused: {},
  ChartBlurred: {},
  ChartKey: { key: Schema.String },
  ToggledSimulation: {},
  OpenedIncident: { id: Schema.String },
  ClosedIncident: {},
  ShownInChart: { index: Schema.Number }
})

const BarTrack = pointerTrack<typeof Message.Type>("UptimeBarTrack", {
  move: ({ hit }) => {
    const [, service, day] = hit?.startsWith("b:") ? hit.split(":") : []
    return service === undefined ? Message.BarHovered({ service: -1, day: -1 }) : Message.BarHovered({ service: Number(service), day: Number(day) })
  },
  leave: () => Message.BarHovered({ service: -1, day: -1 }),
  click: ({ hit }) => {
    const [, service, day] = hit?.startsWith("b:") ? hit.split(":") : []
    return service === undefined ? undefined : Message.BarClicked({ service: Number(service), day: Number(day) })
  }
})

const ChartTrack = pointerTrack<typeof Message.Type>("UptimeChartTrack", {
  move: ({ x, width }) => Message.ChartHovered({ index: clamp(Math.round((x / width) * (POINTS - 1)), 0, POINTS - 1) }),
  leave: () => Message.ChartHovered({ index: -1 })
})

export const UptimeStatus = Html.component({
  name: "UptimeStatus",
  model: Schema.Struct({
    selected: Schema.Number,
    /** Counts keyboard moves between the radios, to carry focus along. */
    moved: Schema.Number,
    simulating: Schema.Boolean,
    hoverService: Schema.Number,
    hoverDay: Schema.Number,
    focusService: Schema.Number,
    focusDay: Schema.Number,
    chartHover: Schema.Number,
    chartFocus: Schema.Number,
    open: Schema.String,
    lastOpen: Schema.String,
    returned: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({
    selected: 0,
    moved: 0,
    simulating: false,
    hoverService: -1,
    hoverDay: -1,
    focusService: -1,
    focusDay: DAYS - 1,
    chartHover: -1,
    chartFocus: -1,
    open: "",
    lastOpen: "",
    returned: 0
  }),
  update: {
    Selected: ($, { index }) => $.evolve({ selected: index, moved: 0 }),
    RadioKey: ($, { key }) => {
      const at = $.model.selected
      const last = services.length - 1
      const next = key === "ArrowDown" || key === "ArrowRight" ? at + 1 : key === "ArrowUp" || key === "ArrowLeft" ? at - 1 : key === "Home" ? 0 : key === "End" ? last : at
      const index = clamp(next, 0, last)
      return index === at ? $.model : $.evolve({ selected: index, moved: $.model.moved + 1 })
    },
    BarHovered: ($, { service, day }) => $.evolve({ hoverService: service, hoverDay: day }),
    BarClicked: ($, { service, day }) => {
      const found = incidentOn(service, day, $.model.simulating)
      return $.evolve({ selected: service, moved: 0, open: found?.id ?? $.model.open, focusDay: day })
    },
    StripFocused: ($, { service }) => $.evolve({ focusService: service, focusDay: $.model.focusService === service ? $.model.focusDay : DAYS - 1 }),
    StripBlurred: ($) => $.evolve({ focusService: -1 }),
    StripKey: ($, { service, key }) => {
      const day = $.model.focusDay
      if (key === "Enter" || key === " ") {
        const found = incidentOn(service, day, $.model.simulating)
        return $.evolve({ selected: service, moved: 0, open: found?.id ?? $.model.open })
      }
      const next = key === "ArrowRight" ? day + 1 : key === "ArrowLeft" ? day - 1 : key === "Home" ? 0 : key === "End" ? DAYS - 1 : day
      return $.evolve({ focusDay: clamp(next, 0, DAYS - 1) })
    },
    ChartHovered: ($, { index }) => $.evolve({ chartHover: index }),
    ChartFocused: ($) => ($.model.chartFocus >= 0 ? $.model : $.evolve({ chartFocus: POINTS - 1 })),
    ChartBlurred: ($) => $.evolve({ chartFocus: -1 }),
    ChartKey: ($, { key }) => {
      const at = $.model.chartFocus < 0 ? POINTS - 1 : $.model.chartFocus
      const next = key === "ArrowRight" ? at + 1 : key === "ArrowLeft" ? at - 1 : key === "Home" ? 0 : key === "End" ? POINTS - 1 : at
      return $.evolve({ chartFocus: clamp(next, 0, POINTS - 1), chartHover: -1 })
    },
    ToggledSimulation: ($) =>
      $.model.simulating
        ? $.evolve({ simulating: false, open: $.model.open === simulated.id ? "" : $.model.open })
        : $.evolve({ simulating: true, selected: REMINDERS, moved: 0 }),
    OpenedIncident: ($, { id }) => $.evolve({ open: id }),
    ClosedIncident: ($) => $.evolve({ open: "", lastOpen: $.model.open, returned: $.model.returned + 1 }),
    ShownInChart: ($, { index }) => $.evolve({ selected: index, moved: 0 })
  },
  view: (h, model) => {
    const sim = model.simulating
    const selected = clamp(model.selected, 0, services.length - 1)
    const service = services[selected]!
    const atRisk = sim

    // What the pointer or keyboard is on, in the strips.
    const barService = model.hoverService >= 0 ? model.hoverService : model.focusService
    const barDay = model.hoverService >= 0 ? model.hoverDay : model.focusDay

    // The response chart.
    const series = sim && selected === REMINDERS ? spikeSeries : normalSeries[selected]!
    const lowest = Math.min(...series)
    const highest = Math.max(...series)
    const domainLow = Math.round(lowest * 0.924)
    const domainHigh = Math.floor(highest * 1.04)
    const ticks = [0, 1, 2, 3].map((k) => Math.round(domainLow + ((domainHigh - domainLow) * (3 - k)) / 3))
    const xOf = (i: number) => (i / (POINTS - 1)) * 100
    const yOf = (v: number) => ((domainHigh - v) / (domainHigh - domainLow)) * 100
    const stroke = line<number>()
      .x((_, i) => xOf(i))
      .y((v) => yOf(v))
      .curve(curveLinear)(series as Array<number>) ?? ""
    const fill = area<number>()
      .x((_, i) => xOf(i))
      .y0(100)
      .y1((v) => yOf(v))
      .curve(curveLinear)(series as Array<number>) ?? ""
    const chartAt = model.chartHover >= 0 ? model.chartHover : model.chartFocus
    const chartWord = chartAt >= 0 ? `${pointTime(chartAt).long}: ${series[chartAt]} ms` : ""

    const listed = (sim ? [simulated, ...incidents] : incidents).slice(0, 4)
    const opened = model.open === "" ? undefined : [simulated, ...incidents].find((i) => i.id === model.open)

    const uptimeOf = (i: number) => (sim && i === REMINDERS ? SIM_UPTIME : services[i]!.uptime)
    const statusOf = (i: number): Status => (sim && i === REMINDERS ? "risk" : "good")

    const strip = (i: number) => {
      const active = barService === i && barDay >= 0
      const cells = Array.from({ length: DAYS }, (_, day) => {
        const status = statusOn(i, day, sim)
        const lit = !active || barDay === day
        return h.span
          .key(`d${day}`)
          .attr("data-hit", `b:${i}:${day}`)
          .attr("class", "flex h-8 min-w-0 flex-1 cursor-pointer items-end")
          .children(
            h.span
              .attr("aria-hidden", "true")
              .attr("class", cn("block w-full rounded-[3px] motion-safe:transition-opacity motion-safe:duration-150", status === "good" ? "h-full" : status === "watch" ? "h-[18px]" : "h-2"))
              .style({ background: barInk[status], opacity: lit ? "1" : "0.25" })
          )
      })
      const found = active ? incidentOn(i, barDay, sim) : undefined
      const tipStatus = statusOn(i, barDay, sim)
      return h.div
        .key(`strip-${i}`)
        .attr("role", "application")
        .attr("tabindex", "0")
        .attr("aria-roledescription", "daily status strip")
        .attr("aria-label", `${services[i]!.name}, last 90 days. Arrow keys read each day. Enter shows this service in the chart.`)
        .attr("class", "relative flex gap-px rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card")
        .on("focus", Message.StripFocused({ service: i }))
        .on("blur", Message.StripBlurred())
        .on(
          "keydown",
          ({ key }) => (["ArrowLeft", "ArrowRight", "Home", "End", "Enter", " "].includes(key) ? Message.StripKey({ service: i, key }) : undefined),
          { preventDefault: true }
        )
        .children(
          ...cells,
          active
            ? FloatingTip(h, { leftPct: ((barDay + 0.5) / DAYS) * 100, top: "-4px", place: "above", width: 208 })
                .key("tip")
                .children(
                  h.div
                    .attr("class", "flex flex-col gap-1.5 px-3 py-2.5")
                    .children(
                      h.p.attr("class", "text-xs text-muted-foreground").children(fmtWeekdayMonthDay(dayDate(barDay))),
                      h.p
                        .attr("class", "flex items-center gap-2 text-sm text-popover-foreground")
                        .children(
                          StatusMark(h, tipStatus, "size-3.5"),
                          found === undefined ? statusLabel[tipStatus] : `${statusLabel[tipStatus]}, ${found.minutes} min`
                        ),
                      found === undefined ? "" : h.p.attr("class", "text-xs text-muted-foreground").children(found.title)
                    )
                )
            : ""
        )
    }

    const row = (i: number) => {
      const s = services[i]!
      const checked = selected === i
      const status = statusOf(i)
      return h.div
        .key(`row-${i}`)
        .attr("class", cn("grid grid-cols-[20rem_1fr] items-center gap-6 px-5 py-3.5 motion-safe:transition-colors", checked ? "bg-muted/60" : ""))
        .children(
          h.button
            .key("radio")
            .attr("type", "button")
            .attr("role", "radio")
            .attr("aria-checked", checked ? "true" : "false")
            .attr("tabindex", checked ? "0" : "-1")
            .attr("class", "flex min-w-0 items-center rounded-md text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card")
            .onMount(FocusOn({ seq: checked ? model.moved : 0 }) as never)
            .on("click", Message.Selected({ index: i }))
            .on("keydown", ({ key }) => (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(key) ? Message.RadioKey({ key }) : undefined), { preventDefault: true })
            .children(
              h.span
                .key("name")
                .attr("class", "flex w-[11.25rem] shrink-0 items-center gap-3")
                .children(
                  h.span
                    .attr("aria-hidden", "true")
                    .attr("class", cn("flex size-4 shrink-0 items-center justify-center rounded-full border", checked ? "border-primary" : "border-muted-foreground/60"))
                    .children(checked ? h.span.attr("class", "size-2 rounded-full bg-primary") : ""),
                  h.span.attr("class", "truncate font-medium text-foreground").children(s.name)
                ),
              h.span
                .key("status")
                .attr("class", "flex flex-1 items-center gap-2 text-foreground")
                .children(StatusMark(h, status, "size-3.5"), statusLabel[status]),
              h.span
                .key("uptime")
                .attr("class", "text-right text-foreground")
                .children(
                  RollingNumber(h, { key: `uptime-${i}`, text: uptimeOf(i).toFixed(2) }),
                  h.span.attr("aria-hidden", "true").children("%"),
                  h.span.attr("class", "sr-only").children("% uptime over 90 days")
                )
            ),
          strip(i)
        )
    }

    const listRow = (inc: Incident) =>
      h.button
        .key(`inc-${inc.id}`)
        .attr("type", "button")
        .attr("class", "-mx-2 flex w-[calc(100%+1rem)] items-start justify-between gap-4 rounded-md px-2 py-[13px] text-left outline-none motion-safe:transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring")
        .onMount(FocusOn({ seq: model.lastOpen === inc.id ? model.returned : 0 }) as never)
        .on("click", Message.OpenedIncident({ id: inc.id }))
        .children(
          h.span
            .attr("class", "min-w-0")
            .children(
              h.span.attr("class", "block truncate text-sm font-medium text-foreground").children(inc.title),
              h.span.attr("class", "block text-xs text-muted-foreground").children(`${dateText(inc)}, ${services[inc.service]!.name}`)
            ),
          h.span
            .attr("class", "flex shrink-0 flex-col items-end")
            .children(
              h.span.attr("class", "flex items-center gap-1.5 text-sm text-foreground").children(StatusMark(h, inc.status, "size-3.5"), statusLabel[inc.status]),
              h.span.attr("class", "text-xs text-muted-foreground").children(`${inc.minutes} min`)
            )
        )

    const detailRow = (label: string, value: string) =>
      h.div
        .key(`detail-${label}`)
        .attr("class", "flex items-baseline justify-between gap-4 border-b border-border py-2.5 text-sm")
        .children(h.dt.attr("class", "text-muted-foreground").children(label), h.dd.attr("class", "text-right tabular-nums text-foreground").children(value))

    const detail = (inc: Incident) =>
      h.div
        .key("detail")
        .children(
          Button(h, { variant: "outline" })
            .class("h-8 gap-2 px-3 text-sm")
            .onMount(FocusOn({ seq: 1 }) as never)
            .on("click", Message.ClosedIncident())
            .children(Icon(h, ArrowLeftIcon, { className: "size-4" }), "All incidents"),
          h.h3.attr("class", "mt-4 flex items-center gap-2 text-sm font-medium text-foreground").children(StatusMark(h, inc.status, "size-4"), inc.title),
          h.p.attr("class", "mt-2 text-sm leading-5 text-muted-foreground").children(inc.effect),
          h.dl
            .attr("class", "mt-3 border-t border-border")
            .children(
              detailRow("Service", services[inc.service]!.name),
              detailRow("Date", dateText(inc)),
              detailRow("Started", inc.started),
              detailRow("Resolved", inc.day < 0 ? "Not resolved (simulation)" : clock(inc.started, inc.minutes)),
              detailRow("Length", `${inc.minutes} min`),
              detailRow("Status", statusLabel[inc.status])
            ),
          inc.service === selected
            ? ""
            : Button(h, { variant: "ghost" })
                .class("mt-3 h-8 px-2 text-sm")
                .on("click", Message.ShownInChart({ index: inc.service }))
                .children(`Show ${services[inc.service]!.name} in the chart`)
        )

    const swatch = (status: Status, label: string, height: string) =>
      h.span
        .key(`legend-${status}`)
        .attr("class", "flex items-end gap-2")
        .children(h.span.attr("aria-hidden", "true").attr("class", cn("w-1 rounded-[2px]", height)).style({ background: barInk[status] }), h.span.attr("class", "leading-4").children(label))

    return Panel(h, { labelledBy: "uptime-status-title" }).children(
      PanelHeader(
        h,
        {
          id: "uptime-status-title",
          title: atRisk ? `${services[REMINDERS]!.name} at risk` : `All ${services.length} services good`,
          subtitle: atRisk ? "Simulation, no clinic is affected" : "Fernhill status, last 90 days",
          lead: StatusMark(h, atRisk ? "risk" : "good", "mt-1.5 size-5"),
          titleClassName: "text-lg leading-7"
        },
        Button(h, { variant: "outline" })
          .class("h-8 px-3 text-sm")
          .attr("aria-pressed", sim ? "true" : "false")
          .on("click", Message.ToggledSimulation())
          .children(sim ? "End simulation" : "Simulate incident")
      ),
      h.div
        .key("services")
        .attr("class", "pt-3")
        .children(
          h.div
            .key("rows")
            .attr("role", "radiogroup")
            .attr("aria-label", "Service shown in the response time chart")
            .onMount(BarTrack({ on: "1" }) as never)
            .children(...services.map((_, i) => row(i))),
          h.div
            .key("axis")
            .attr("class", "grid grid-cols-[20rem_1fr] gap-6 px-5 pb-3.5 pt-1.5 text-xs text-muted-foreground")
            .children(
              h.div.key("legend").attr("class", "flex items-end gap-4").children(swatch("good", "Good", "h-4"), swatch("watch", "Watch", "h-2.5"), swatch("risk", "At risk", "h-1")),
              h.div.key("dates").attr("class", "flex items-end justify-between").children(h.span.children(fmtMonthDay(FIRST_DAY)), h.span.children("Today"))
            )
        ),
      h.div
        .key("lower")
        .attr("class", "grid grid-cols-[1fr_25rem] border-t border-border")
        .children(
          h.div
            .key("response")
            .attr("class", "min-w-0 p-5")
            .children(
              h.h3.attr("class", "text-sm font-medium text-foreground").children("Response time"),
              h.p
                .attr("class", "mt-2 text-sm leading-5 text-muted-foreground")
                .children(`${service.name} averaged `, RollingNumber(h, { key: "avg", text: fmt(mean(series)) }), " ms over 24 hours."),
              h.div
                .key("chart")
                .attr("class", "mt-3 flex")
                .children(
                  h.div
                    .key("scale")
                    .attr("aria-hidden", "true")
                    .attr("class", "relative h-[223px] w-12 shrink-0 text-xs tabular-nums text-muted-foreground")
                    .children(
                      ...ticks.map((t, k) =>
                        h.span
                          .key(`tick-${k}`)
                          .attr("class", "absolute right-3 leading-4")
                          .style({ top: `${(k / 3) * 100}%`, transform: "translateY(-50%)" })
                          .children(fmt(t))
                      )
                    ),
                  h.div
                    .key("plotcol")
                    .attr("class", "min-w-0 flex-1")
                    .children(
                      h.div
                        .key("plot")
                        .attr("role", "application")
                        .attr("tabindex", "0")
                        .attr("aria-roledescription", "response time chart")
                        .attr("aria-label", `${service.name} response time by half hour, last 24 hours. Use the arrow keys to read each point.`)
                        .attr("class", "relative h-[223px] cursor-crosshair rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring")
                        .onMount(ChartTrack({ on: "1" }) as never)
                        .on("focus", Message.ChartFocused())
                        .on("blur", Message.ChartBlurred())
                        .on("keydown", ({ key }) => (["ArrowLeft", "ArrowRight", "Home", "End"].includes(key) ? Message.ChartKey({ key }) : undefined), { preventDefault: true })
                        .children(
                          ...[0, 1, 2, 3].map((k) =>
                            h.div.key(`grid-${k}`).attr("aria-hidden", "true").attr("class", "pointer-events-none absolute inset-x-0 border-t border-border/70").style({ top: `${(k / 3) * 100}%` })
                          ),
                          h.svg
                            .key("svg")
                            .attrs({ viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true", class: "pointer-events-none absolute inset-0 size-full overflow-visible" })
                            .children(
                              h.path.key("fill").attrs({ d: fill, fill: `color-mix(in oklch, ${BLUE} 12%, transparent)` }),
                              h.path.key("line").attrs({ d: stroke, fill: "none", stroke: BLUE, "stroke-width": "1.5", "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" })
                            ),
                          chartAt < 0
                            ? ""
                            : h.div
                                .key("cursor")
                                .attr("aria-hidden", "true")
                                .attr("class", "pointer-events-none absolute inset-y-0 w-px bg-foreground/30")
                                .style({ left: `${xOf(chartAt)}%` }),
                          chartAt < 0
                            ? ""
                            : h.span
                                .key("dot")
                                .attr("aria-hidden", "true")
                                .attr("class", "pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card")
                                .style({ left: `${xOf(chartAt)}%`, top: `${yOf(series[chartAt]!)}%`, background: BLUE }),
                          chartAt < 0
                            ? ""
                            : FloatingTip(h, { leftPct: xOf(chartAt), top: `${yOf(series[chartAt]!)}%`, place: "above", width: 144 })
                                .key("tip")
                                .children(
                                  h.div
                                    .attr("class", "px-3 py-2")
                                    .children(
                                      h.p.attr("class", "text-xs text-muted-foreground").children(pointTime(chartAt).long),
                                      h.p.attr("class", "text-sm font-medium tabular-nums text-popover-foreground").children(`${fmt(series[chartAt]!)} ms`)
                                    )
                                )
                        ),
                      h.div
                        .key("times")
                        .attr("aria-hidden", "true")
                        .attr("class", "relative mt-1.5 h-4 text-xs tabular-nums text-muted-foreground")
                        .children(
                          h.span.key("t0").attr("class", "absolute left-0").children(pointTime(0).long),
                          h.span.key("t1").attr("class", "absolute").style({ left: `${xOf(24)}%` }).children(pointTime(24).clock),
                          h.span.key("t2").attr("class", "absolute right-0").children(pointTime(POINTS - 1).clock)
                        )
                    )
                ),
              h.p.key("chart-status").attr("role", "status").attr("class", "sr-only").children(chartWord)
            ),
          h.div
            .key("incidents")
            .attr("class", "border-l border-border p-5")
            .children(
              opened === undefined
                ? h.div
                    .key("list")
                    .children(h.h3.attr("class", "text-sm font-medium text-foreground").children("Incidents"), h.div.attr("class", "mt-1 flex flex-col").children(...listed.map(listRow)))
                : detail(opened)
            )
        ),
      h.p
        .key("bar-status")
        .attr("role", "status")
        .attr("class", "sr-only")
        .children(
          barService >= 0 && barDay >= 0
            ? `${services[barService]!.name}, ${fmtWeekdayMonthDay(dayDate(barDay))}: ${statusLabel[statusOn(barService, barDay, sim)]}${incidentOn(barService, barDay, sim) ? `, ${incidentOn(barService, barDay, sim)!.title}, ${incidentOn(barService, barDay, sim)!.minutes} minutes` : ""}.`
            : ""
        )
    )
  }
})

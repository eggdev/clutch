// Team goals: step through quarters of goals and check in on a key result to
// move its bar. An objective's score is the mean of its key results.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { ToggleGroup } from "@/components/ui/toggle-group"
import { ChevronLeft, ChevronRight, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { Chip, Initials, hueClass, type Hue, type Tone } from "./_clinic-ui"
import { RollingNumber } from "./_roll"

type Status = "on-track" | "at-risk" | "off-track"
const STATUS: Record<Status, { readonly label: string; readonly tone: Tone }> = {
  "on-track": { label: "On track", tone: "green" },
  "at-risk": { label: "At risk", tone: "amber" },
  "off-track": { label: "Off track", tone: "orange" }
}
const STATUSES: ReadonlyArray<Status> = ["on-track", "at-risk", "off-track"]

interface KeyResult {
  readonly id: string
  readonly label: string
  readonly start: number
  readonly target: number
  readonly value: number
  /** Appended to a value: "%" or " clinics". */
  readonly unit: string
}
interface Objective {
  readonly id: string
  readonly title: string
  readonly owner: string
  readonly initials: string
  readonly hue: Hue
  readonly status: Status
  readonly krs: ReadonlyArray<KeyResult>
}
interface Quarter {
  readonly id: "q3" | "q4" | "q1"
  readonly label: string
  readonly sub: string
  readonly note: string | null
  readonly state: "closed" | "current" | "planning"
  readonly objectives: ReadonlyArray<Objective>
}

const QUARTERS: ReadonlyArray<Quarter> = [
  {
    id: "q3",
    label: "Q3 2026",
    sub: "Closed Sep 30",
    note: "Final scores. This quarter is closed.",
    state: "closed",
    objectives: [
      {
        id: "q3-booking", title: "Make online booking the default", owner: "Iris Vega", initials: "IV", hue: "blue", status: "at-risk",
        krs: [
          { id: "q3-k1", label: "Visits booked online", start: 0, target: 100, value: 90, unit: "%" },
          { id: "q3-k2", label: "Clinics with a live booking page", start: 0, target: 25, value: 21.5, unit: " clinics" }
        ]
      },
      {
        id: "q3-noshow", title: "Cut no-shows across the network", owner: "Noor Haddad", initials: "NH", hue: "orange", status: "at-risk",
        krs: [
          { id: "q3-k3", label: "Visits missed without notice", start: 9, target: 5, value: 6.6, unit: "%" },
          { id: "q3-k4", label: "Reminders confirmed by patients", start: 40, target: 70, value: 55, unit: "%" }
        ]
      }
    ]
  },
  {
    id: "q4",
    label: "Q4 2026",
    sub: "Week 7 of 13",
    note: null,
    state: "current",
    objectives: [
      {
        id: "afternoon", title: "Fill every room in the afternoon", owner: "Tomas Reyes", initials: "TR", hue: "green", status: "at-risk",
        krs: [
          { id: "k-rooms", label: "Afternoon room use", start: 54, target: 80, value: 66, unit: "%" },
          { id: "k-waitlist", label: "Clinics using the waitlist", start: 4, target: 25, value: 11, unit: " clinics" }
        ]
      },
      {
        id: "noshows", title: "Bring no-shows under five percent", owner: "Noor Haddad", initials: "NH", hue: "orange", status: "off-track",
        krs: [
          { id: "k-missed", label: "Visits missed without notice", start: 6.8, target: 4.9, value: 6.1, unit: "%" },
          { id: "k-confirmed", label: "Reminders confirmed by patients", start: 41, target: 70, value: 58, unit: "%" }
        ]
      },
      {
        id: "northgate", title: "Onboard the Northgate group", owner: "Kofi Mensah", initials: "KM", hue: "violet", status: "on-track",
        krs: [
          { id: "k-practitioners", label: "Practitioners onboarded", start: 0, target: 12, value: 9, unit: "" },
          { id: "k-desk", label: "Front desk staff trained", start: 0, target: 6, value: 4, unit: "" }
        ]
      }
    ]
  },
  {
    id: "q1",
    label: "Q1 2027",
    sub: "Planning, starts Jan 4",
    note: "Draft goals. Check-ins open on Jan 4.",
    state: "planning",
    objectives: [
      {
        id: "q1-evening", title: "Launch evening hours in ten clinics", owner: "Lena Brandt", initials: "LB", hue: "pink", status: "on-track",
        krs: [
          { id: "q1-k1", label: "Clinics open until 8pm", start: 0, target: 10, value: 0, unit: " clinics" },
          { id: "q1-k2", label: "Evening slots booked", start: 0, target: 60, value: 0, unit: "%" }
        ]
      },
      {
        id: "q1-phone", title: "Halve the time a patient waits on the phone", owner: "Ana Pires", initials: "AP", hue: "green", status: "on-track",
        krs: [
          { id: "q1-k3", label: "Average wait", start: 6, target: 3, value: 6, unit: " min" },
          { id: "q1-k4", label: "Calls answered in 30 seconds", start: 50, target: 90, value: 50, unit: "%" }
        ]
      }
    ]
  }
]

const allKrs = QUARTERS.flatMap((q) => q.objectives.flatMap((o) => o.krs))
const allObjectives = QUARTERS.flatMap((q) => q.objectives)

/** The showcase colors each bar by its own hue; keyed by objective and key result id. */
const BAR_HUE: Record<string, Hue> = {
  afternoon: "violet", "k-rooms": "violet", "k-waitlist": "violet",
  noshows: "pink", "k-missed": "pink", "k-confirmed": "green",
  northgate: "green", "k-practitioners": "green", "k-desk": "green"
}
const barHue = (id: string, fallback: Hue): Hue => BAR_HUE[id] ?? fallback

const krPct = (kr: KeyResult, value: number) => {
  const span = kr.target - kr.start
  if (span === 0) return 0
  return Math.max(0, Math.min(100, ((value - kr.start) / span) * 100))
}
const mean = (xs: ReadonlyArray<number>) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length)
const fmt = (n: number) => String(Math.round(n * 100) / 100)

const parseDraft = (draft: string): number | null => {
  const n = Number.parseFloat(draft.trim())
  return draft.trim() !== "" && Number.isFinite(n) ? n : null
}

const Draft = Schema.Struct({ id: Schema.String, value: Schema.String, status: Schema.String, note: Schema.String })

const Message = UiSchema.TaggedEnum({
  Stepped: { delta: Schema.Number },
  ToggledObjective: { id: Schema.String },
  OpenedCheckIn: { id: Schema.String },
  OpenedNextCheckIn: {},
  EditedValue: { value: Schema.String },
  PickedStatus: { status: Schema.String },
  EditedNote: { value: Schema.String },
  Cancelled: {},
  Saved: {}
})

export const GoalTracker = Html.component({
  name: "GoalTrackerBlock",
  model: Schema.Struct({
    quarter: Schema.Number,
    open: Schema.Array(Schema.String),
    values: Schema.Array(Schema.Struct({ id: Schema.String, value: Schema.Number })),
    statuses: Schema.Array(Schema.Struct({ id: Schema.String, status: Schema.String })),
    notes: Schema.Array(Schema.Struct({ id: Schema.String, note: Schema.String })),
    draft: Schema.NullOr(Draft)
  }),
  message: Message
}).make({
  init: () => ({
    quarter: 1,
    open: ["noshows"],
    values: allKrs.map((k) => ({ id: k.id, value: k.value })),
    statuses: allObjectives.map((o) => ({ id: o.id, status: o.status as string })),
    notes: [],
    draft: null
  }),
  update: {
    Stepped: ($, { delta }) => {
      const quarter = Math.max(0, Math.min(QUARTERS.length - 1, $.model.quarter + delta))
      return quarter === $.model.quarter
        ? $.model
        : $.evolve({ quarter, open: [QUARTERS[quarter]!.objectives[0]!.id], draft: null })
    },
    ToggledObjective: ($, { id }) =>
      $.evolve({ open: $.model.open.includes(id) ? $.model.open.filter((o) => o !== id) : [...$.model.open, id] }),
    OpenedCheckIn: ($, { id }) => {
      const obj = allObjectives.find((o) => o.krs.some((k) => k.id === id))!
      const kr = obj.krs.find((k) => k.id === id)!
      return $.evolve({
        open: $.model.open.includes(obj.id) ? $.model.open : [...$.model.open, obj.id],
        draft: {
          id,
          value: fmt($.model.values.find((v) => v.id === id)?.value ?? kr.value),
          status: $.model.statuses.find((s) => s.id === obj.id)?.status ?? obj.status,
          note: ""
        }
      })
    },
    OpenedNextCheckIn: ($) => {
      const q = QUARTERS[$.model.quarter]!
      if (q.state !== "current") return $.model
      const statusOf = (o: Objective) => $.model.statuses.find((s) => s.id === o.id)?.status
      const obj = q.objectives.find((o) => $.model.open.includes(o.id)) ?? q.objectives.find((o) => statusOf(o) !== "on-track") ?? q.objectives[0]!
      const kr = obj.krs[0]!
      return $.evolve({
        open: $.model.open.includes(obj.id) ? $.model.open : [...$.model.open, obj.id],
        draft: {
          id: kr.id,
          value: fmt($.model.values.find((v) => v.id === kr.id)?.value ?? kr.value),
          status: statusOf(obj) ?? obj.status,
          note: ""
        }
      })
    },
    EditedValue: ($, { value }) => ($.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, value } })),
    PickedStatus: ($, { status }) => ($.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, status } })),
    EditedNote: ($, { value }) => ($.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, note: value } })),
    Cancelled: ($) => $.evolve({ draft: null }),
    Saved: ($) => {
      const d = $.model.draft
      if (d === null) return $.model
      const value = parseDraft(d.value)
      if (value === null) return $.model
      const obj = allObjectives.find((o) => o.krs.some((k) => k.id === d.id))!
      return $.evolve({
        values: $.model.values.map((v) => (v.id === d.id ? { ...v, value } : v)),
        statuses: $.model.statuses.map((s) => (s.id === obj.id ? { ...s, status: d.status } : s)),
        notes: d.note.trim() === "" ? $.model.notes.filter((n) => n.id !== d.id) : [...$.model.notes.filter((n) => n.id !== d.id), { id: d.id, note: d.note.trim() }],
        draft: null
      })
    }
  },
  view: (h, model) => {
    const quarter = QUARTERS[model.quarter]!
    const current = quarter.state === "current"
    const valueOf = (kr: KeyResult) => model.values.find((v) => v.id === kr.id)?.value ?? kr.value
    const objPct = (o: Objective) => mean(o.krs.map((k) => krPct(k, valueOf(k))))
    const statusOf = (o: Objective): Status => (model.statuses.find((s) => s.id === o.id)?.status as Status | undefined) ?? o.status
    const overall = Math.round(mean(quarter.objectives.map(objPct)))

    const bar = (pct: number, label: string, hue: Hue) =>
      Progress(h, { value: pct, className: cn("h-1.5 bg-muted-foreground/20", hueClass[hue].bar) }).attr("aria-label", label)

    const checkInForm = (kr: KeyResult, obj: Objective) => {
      const d = model.draft!
      const parsed = parseDraft(d.value)
      const now = krPct(kr, valueOf(kr))
      const next = parsed === null ? now : krPct(kr, parsed)
      return h.form
        .key(`form-${kr.id}`)
        .attr("aria-label", `Check in on ${kr.label}`)
        .attr("class", "flex flex-col gap-3 rounded-lg border border-border p-3")
        .on("submit", Message.Saved(), { preventDefault: true })
        .children(
          h.div.attr("class", "flex flex-wrap items-end gap-4").children(
            h.div.attr("class", "flex flex-col gap-1").children(
              h.label.attr("for", `ci-value-${kr.id}`).attr("class", "text-xs text-muted-foreground").children(`New value, target ${fmt(kr.target)}${kr.unit}`),
              Input(h, { className: "h-9 w-28 bg-background" })
                .attr("id", `ci-value-${kr.id}`)
                .attr("inputmode", "decimal")
                .attr("autocomplete", "off")
                .attr("aria-invalid", parsed === null ? "true" : undefined)
                .value(d.value)
                .on("input", ({ value }: { readonly value: string }) => Message.EditedValue({ value }))
            ),
            ToggleGroup(h, {
              key: `ci-status-${kr.id}`,
              type: "single",
              value: d.status,
              onValueChange: (v) => (v === "" || Array.isArray(v) ? undefined : Message.PickedStatus({ status: v })),
              className: "rounded-full border-0 bg-transparent [&_button>div]:rounded-full",
              attrs: { "aria-label": "Status" },
              view: (g) =>
                g.root().children(
                  STATUSES.map((s) => g.item(s, { className: "rounded-full px-4 py-2 text-sm" }).children(STATUS[s].label))
                )
            })
          ),
          h.div.attr("class", "flex flex-col gap-1").children(
            h.label.attr("for", `ci-note-${kr.id}`).attr("class", "text-xs text-muted-foreground").children("Note for the team"),
            Textarea(h, { className: "min-h-16 bg-background text-sm" })
              .attr("id", `ci-note-${kr.id}`)
              .attr("placeholder", "What moved this week, and what is in the way")
              .value(d.note)
              .on("input", ({ value }: { readonly value: string }) => Message.EditedNote({ value }))
          ),
          h.div.attr("class", "flex items-center justify-between gap-3").children(
            h.span.attr("class", "text-sm tabular-nums text-muted-foreground").attr("aria-live", "polite").children(
              `${Math.round(now)}% to `,
              h.span.attr("class", "font-semibold text-foreground").children(`${Math.round(next)}%`)
            ),
            h.div.attr("class", "flex items-center gap-2").children(
              Button(h, { variant: "ghost" }).on("click", Message.Cancelled()).children("Cancel"),
              Button(h, { disabled: parsed === null }).attr("type", "submit").children("Save check-in")
            )
          )
        )
    }

    const krRow = (kr: KeyResult, obj: Objective) => {
      const value = valueOf(kr)
      const editing = model.draft?.id === kr.id
      const note = model.notes.find((n) => n.id === kr.id)?.note
      return h.li.key(kr.id).attr("class", "flex flex-col gap-2").children(
        h.div.attr("class", "flex flex-wrap items-center gap-x-3 gap-y-1").children(
          h.span.attr("class", "min-w-0 flex-1 text-sm").children(kr.label),
          h.span.attr("class", "text-xs tabular-nums text-muted-foreground").children(`${fmt(value)}${kr.unit} of ${fmt(kr.target)}${kr.unit}`),
          current && !editing
            ? Button(h, { variant: "outline", size: "sm", className: "h-8 px-3 text-sm font-semibold text-foreground" })
              .on("click", Message.OpenedCheckIn({ id: kr.id }))
              .children("Check in", h.span.attr("class", "sr-only").children(` on ${kr.label}`))
            : ""
        ),
        editing ? checkInForm(kr, obj) : bar(krPct(kr, value), `${kr.label} progress`, barHue(kr.id, obj.hue)),
        note !== undefined && !editing ? h.p.attr("class", "text-xs text-muted-foreground").children(`Last check-in: ${note}`) : ""
      )
    }

    const objective = (o: Objective) => {
      const open = model.open.includes(o.id)
      const status = statusOf(o)
      return h.li.key(o.id).attr("class", "border-b border-border last:border-b-0").children(
        h.h3.children(
          h.button
            .attr("type", "button")
            .attr("aria-expanded", open ? "true" : "false")
            .attr("aria-controls", `goal-${o.id}`)
            .attr("class", "group relative isolate flex w-full cursor-pointer flex-col gap-2 px-5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")
            .on("click", Message.ToggledObjective({ id: o.id }))
            .children(
              h.span.attr("aria-hidden", "true").attr("class", "absolute inset-0 -z-10 group-hover:bg-muted/40"),
              h.span.attr("class", "flex items-center gap-3").children(
                Icon(h, ChevronRight, { size: 16, className: cn("shrink-0 text-muted-foreground transition-transform", open && "rotate-90") }),
                h.span.attr("class", "min-w-0 flex-1 text-sm font-medium").children(o.title),
                Initials(h, { initials: o.initials, hue: o.hue, title: o.owner }),
                Chip(h, STATUS[status].tone, "hidden @sm:inline-flex").children(STATUS[status].label),
                h.span.attr("class", "sr-only @sm:hidden").children(STATUS[status].label)
              ),
              h.span.attr("class", "flex items-center gap-3 pl-7").children(
                h.span.attr("class", "flex-1").children(bar(objPct(o), `${o.title} progress`, barHue(o.id, o.hue))),
                h.span.attr("class", "w-10 text-right text-sm font-medium tabular-nums").children(RollingNumber(h, { key: `pct-${o.id}`, text: `${Math.round(objPct(o))}%` }))
              )
            )
        ),
        open
          ? h.div.key(`panel-${o.id}`).attr("id", `goal-${o.id}`).children(
            h.ul.attr("aria-label", `Key results for ${o.title}`).attr("class", "flex flex-col gap-3 pb-4 pl-12 pr-5").children(o.krs.map((k) => krRow(k, o)))
          )
          : ""
      )
    }

    return Card(h, { className: "w-full max-w-2xl overflow-hidden rounded-2xl @container" }).attr("aria-label", "Team goals").children(
      h.div.attr("class", "flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4").children(
        h.div.attr("class", "min-w-0").children(
          h.h2.attr("class", "flex items-baseline gap-2 text-base font-semibold").children(
            "Clinic growth goals",
            h.span.attr("class", "text-sm font-medium tabular-nums text-muted-foreground").children(RollingNumber(h, { key: "overall-pct", text: `${overall}%` }))
          ),
          h.p.attr("class", "text-sm text-muted-foreground").children(quarter.sub)
        ),
        h.div.attr("role", "group").attr("aria-label", "Quarter").attr("class", "flex items-center gap-1").children(
          Button(h, { variant: "ghost", size: "icon-sm", disabled: model.quarter === 0 })
            .attr("aria-label", "Previous quarter")
            .on("click", Message.Stepped({ delta: -1 }))
            .children(Icon(h, ChevronLeft, { size: 16 })),
          h.span.attr("class", "min-w-20 text-center text-sm font-medium tabular-nums").attr("aria-live", "polite").children(quarter.label),
          Button(h, { variant: "ghost", size: "icon-sm", disabled: model.quarter === QUARTERS.length - 1 })
            .attr("aria-label", "Next quarter")
            .on("click", Message.Stepped({ delta: 1 }))
            .children(Icon(h, ChevronRight, { size: 16 }))
        )
      ),
      quarter.note === null ? "" : h.p.attr("class", "border-b border-border px-5 py-2 text-xs text-muted-foreground").children(quarter.note),
      h.ul.key(`objectives-${quarter.id}`).attr("aria-label", `Objectives for ${quarter.label}`).children(quarter.objectives.map(objective)),
      h.div.attr("class", "flex items-center justify-between gap-3 border-t border-border px-5 py-3").children(
        current
          ? h.span.attr("class", "text-xs text-muted-foreground").children("Next check-in Monday, Nov 16")
          : h.span.attr("class", "text-xs text-muted-foreground").children(`${quarter.objectives.length} objectives`),
        current ? Button(h, { className: "font-semibold" }).on("click", Message.OpenedNextCheckIn()).children("Check in") : ""
      )
    )
  }
})

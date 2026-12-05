// Meeting finder: describe a meeting in one sentence, compare three ranked
// times against everyone's calendar, and send the invite. The sentence is read
// by a small local parser (no network); the calendars are fixed sample data.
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
  CopyIcon,
  FocusMover,
  Icon,
  makeTicker,
  PEOPLE,
  SparklesIcon,
  TriangleAlertIcon,
  VideoIcon
} from "./_planner"

// ----- Calendars -------------------------------------------------------------

/** Day 0 is Monday, November 9, 2026. The sample "now" is Wednesday 9:00. */
const DAY0 = Date.UTC(2026, 10, 9)
const NOW_DAY = 2
const NOW_MIN = 9 * 60
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const
const WEEKDAY_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday"] as const
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DAY_START = 8 * 60
const DAY_END = 18 * 60

type Busy = readonly [from: number, to: number, title: string]

/** Busy blocks per person for Monday to Friday, in hours. The pattern repeats every week. */
const CALENDARS: Record<string, ReadonlyArray<ReadonlyArray<Busy>>> = {
  ines: [[[14, 15, "Clinic rounds"]], [[12, 13, "Team lunch"]], [[8, 10, "Clinic rounds"]], [[13, 15, "Home visits"]], [[15, 16, "Clinic rounds"]]],
  noor: [[[8, 11, "Patient visits"]], [[9.5, 12, "Patient visits"]], [[12, 14, "Patient visits"]], [[9, 11, "Patient visits"]], [[8, 12, "Patient visits"]]],
  kofi: [[[10.5, 12, "Release prep"]], [[8, 10, "Visit"]], [[10, 12, "Visit"]], [[8, 10, "Visit"]], [[13, 15, "Visit"]]],
  lena: [[[9, 12, "Release prep"]], [[14, 16, "Planning"]], [[9, 11, "Release prep"]], [[12, 13, "Team lunch"]], [[10, 12, "Planning"]]],
  tomas: [[[13, 15, "Clinic rounds"]], [[9, 11, "Staffing review"]], [[11, 13, "Clinic rounds"]], [[14, 16, "Staffing review"]], [[9, 10, "Clinic rounds"]]],
  arjun: [[[9, 10, "Pilot sync"]], [[10, 12, "Pilot sync"]], [[14, 16, "Pilot sync"]], [[9, 11, "Pilot sync"]], [[13, 14, "Pilot sync"]]]
}

const busyOn = (personId: string, day: number): ReadonlyArray<{ readonly from: number; readonly to: number; readonly title: string }> =>
  (CALENDARS[personId]?.[((day % 7) + 7) % 7] ?? []).map(([from, to, title]) => ({ from: from * 60, to: to * 60, title }))

// ----- Reading the sentence --------------------------------------------------

const Guest = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  initials: Schema.String,
  color: Schema.Number,
  /** Whether the guest's calendar is linked. A guest who is not is assumed free. */
  linked: Schema.Boolean
})
type Guest = typeof Guest.Type

const Parsed = Schema.Struct({
  minutes: Schema.Number,
  guests: Schema.Array(Guest),
  days: Schema.Array(Schema.Number),
  rangeLabel: Schema.String,
  from: Schema.Number,
  to: Schema.Number,
  windowLabel: Schema.String,
  noun: Schema.String
})
type Parsed = typeof Parsed.Type

const STOP = new Set([
  "next", "this", "today", "tomorrow", "on", "in", "at", "before", "after", "around", "for", "any", "anytime", "sometime",
  "morning", "mornings", "afternoon", "afternoons", "evening", "evenings", "monday", "tuesday", "wednesday", "thursday", "friday",
  "week", "weekly", "about", "by", "during", "early", "late", "the", "a", "an", "to", "of", "and"
])

const dayLabel = (day: number) => {
  const d = new Date(DAY0 + day * 86_400_000)
  return `${WEEKDAYS[((day % 7) + 7) % 7] ?? ""}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`
}

const parse = (raw: string): Parsed => {
  const text = raw.toLowerCase()

  // How long.
  let minutes = 30
  const num = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/.exec(text)
  if (num !== null) minutes = Math.round(Number(num[1]) * (num[2]?.startsWith("h") ? 60 : 1))
  else if (/half an hour|half hour/.test(text)) minutes = 30
  else if (/\b(an|one) hour\b/.test(text)) minutes = 60
  minutes = Math.min(180, Math.max(15, minutes))

  // Who. Names follow "with" and run until a word about time.
  const guests: Array<Guest> = [{ ...PEOPLE.ines!, linked: true, name: "You" }]
  const withAt = /\bwith\b(.*)/.exec(raw)
  if (withAt !== null) {
    const words = (withAt[1] ?? "").replace(/[,.;]/g, " , ").split(/\s+/).filter(Boolean)
    for (const word of words) {
      const lower = word.toLowerCase()
      if (word === ",") continue
      if (STOP.has(lower)) {
        if (lower === "and") continue
        break
      }
      if (/^\d/.test(word)) break
      const known = Object.values(PEOPLE).find((p) => p.first.toLowerCase() === lower && p.id !== "ines")
      if (known !== undefined) {
        if (!guests.some((g) => g.id === known.id)) guests.push({ ...known, name: known.first, linked: true })
      } else if (/^[A-Za-z][\w'-]*$/.test(word)) {
        const name = word.charAt(0).toUpperCase() + word.slice(1)
        if (!guests.some((g) => g.name === name)) guests.push({ id: `guest-${lower}`, name, initials: name.slice(0, 2).toUpperCase(), color: 1, linked: false })
      }
    }
  }
  if (guests.length === 1) guests.push({ ...PEOPLE.noor!, name: PEOPLE.noor!.first, linked: true })

  // When.
  let days: Array<number> = [7, 8, 9, 10, 11]
  let rangeLabel = "Next week"
  const named = WEEKDAY_NAMES.findIndex((n) => text.includes(n))
  if (/\btoday\b/.test(text)) { days = [NOW_DAY]; rangeLabel = "Today" }
  else if (/\btomorrow\b/.test(text)) { days = [NOW_DAY + 1]; rangeLabel = "Tomorrow" }
  else if (named >= 0) {
    const day = /next\s+\w*/.test(text) && /next\s+(mon|tues|wednes|thurs|fri)day/.test(text) ? named + 7 : named >= NOW_DAY ? named : named + 7
    days = [day]
    rangeLabel = dayLabel(day)
  } else if (/\bthis week\b/.test(text)) { days = [2, 3, 4]; rangeLabel = "This week" }

  // What part of the day.
  let from = DAY_START
  let to = DAY_END
  let windowLabel = "Any time of day"
  let noun = "day"
  if (/morning/.test(text)) { to = 12 * 60; windowLabel = "Mornings"; noun = "morning" }
  else if (/afternoon/.test(text)) { from = 12 * 60; windowLabel = "Afternoons"; noun = "afternoon" }
  else if (/evening/.test(text)) { from = 16 * 60; windowLabel = "Evenings"; noun = "evening" }

  return { minutes, guests, days, rangeLabel, from, to, windowLabel, noun }
}

const peopleLabel = (guests: ReadonlyArray<Guest>) => {
  const names = guests.map((g) => g.name)
  return names.length === 1 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}

// ----- Ranking the times -----------------------------------------------------

const Suggestion = Schema.Struct({
  day: Schema.Number,
  start: Schema.Number,
  kind: Schema.Literals(["best", "buffered", "free", "conflict"]),
  conflicts: Schema.Array(Schema.String)
})
type Suggestion = typeof Suggestion.Type

const suggest = (p: Parsed): ReadonlyArray<Suggestion> => {
  interface Slot { readonly day: number; readonly start: number; readonly hits: ReadonlyArray<string>; readonly buffered: boolean }
  const slots: Array<Slot> = []
  for (const day of p.days) {
    for (let start = p.from; start + p.minutes <= p.to; start += 15) {
      if (day === NOW_DAY && start < NOW_MIN) continue
      const end = start + p.minutes
      const hits: Array<string> = []
      let buffered = true
      for (const g of p.guests) {
        if (!g.linked) continue
        for (const b of busyOn(g.id, day)) {
          if (b.from < end && b.to > start) hits.push(`${g.name === "You" ? "You have" : `${g.name} has`} ${b.title.toLowerCase()}`)
          else if (b.from < end + 15 && b.to > start - 15) buffered = false
        }
      }
      slots.push({ day, start, hits: [...new Set(hits)], buffered })
    }
  }
  const free = slots.filter((s) => s.hits.length === 0)
  const out: Array<Suggestion> = []
  const first = free[0]
  if (first !== undefined) out.push({ day: first.day, start: first.start, kind: "best", conflicts: [] })
  for (const day of p.days) {
    if (out.length >= 3) break
    if (out.some((s) => s.day === day)) continue
    const here = free.filter((s) => s.day === day)
    const pick = here.find((s) => s.buffered) ?? here[0]
    if (pick !== undefined) out.push({ day, start: pick.start, kind: pick.buffered ? "buffered" : "free", conflicts: [] })
  }
  const rest = slots.filter((s) => s.hits.length > 0)
  for (const day of p.days) {
    if (out.length >= 3) break
    if (out.some((s) => s.day === day)) continue
    const here = rest.filter((s) => s.day === day).sort((a, b) => a.hits.length - b.hits.length || a.start - b.start)
    const pick = here[0]
    if (pick !== undefined) out.push({ day, start: pick.start, kind: "conflict", conflicts: pick.hits })
  }
  return out.sort((a, b) => rank(a) - rank(b) || a.day - b.day)
}
const rank = (s: Suggestion) => (s.kind === "best" ? 0 : s.kind === "conflict" ? 2 : 1)

const clock = (min: number) => {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`
}
const slotLabel = (s: Suggestion, minutes: number) => `${dayLabel(s.day)}, ${clock(s.start)} to ${clock(s.start + minutes)}`

const reasonOf = (s: Suggestion, noun: string) =>
  s.kind === "best"
    ? "Everyone is free and it is the earliest clear slot"
    : s.kind === "buffered"
    ? "Everyone is free, with a gap before and after"
    : s.kind === "free"
    ? "Everyone is free, but it sits right next to another meeting"
    : `No clear ${noun} is left, so someone would need to move`

// ----- Component -------------------------------------------------------------

const DEFAULT_TEXT = "45 minutes with Noor and Kofi next week, in the morning"
const PLACEHOLDER = "30 minutes with Lena this week, afternoons"
const WORK_TICKS = 6

const Message = UiSchema.TaggedEnum({
  Edited: { value: Schema.String },
  Submitted: {},
  Tick: {},
  Picked: { index: Schema.Number },
  Stepped: { delta: Schema.Number },
  Drafted: {},
  Edited2: { value: Schema.String },
  Copied: {},
  WentBack: {},
  Sent: {},
  Restarted: {}
})

const Ticker = makeTicker("SmartSchedulerTicker", Message.Tick())

/** Writes `text` to the clipboard each time `seq` changes. */
const CopyText = behavior("SmartSchedulerCopy", { seq: Schema.Number, text: Schema.String }, ({ node, args }) => {
  if (args.seq === Number(node.dataset.copySeq ?? "0")) return undefined
  node.dataset.copySeq = String(args.seq)
  void navigator.clipboard?.writeText(args.text).catch(() => undefined)
  return undefined
})

export const SmartScheduler = Html.component({
  name: "SmartSchedulerBlock",
  model: Schema.Struct({
    text: Schema.String,
    phase: Schema.Literals(["idle", "working", "done"]),
    tick: Schema.Number,
    parsed: Schema.NullOr(Parsed),
    suggestions: Schema.Array(Suggestion),
    chosen: Schema.Number,
    invite: Schema.Literals(["none", "draft", "sent"]),
    title: Schema.String,
    copied: Schema.Boolean,
    copySeq: Schema.Number,
    focusSeq: Schema.Number,
    focusTarget: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    text: DEFAULT_TEXT,
    phase: "idle" as const,
    tick: 0,
    parsed: null,
    suggestions: [],
    chosen: 0,
    invite: "none" as const,
    title: "Evening rota check-in",
    copied: false,
    copySeq: 0,
    focusSeq: 0,
    focusTarget: ""
  }),
  update: {
    Edited: ($, { value }) => $.evolve({ text: value }),
    Edited2: ($, { value }) => $.evolve({ title: value }),
    Submitted: ($) => {
      if ($.model.phase === "working") return $.model
      const parsed = parse($.model.text.trim() === "" ? PLACEHOLDER : $.model.text)
      return $.evolve({
        phase: "working",
        tick: 0,
        parsed,
        suggestions: suggest(parsed),
        chosen: 0,
        invite: "none",
        copied: false
      })
    },
    Tick: ($) => {
      if ($.model.phase === "working") {
        const tick = $.model.tick + 1
        return $.evolve(tick >= WORK_TICKS ? { tick, phase: "done" } : { tick })
      }
      return $.model.copied ? $.evolve({ copied: false }) : $.model
    },
    Picked: ($, { index }) => $.evolve({ chosen: index }),
    Stepped: ($, { delta }) => {
      const n = $.model.suggestions.length
      if (n === 0) return $.model
      const chosen = (($.model.chosen + delta) % n + n) % n
      return $.evolve({ chosen, focusSeq: $.model.focusSeq + 1, focusTarget: `slot-${chosen}` })
    },
    Drafted: ($) => $.evolve({ invite: "draft", focusSeq: $.model.focusSeq + 1, focusTarget: "title" }),
    Copied: ($) => $.evolve({ copied: true, copySeq: $.model.copySeq + 1 }),
    WentBack: ($) => $.evolve({ invite: "none", focusSeq: $.model.focusSeq + 1, focusTarget: `slot-${$.model.chosen}` }),
    Sent: ($) => $.evolve({ invite: "sent" }),
    Restarted: ($) => $.evolve({ invite: "none", focusSeq: $.model.focusSeq + 1, focusTarget: `slot-${$.model.chosen}` })
  },
  view: (h, model) => {
    const parsed = model.parsed
    const working = model.phase === "working"
    const picked = model.suggestions[model.chosen]

    // ----- Chips: what the sentence was read as ------------------------------
    const chips = parsed === null
      ? []
      : [
        { text: `${parsed.minutes} minutes`, icon: true },
        { text: peopleLabel(parsed.guests), icon: false },
        { text: parsed.rangeLabel, icon: false },
        { text: parsed.windowLabel, icon: false }
      ]
    const shown = working ? Math.min(chips.length, model.tick) : chips.length

    const chipRow = h.div
      .attr("class", "flex min-h-7 flex-wrap items-center gap-1.5")
      .attr("aria-live", "polite")
      .children(
        working && parsed !== null
          ? h.span
              .key("checking")
              .attr("class", "mr-1 text-xs text-muted-foreground")
              .children(`Checking ${parsed.guests.length} calendars`)
          : "",
        chips.slice(0, shown).map((c, i) =>
          h.span
            .key(`chip-${i}`)
            .attr(
              "class",
              cn(
                "inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs transition-opacity",
                working && i === chips.length - 1 && model.tick < WORK_TICKS - 1 ? "text-muted-foreground opacity-60" : ""
              )
            )
            .children(c.icon ? Icon(h, SparklesIcon, { size: 12, className: "text-chart-1" }) : "", c.text)
        )
      )

    // ----- Results -----------------------------------------------------------
    const results = () => {
      if (parsed === null || picked === undefined) {
        return h.p
          .attr("class", "py-6 text-center text-sm text-muted-foreground")
          .children(parsed === null ? "Say who, how long and roughly when. Press Enter to find times." : "No times fit. Try a longer window.")
      }
      const pct = (min: number) => `${((min - DAY_START) / (DAY_END - DAY_START)) * 100}%`
      const figure = h.figure
        .attr("class", "flex flex-col gap-2")
        .attr("aria-label", `Who is busy on ${dayLabel(picked.day)}`)
        .children(
          h.figcaption.attr("class", "text-xs text-muted-foreground").children(dayLabel(picked.day)),
          h.div.attr("class", "relative flex flex-col gap-1.5").children(
            parsed.guests.map((g) =>
              h.div.key(`row-${g.id}`).attr("class", "flex items-center gap-2").children(
                h.span.attr("class", "flex w-20 shrink-0 items-center gap-1.5 text-xs").children(
                  Chip(h, g),
                  h.span.attr("class", "truncate").children(g.name === "You" ? PEOPLE.ines!.first : g.name)
                ),
                h.div.attr("class", "relative h-5 flex-1 overflow-hidden rounded-md").children(
                  h.span.attr("aria-hidden", "true").attr("class", "absolute inset-0 bg-muted-foreground/15"),
                  g.linked
                    ? busyOn(g.id, picked.day).map((b, i) =>
                      h.span
                        .key(`busy-${g.id}-${i}`)
                        .attr("title", b.title)
                        .attr("class", cn("absolute inset-y-0.5 rounded-sm opacity-85", ["bg-chart-1", "bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"][g.color]))
                        .style({ left: pct(b.from), width: `${((b.to - b.from) / (DAY_END - DAY_START)) * 100}%` })
                        .children(h.span.attr("class", "sr-only").children(`Busy: ${b.title}`))
                    )
                    : h.span.attr("class", "sr-only").children("Calendar not linked, assumed free")
                )
              )
            ),
            h.div
              .attr("aria-hidden", "true")
              .attr("class", "pointer-events-none absolute inset-y-0 left-22 right-0")
              .children(
                h.span
                  .attr("class", "absolute -inset-y-1 rounded-md border-2 border-foreground/70 transition-[left,width] duration-200")
                  .style({ left: pct(picked.start), width: `${(parsed.minutes / (DAY_END - DAY_START)) * 100}%` })
              )
          ),
          h.div.attr("aria-hidden", "true").attr("class", "relative ml-22 h-4 text-xs text-muted-foreground").children(
            [8, 10, 12, 14, 16, 18].map((hr) =>
              h.span
                .key(`axis-${hr}`)
                .attr("class", "absolute -translate-x-1/2 whitespace-nowrap tabular-nums")
                .style({ left: pct(hr * 60) })
                .children(`${hr % 12 === 0 ? 12 : hr % 12} ${hr < 12 ? "am" : "pm"}`)
            )
          )
        )

      const list = h.div
        .attr("role", "radiogroup")
        .attr("aria-label", "Suggested times")
        .attr("class", "flex flex-col gap-1")
        .children(
          model.suggestions.map((s, i) => {
            const on = i === model.chosen
            return h.div
              .key(`slot-${i}`)
              .attr("role", "radio")
              .attr("data-focus", `slot-${i}`)
              .attr("aria-checked", on ? "true" : "false")
              .attr("tabindex", on ? "0" : "-1")
              .attr(
                "class",
                cn(
                  "relative flex cursor-pointer flex-col gap-1 rounded-xl border px-3 py-2.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-chart-1 bg-muted/50" : "border-transparent hover:bg-muted/30"
                )
              )
              .on("click", Message.Picked({ index: i }))
              .on(
                "keydown",
                ({ key }: { readonly key: string }) =>
                  key === "ArrowDown" || key === "ArrowRight"
                    ? Message.Stepped({ delta: 1 })
                    : key === "ArrowUp" || key === "ArrowLeft"
                    ? Message.Stepped({ delta: -1 })
                    : key === " " || key === "Enter"
                    ? Message.Picked({ index: i })
                    : undefined,
                { preventDefault: true }
              )
              .children(
                h.span.attr("class", "flex flex-wrap items-center gap-2 text-sm font-medium").children(
                  slotLabel(s, parsed.minutes),
                  s.kind === "best"
                    ? h.span.attr("class", "rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300").children("Best")
                    : ""
                ),
                h.span.attr("class", "text-xs text-muted-foreground").children(reasonOf(s, parsed.noun)),
                s.conflicts.map((c) =>
                  h.span
                    .key(`hit-${c}`)
                    .attr("class", "flex items-center gap-1.5 text-xs text-amber-300")
                    .children(Icon(h, TriangleAlertIcon, { size: 14 }), c)
                )
              )
          })
        )

      return h.div.attr("class", "flex flex-col gap-4").children(
        figure,
        list,
        h.div.attr("class", "flex justify-end").children(
          Button(h).on("click", Message.Drafted()).children("Draft invite")
        )
      )
    }

    // ----- The invite --------------------------------------------------------
    const invite = (s: Suggestion, p: Parsed) => {
      const sent = model.invite === "sent"
      const link = `meet.fernhill.example/rota-${s.day}${Math.round(s.start / 15)}`
      return h.div
        .attr("class", "flex flex-col gap-3 rounded-xl border border-border p-4")
        .attr("role", "group")
        .attr("aria-label", "Draft invite")
        .children(
          h.label.attr("class", "flex flex-col gap-1 text-xs text-muted-foreground").children(
            "Title",
            Input(h, { className: "bg-background text-base text-foreground" })
              .attr("data-focus", "title")
              .attr("autocomplete", "off")
              .attr("disabled", sent ? "" : undefined)
              .value(model.title)
              .on("input", ({ value }: { readonly value: string }) => Message.Edited2({ value }))
          ),
          h.p.attr("class", "text-sm").children(slotLabel(s, p.minutes)),
          h.div.attr("class", "flex items-center gap-2 text-sm text-muted-foreground").children(
            h.span
              .attr("role", "img")
              .attr("aria-label", p.guests.map((g) => (g.name === "You" ? PEOPLE.ines!.name : g.name)).join(", "))
              .attr("class", "flex items-center -space-x-1.5")
              .children(p.guests.map((g) => Chip(h, g, "ring-2 ring-card").key(`guest-${g.id}`))),
            `${p.guests.length} guests`
          ),
          h.div.attr("class", "flex items-center gap-2 text-sm").children(
            Icon(h, VideoIcon, { size: 16, className: "shrink-0 text-muted-foreground" }),
            h.span.attr("class", "min-w-0 truncate").children(link),
            Button(h, { variant: "ghost", size: "sm", className: "text-foreground" })
              .onMount(CopyText({ seq: model.copySeq, text: link }))
              .on("click", Message.Copied())
              .children(Icon(h, model.copied ? CircleCheckIcon : CopyIcon, { size: 16 }), model.copied ? "Copied" : "Copy link")
          ),
          h.div.attr("class", "flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3").children(
            h.p.attr("role", "status").attr("class", "flex items-center gap-1.5 text-sm").children(
              sent ? Icon(h, CircleCheckIcon, { size: 16, className: "text-emerald-400" }) : "",
              sent ? `Invite sent to ${p.guests.length} people` : ""
            ),
            sent
              ? Button(h, { variant: "secondary" }).on("click", Message.Restarted()).children("Find another time")
              : h.div.attr("class", "flex gap-2").children(
                Button(h, { variant: "ghost", className: "text-foreground" }).on("click", Message.WentBack()).children("Back"),
                Button(h).on("click", Message.Sent()).children("Send invite")
              )
          )
        )
    }

    const body = working
      ? h.p
          .attr("class", "py-6 text-center text-sm text-muted-foreground")
          .children(parsed !== null && parsed.days.length === 1 ? "Looking across the day..." : "Looking across the week...")
      : model.invite !== "none" && picked !== undefined && parsed !== null
      ? invite(picked, parsed)
      : results()

    return h.section
      .attr("aria-labelledby", "smart-scheduler-title")
      .attr("class", "w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        h.form
          .attr("class", "flex flex-col gap-3 border-b border-border px-5 py-4")
          .on("submit", Message.Submitted(), { preventDefault: true })
          .children(
            h.h2.attr("id", "smart-scheduler-title").attr("class", "text-base font-semibold").children("Find a time"),
            h.div.attr("class", "flex flex-wrap gap-2").children(
              h.label.attr("for", "smart-scheduler-input").attr("class", "sr-only").children("Describe the meeting"),
              Input(h, { className: "min-w-0 flex-1 basis-60 bg-background text-base" })
                .attr("id", "smart-scheduler-input")
                .attr("placeholder", PLACEHOLDER)
                .attr("autocomplete", "off")
                .value(model.text)
                .on("input", ({ value }: { readonly value: string }) => Message.Edited({ value })),
              Button(h, { disabled: working })
                .attr("type", "submit")
                .onMount(Ticker({ on: working || model.copied, ms: working ? 300 : 1600 }))
                .children(Icon(h, SparklesIcon, { size: 16 }), "Find times")
            ),
            chipRow
          ),
        h.div.attr("class", "flex flex-col gap-4 px-5 py-4").children(body)
      )
  }
})

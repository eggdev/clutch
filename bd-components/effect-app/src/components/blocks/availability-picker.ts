// Meeting time picker: pick a day and a time slot that suits everyone invited,
// then confirm it. Each slot shows who is free as one bar per invitee.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { RovingFocus } from "@/components/ui/_roving"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { AvatarRow, CircleCheckIcon, ClockIcon, GlobeIcon, type Person, TONE } from "./_board-kit"

const INVITEES: ReadonlyArray<Person> = [
  { id: "iv", name: "Ines Varga", initials: "IV", tone: "blue" },
  { id: "nh", name: "Noor Haddad", initials: "NH", tone: "orange" },
  { id: "km", name: "Kofi Mensah", initials: "KM", tone: "violet" },
  { id: "lb", name: "Lena Brandt", initials: "LB", tone: "pink" }
]

const MINUTES = 45

/** Slot starts, in minutes after midnight: 9:00, 10:00, 11:00, 12:00, 1:30, 2:30, 3:30 and 4:30. */
const STARTS = [540, 600, 660, 720, 810, 870, 930, 990] as const

interface Day {
  readonly short: string
  readonly long: string
  readonly num: number
  readonly date: string
  /** One string per slot, one letter per invitee: `f` free, `b` busy. */
  readonly slots: ReadonlyArray<string>
}

const DAYS: ReadonlyArray<Day> = [
  { short: "Mon", long: "Monday", num: 16, date: "Nov 16", slots: ["bbff", "ffff", "ffbf", "ffbb", "ffff", "fbff", "ffff", "bffb"] },
  { short: "Tue", long: "Tuesday", num: 17, date: "Nov 17", slots: ["fbbb", "bfbf", "bfbb", "fbff", "bbbf", "fffb", "bbff", "ffbf"] },
  { short: "Wed", long: "Wednesday", num: 18, date: "Nov 18", slots: ["ffff", "fffb", "ffff", "bbff", "ffbf", "ffff", "fffb", "ffff"] },
  { short: "Thu", long: "Thursday", num: 19, date: "Nov 19", slots: ["ffbf", "bbfb", "bfff", "ffff", "fbfb", "ffbb", "bbbf", "fffb"] },
  { short: "Fri", long: "Friday", num: 20, date: "Nov 20", slots: ["fffb", "ffff", "fbbf", "bbbb", "bfff", "ffff", "ffbf", "fbff"] }
]

const clock = (minutes: number): string => {
  const h24 = Math.floor(minutes / 60)
  const m = minutes % 60
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${String(m).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`
}

const range = (slot: number): string => `${clock(STARTS[slot]!)} to ${clock(STARTS[slot]! + MINUTES)}`

const busyCount = (bits: string): number => [...bits].filter((c) => c === "b").length
const isEveryoneFree = (bits: string): boolean => busyCount(bits) === 0
const openSlots = (day: Day): number => day.slots.filter(isEveryoneFree).length

/** The slot a day opens on: the first one everyone can make, or the first slot. */
const defaultSlot = (day: Day): number => {
  const free = day.slots.findIndex(isEveryoneFree)
  return free < 0 ? 0 : free
}

const joinNames = (names: ReadonlyArray<string>): string => names.join(" and ")

const slotLabel = (bits: string, slot: number): string => {
  const busy = INVITEES.filter((_, i) => bits[i] === "b").map((p) => p.name.split(" ")[0]!)
  const who = busy.length === 0 ? "Everyone is free." : `${joinNames(busy)} ${busy.length === 1 ? "is" : "are"} busy.`
  return `${range(slot)}. ${who}`
}

const Message = UiSchema.TaggedEnum({
  PickedDay: { day: Schema.Number },
  PickedSlot: { slot: Schema.Number },
  Confirmed: {}
})

export const AvailabilityPicker = Html.component({
  name: "AvailabilityPickerBlock",
  model: Schema.Struct({ day: Schema.Number, slot: Schema.Number, confirmed: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ day: 2, slot: 0, confirmed: false }),
  update: {
    PickedDay: ($, { day }) =>
      $.model.day === day ? $.model : $.evolve({ day, slot: defaultSlot(DAYS[day]!), confirmed: false }),
    PickedSlot: ($, { slot }) => ($.model.slot === slot ? $.model : $.evolve({ slot, confirmed: false })),
    Confirmed: ($) => $.evolve({ confirmed: true })
  },
  view: (h, model) => {
    const day = DAYS[model.day]!
    const bits = day.slots[model.slot]!
    const busy = busyCount(bits)
    const chosen = `${day.long}, ${day.date}, ${range(model.slot)}`

    const dayRadio = (d: Day, i: number) => {
      const on = i === model.day
      const open = openSlots(d)
      return h.div
        .key(`day-${i}`)
        .attr("role", "radio")
        .attr("aria-checked", on ? "true" : "false")
        .attr("aria-label", `${d.long}, ${d.date}, ${open} open ${open === 1 ? "slot" : "slots"}`)
        .attr("data-radix-collection-item", "")
        .attr("data-state", on ? "checked" : "unchecked")
        .attr("tabindex", on ? "0" : "-1")
        .attr(
          "class",
          cn(
            "group relative isolate flex cursor-pointer flex-col items-center gap-0.5 rounded-xl border px-1 py-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring",
            on ? "border-primary" : "border-border"
          )
        )
        .on("click", Message.PickedDay({ day: i }))
        .children(
          h.span
            .attr("aria-hidden", "true")
            .attr("class", cn("absolute inset-0 -z-10 rounded-xl", on ? "bg-muted/60" : "group-hover:bg-muted/40")),
          h.span.attr("class", "text-xs text-muted-foreground").children(d.short),
          h.span.attr("class", "text-sm font-semibold").children(String(d.num)),
          h.span
            .attr("class", cn("text-xs tabular-nums", open > 0 ? "text-green-400" : "text-muted-foreground"))
            .children(`${open} open`)
        )
    }

    const slotRadio = (slotBits: string, i: number) => {
      const on = i === model.slot
      const free = INVITEES.length - busyCount(slotBits)
      return h.div
        .key(`slot-${model.day}-${i}`)
        .attr("role", "radio")
        .attr("aria-checked", on ? "true" : "false")
        .attr("aria-label", slotLabel(slotBits, i))
        .attr("data-radix-collection-item", "")
        .attr("data-state", on ? "checked" : "unchecked")
        .attr("tabindex", on ? "0" : "-1")
        .attr(
          "class",
          "group relative isolate flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )
        .on("click", Message.PickedSlot({ slot: i }))
        .children(
          h.span
            .attr("aria-hidden", "true")
            .attr(
              "class",
              cn("absolute inset-0 -z-10 rounded-xl", on ? "border border-primary bg-muted/60" : "group-hover:bg-muted/40")
            ),
          h.span.attr("class", "w-40 shrink-0 whitespace-nowrap text-sm font-medium tabular-nums").children(range(i)),
          h.span
            .attr(
              "class",
              cn("min-w-0 flex-1 truncate text-xs", free === INVITEES.length ? "text-green-400" : "text-muted-foreground")
            )
            .children(free === INVITEES.length ? "Everyone free" : `${free} of ${INVITEES.length} free`),
          h.span.attr("aria-hidden", "true").attr("class", "flex items-end gap-1").children(
            INVITEES.map((person, p) =>
              h.span
                .key(`bar-${p}`)
                .attr("title", `${person.name}: ${slotBits[p] === "f" ? "free" : "busy"}`)
                .attr(
                  "class",
                  cn(
                    "h-4 w-1.5 rounded-full",
                    slotBits[p] === "f" ? TONE[person.tone].bar : "border border-muted-foreground/60"
                  )
                )
            )
          )
        )
    }

    return Card(h, { className: "@container w-full max-w-2xl overflow-hidden rounded-2xl bg-card shadow-sm" })
      .attr("role", "region")
      .attr("aria-label", "Treatment plan review: meeting time picker")
      .children(
        h.header.attr("class", "flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4").children(
          h.div.attr("class", "flex min-w-0 flex-col gap-1").children(
            h.h2.attr("class", "text-base font-semibold").children("Treatment plan review"),
            h.p.attr("class", "flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground").children(
              h.span.attr("class", "flex items-center gap-1.5").children(Icon(h, ClockIcon, { size: 16 }), `${MINUTES} minutes`),
              h.span.attr("class", "flex items-center gap-1.5").children(Icon(h, GlobeIcon, { size: 16 }), "London time")
            )
          ),
          AvatarRow(h, INVITEES, { size: "size-8", label: INVITEES.map((p) => p.name).join(", ") })
        ),
        h.div
          .attr("role", "radiogroup")
          .attr("aria-label", "Day")
          .attr("class", "grid grid-cols-5 gap-1.5 px-4 pt-4")
          .onMount(RovingFocus({ selectOnArrow: true, loop: true }))
          .children(DAYS.map(dayRadio)),
        h.div.attr("class", "flex flex-wrap items-center justify-between gap-2 px-5 pb-1 pt-4").children(
          h.h3.attr("class", "text-sm font-medium").children(`${day.long}, ${day.date}`),
          h.span.attr("aria-hidden", "true").attr("class", "flex items-center gap-3 text-xs text-muted-foreground").children(
            h.span.attr("class", "flex items-center gap-1.5").children(
              h.span.attr("class", "h-3 w-1.5 rounded-full bg-green-400"),
              "Free"
            ),
            h.span.attr("class", "flex items-center gap-1.5").children(
              h.span.attr("class", "h-3 w-1.5 rounded-full border border-muted-foreground/60"),
              "Busy"
            )
          )
        ),
        h.div.attr("class", "relative overflow-hidden px-2 pb-3").children(
          h.div
            .key(`times-${model.day}`)
            .attr("role", "radiogroup")
            .attr("aria-label", `Times on ${day.long}`)
            .attr("class", "grid gap-0.5 @2xl:grid-cols-2")
            .onMount(RovingFocus({ selectOnArrow: true, loop: true }))
            .children(day.slots.map(slotRadio))
        ),
        h.footer.attr("class", "flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3").children(
          h.p.attr("class", "flex min-w-0 items-center gap-2 text-sm").attr("role", "status").children(
            model.confirmed ? Icon(h, CircleCheckIcon, { size: 16, className: "shrink-0 text-green-400" }) : "",
            h.span.attr("class", "min-w-0").children(
              model.confirmed ? `Invites sent for ${chosen}` : chosen,
              !model.confirmed && busy > 0
                ? h.span
                  .key("miss")
                  .attr("class", "block text-xs text-muted-foreground")
                  .children(`${busy} of ${INVITEES.length} people would miss it`)
                : ""
            )
          ),
          Button(h, { className: "shrink-0 font-semibold", disabled: model.confirmed })
            .attr("type", "button")
            .on("click", Message.Confirmed())
            .children(model.confirmed ? "Confirmed" : "Confirm time")
        )
      )
  }
})

import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { OnboardingStepperState } from "@/components/ui/ix-onboarding-stepper"
import {
  DEFAULT_ONBOARDING_MOTION,
  getOnboardingTransition
} from "@/components/ui/ix-onboarding-stepper-types"
import { NumberInput } from "@/components/ui/number-input"
import { RadioGroup } from "@/components/ui/radio-group"
import { Select } from "@/components/ui/select"
import { Check, Icon, LoaderCircle } from "@/lib/icons"
import type { Transition } from "@/lib/motion"
import { reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"

// Clinic setup form: four decisions, one screen each. The header stepper
// keeps your progress: a step you have been to stays reachable (click it, or
// use the arrow keys on the stepper), and every answer stays where you left
// it. Continue checks the screen first; the last screen reads the answers
// back with a Change link beside each, and Create finishes.
//
// The stepper's state, step buttons, Back button and sliding panel come from
// the ported OnboardingStepper (`ix-onboarding-stepper`); only its look is
// replaced, because the clinic form draws numbered circles with labels.

const STEPS = [
  { id: "clinic", label: "Your clinic", title: "Your clinic" },
  { id: "hours", label: "Opening hours", title: "Opening hours" },
  { id: "team", label: "Rooms and team", title: "Rooms and team" },
  { id: "review", label: "Check and create", title: "Check and create" }
] as const

const KINDS = [
  { value: "physio", label: "Physiotherapy" },
  { value: "dental", label: "Dental" },
  { value: "general", label: "General practice" },
  { value: "other", label: "Something else" }
] as const

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

/** Half-hour times from 06:00 to 22:00. */
const TIMES = Array.from({ length: 33 }, (_, i) => {
  const minutes = 6 * 60 + i * 30
  const text = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`
  return { value: text, label: text }
})

const VISITS = [15, 20, 30, 45, 60].map((m) => ({ value: String(m), label: `${m} minutes` }))

const CREATE_MS = 900

const ROOMS = { min: 1, max: 40 }
const PEOPLE = { min: 1, max: 80 }

const Message = UiSchema.TaggedEnum({
  ChangedIndex: { index: Schema.Number },
  Named: { value: Schema.String },
  PickedKind: { value: Schema.String },
  ToggledDay: { day: Schema.String, on: Schema.Boolean },
  SetOpens: { value: Schema.String },
  SetCloses: { value: Schema.String },
  SetRooms: { value: Schema.Number },
  SetPeople: { value: Schema.Number },
  SetVisit: { value: Schema.String },
  Continue: {},
  Created: {},
  Restart: {}
})

/** Fires `Created` once, `CREATE_MS` after `creating` turns on (a stand-in for the request). */
const CreateTimer = Mount.makeStream(
  "MultiStepFormCreateTimer",
  { args: { creating: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setTimeout> | undefined
        const apply = (args: { readonly creating: boolean }) => {
          if (args.creating && timer === undefined) {
            timer = setTimeout(() => {
              timer = undefined
              Queue.offerUnsafe(queue, Message.Created())
            }, CREATE_MS)
          } else if (!args.creating && timer !== undefined) {
            clearTimeout(timer)
            timer = undefined
          }
        }
        apply(first)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearTimeout(timer)))
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => apply(next))))
      })
    )
)

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

const initial = {
  index: 0,
  name: "",
  kind: "physio",
  days: ["Mon", "Tue", "Wed", "Thu", "Fri"] as ReadonlyArray<string>,
  opens: "08:00",
  closes: "18:00",
  rooms: 3,
  people: 4,
  visit: "30",
  nameError: "",
  daysError: "",
  hoursError: "",
  creating: false,
  created: false
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const MultiStepForm = Html.component({
  name: "MultiStepForm",
  model: Schema.Struct({
    index: Schema.Number,
    name: Schema.String,
    kind: Schema.String,
    days: Schema.Array(Schema.String),
    opens: Schema.String,
    closes: Schema.String,
    rooms: Schema.Number,
    people: Schema.Number,
    visit: Schema.String,
    nameError: Schema.String,
    daysError: Schema.String,
    hoursError: Schema.String,
    creating: Schema.Boolean,
    created: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => initial,
  update: {
    ChangedIndex: ($, { index }) =>
      $.model.creating || $.model.created ? $.model : $.evolve({ index: clamp(index, 0, STEPS.length - 1) }),
    Named: ($, { value }) => $.evolve({ name: value, nameError: "" }),
    PickedKind: ($, { value }) => $.evolve({ kind: value }),
    ToggledDay: ($, { day, on }) =>
      $.evolve({
        days: DAYS.filter((d) => (d === day ? on : $.model.days.includes(d))),
        daysError: ""
      }),
    SetOpens: ($, { value }) => $.evolve({ opens: value, hoursError: "" }),
    SetCloses: ($, { value }) => $.evolve({ closes: value, hoursError: "" }),
    SetRooms: ($, { value }) => $.evolve({ rooms: clamp(value, ROOMS.min, ROOMS.max) }),
    SetPeople: ($, { value }) => $.evolve({ people: clamp(value, PEOPLE.min, PEOPLE.max) }),
    SetVisit: ($, { value }) => $.evolve({ visit: value }),
    Continue: ($) => {
      const m = $.model
      if (m.creating || m.created) return m
      switch (m.index) {
        case 0:
          return m.name.trim() === "" ? $.evolve({ nameError: "Enter the clinic name." }) : $.evolve({ index: 1 })
        case 1: {
          if (m.days.length === 0) return $.evolve({ daysError: "Pick at least one day." })
          if (m.opens >= m.closes) return $.evolve({ hoursError: "The clinic has to close after it opens." })
          return $.evolve({ index: 2 })
        }
        case 2:
          return $.evolve({ index: 3 })
        default:
          return $.evolve({ creating: true })
      }
    },
    Created: ($) => ($.model.creating ? $.evolve({ creating: false, created: true }) : $.model),
    Restart: () => initial
  },
  view: (h, model) => {
    const reduced = reducedMotion()
    const config = DEFAULT_ONBOARDING_MOTION
    const transition = getOnboardingTransition(reduced, config)
    const id = (name: string) => `multi-step-form-${name}`
    const clinicName = model.name.trim()
    const kindLabel = KINDS.find((k) => k.value === model.kind)!.label

    const field = (label: string, forId: string, error: string, control: unknown) =>
      h.div.class("flex flex-col gap-1.5").children(
        h.label.attr("for", forId).class("text-sm font-medium").children(label),
        control as any,
        h.p.attr("id", `${forId}-error`).class("min-h-5 text-sm text-destructive").children(error)
      )

    const timeSelect = (name: "opens" | "closes", label: string) =>
      h.div.key(`select-${name}`).class("flex min-w-0 flex-col gap-1.5").children(
        h.label.attr("for", id(name)).class("text-sm font-medium").children(label),
        Select(h, {
          key: id(name),
          id: id(name),
          value: model[name],
          onValueChange: (value) => (name === "opens" ? Message.SetOpens({ value }) : Message.SetCloses({ value })),
          items: TIMES,
          view: (s) => [
            s.trigger({ className: "w-full" }, s.value()),
            s.content({}, ...TIMES.map((t) => s.item({ value: t.value })))
          ]
        })
      )

    const counter = (name: string, label: string, value: number, range: { min: number; max: number }, set: (n: number) => any) =>
      h.div.key(`counter-${name}`).class("flex flex-col gap-1.5").children(
        h.label.attr("for", id(name)).class("text-sm font-medium").children(label),
        NumberInput(h, {
          value,
          min: range.min,
          max: range.max,
          variant: "pill",
          decrementLabel: `Fewer ${label.toLowerCase()}`,
          incrementLabel: `More ${label.toLowerCase()}`,
          attrs: { id: id(name) },
          onChange: set
        })
      )

    const stepBody = (index: number) => {
      switch (index) {
        case 0:
          return [
            h.div.key("fields-clinic").class("flex flex-col gap-4").children(
              field(
                "Clinic name",
                id("name"),
                model.nameError,
                Input(h, { className: "h-10 text-base" })
                  .key("name")
                  .attrs({
                    id: id("name"),
                    type: "text",
                    placeholder: "Harbour Street Physio",
                    autocomplete: "organization",
                    "aria-describedby": `${id("name")}-error`,
                    "aria-invalid": model.nameError === "" ? undefined : "true"
                  })
                  .value(model.name)
                  .on("input", ({ value }) => Message.Named({ value }))
              ),
              h.fieldset.key("kind").class("flex flex-col gap-2").children(
                h.legend.attr("id", id("kind-legend")).class("pb-2 text-sm font-medium").children("Kind of practice"),
                RadioGroup(h, {
                  key: id("kind"),
                  value: model.kind,
                  onValueChange: (value) => Message.PickedKind({ value }),
                  attrs: { "aria-labelledby": id("kind-legend") },
                  view: (g) =>
                    g.root({ className: "grid gap-3 @md:grid-cols-2" }).children(
                      KINDS.map((k) =>
                        h.label
                          .key(k.value)
                          .class(
                            "flex cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-sm has-data-[state=checked]:border-primary"
                          )
                          .children(g.item(k.value), k.label)
                      )
                    )
                })
              )
            )
          ]
        case 1:
          return [
            h.div.key("fields-hours").class("flex flex-col gap-4").children(
              h.fieldset
                .key("days")
                .class("flex flex-col gap-2")
                .attr("aria-describedby", `${id("days")}-error`)
                .children(
                  h.legend.class("pb-2 text-sm font-medium").children("Open on"),
                  h.div.class("flex flex-wrap gap-2").children(
                    DAYS.map((day) => {
                      const on = model.days.includes(day)
                      return h.label
                        .key(day)
                        .class(
                          cn(
                            "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                            on ? "border-primary" : "border-border"
                          )
                        )
                        .children(
                          Checkbox(h, {
                            key: id(`day-${day}`),
                            checked: on,
                            onCheckedChange: (next) => Message.ToggledDay({ day, on: next })
                          }),
                          day
                        )
                    })
                  ),
                  h.p.attr("id", `${id("days")}-error`).class("min-h-5 text-sm text-destructive").children(model.daysError)
                ),
              h.div.class("flex flex-col gap-1").children(
                h.div.class("grid grid-cols-2 gap-4").children(timeSelect("opens", "Opens at"), timeSelect("closes", "Closes at")),
                h.p.attr("role", "alert").class("min-h-5 text-sm text-destructive").children(model.hoursError)
              )
            )
          ]
        case 2:
          return [
            h.div.key("fields-team").class("flex flex-col gap-4").children(
              h.div.class("grid grid-cols-2 gap-4").children(
                counter("rooms", "Treatment rooms", model.rooms, ROOMS, (value) => Message.SetRooms({ value })),
                counter("people", "Practitioners", model.people, PEOPLE, (value) => Message.SetPeople({ value }))
              ),
              h.div.key("visit").class("flex flex-col gap-1.5").children(
                h.label.attr("for", id("visit")).class("text-sm font-medium").children("Usual visit length"),
                Select(h, {
                  key: id("visit"),
                  id: id("visit"),
                  value: model.visit,
                  onValueChange: (value) => Message.SetVisit({ value }),
                  items: VISITS,
                  view: (s) => [
                    s.trigger({ className: "w-full" }, s.value()),
                    s.content({}, ...VISITS.map((v) => s.item({ value: v.value })))
                  ]
                })
              )
            )
          ]
        default: {
          const rows: ReadonlyArray<readonly [string, string, number]> = [
            ["Clinic", clinicName, 0],
            ["Practice", kindLabel, 0],
            ["Open on", DAYS.filter((d) => model.days.includes(d)).join(", "), 1],
            ["Hours", `${model.opens} to ${model.closes}`, 1],
            ["Rooms and team", `${plural(model.rooms, "room", "rooms")}, ${plural(model.people, "practitioner", "practitioners")}`, 2],
            ["Visits", `${model.visit} minutes`, 2]
          ]
          return [
            h.dl.key("summary").class("flex flex-col rounded-lg border border-border py-1").children(
              rows.map(([term, value, step]) =>
                h.div.key(term).class("grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 px-3 py-2").children(
                  h.dt.class("text-sm text-muted-foreground").children(term),
                  h.dd.class("min-w-0 text-sm").children(value),
                  h.dd.children(
                    Button(h, { variant: "link", size: "sm", className: "h-auto px-1 text-sm font-semibold" })
                      .attr("aria-label", `Change ${term.toLowerCase()}`)
                      .on("click", Message.ChangedIndex({ index: step }))
                      .children("Change")
                  )
                )
              )
            )
          ]
        }
      }
    }

    return OnboardingStepperState(h, {
      key: "multi-step-form-stepper",
      props: { steps: STEPS.map((s) => ({ ...s })), index: model.index, defaultIndex: 0 },
      onEmit: {
        ChangedIndex: ({ index }) => Message.ChangedIndex({ index }),
        Completed: () => undefined,
        Skipped: () => undefined
      },
      view: (stepper) => {
        const { current, shown, furthest, direction } = stepper
        const shownStep = STEPS[shown]!
        const last = current === STEPS.length - 1
        const enter = reduced ? { opacity: 1 } : { opacity: 0, x: direction * config.offset }
        const exit = reduced ? { opacity: 1 } : { opacity: 0, x: direction * -config.offset }
        const exitTransition: Transition = reduced ? transition : { duration: config.exitDuration, ease: "easeIn" }
        const busy = model.creating

        const header = h.header.class("flex flex-col gap-4 border-b border-border px-5 py-4").children(
          h.div.class("flex flex-wrap items-baseline justify-between gap-2").children(
            h.h2.attr("id", "multi-step-form-title").class("text-base font-semibold").children("Set up your clinic"),
            h.p.class("text-sm text-muted-foreground").children(
              "Step ",
              RollingNumber(h, { key: "step-roll", text: String(model.created ? STEPS.length : current + 1) }),
              ` of ${STEPS.length}`
            )
          ),
          model.created
            ? null
            : stepper
              .list(h.ol.attr("aria-label", "Clinic setup steps").class("flex items-center gap-1"))
              .children(
                STEPS.map((step, i) => {
                  const done = i < current
                  const here = i === current
                  const reached = i <= furthest
                  const circle = h.span
                    .attr("aria-hidden", "true")
                    .class(
                      cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold motion-safe:transition-colors",
                        here
                          ? "border-primary bg-primary text-primary-foreground"
                          : done
                            ? "border-green-400 bg-green-400 text-background"
                            : "border-border text-muted-foreground"
                      )
                    )
                    .children(done ? Icon(h, Check, { className: "size-3.5", strokeWidth: 3 }) : String(i + 1))
                  const label = h.span
                    .class(cn("hidden whitespace-nowrap text-sm @xl:inline", here || done ? "text-foreground" : "text-muted-foreground"))
                    .children(step.label)
                  const base = Button(h, {
                    variant: "ghost",
                    size: "sm",
                    className: cn("gap-1.5 px-1", here && "font-semibold")
                  })
                    .key("step")
                    .attr("aria-label", `Step ${i + 1}, ${step.label}`)
                    .attr("aria-current", here ? "step" : undefined)
                  return h.li
                    .key(step.id)
                    .class("flex flex-1 items-center gap-1 last:flex-none")
                    .children(
                      reached && !busy
                        ? stepper
                          .stepButton(base.attr("tabindex", here ? "0" : "-1"), i)
                          .children(circle, label)
                        : base.attr("disabled", "").children(circle, label),
                      i < STEPS.length - 1
                        ? h.span
                          .attr("aria-hidden", "true")
                          .class("relative h-0.5 min-w-2 flex-1 overflow-hidden rounded-full bg-border")
                          .children(
                            h.span.class(
                              cn(
                                "absolute inset-0 origin-left bg-green-400 motion-safe:transition-transform motion-safe:duration-300",
                                done ? "scale-x-100" : "scale-x-0"
                              )
                            )
                          )
                        : null
                    )
                })
              )
        )

        const finished = h.div
          .key("finished")
          .attr("aria-live", "polite")
          .class("flex flex-col items-center gap-2 px-5 py-10 text-center")
          .children(
            h.span
              .attr("aria-hidden", "true")
              .class("mb-2 flex size-14 items-center justify-center rounded-full border-2 border-green-400 bg-green-400/15 text-green-400")
              .children(Icon(h, Check, { className: "size-7" })),
            h.h3.class("text-lg font-semibold").children(`${clinicName} is ready`),
            h.p.class("mb-2 text-sm text-muted-foreground").children(
              `${plural(model.rooms, "room", "rooms")} and ${plural(model.people, "practitioner", "practitioners")} are set up. Next, invite your team.`
            ),
            Button(h, { variant: "outline" }).on("click", Message.Restart()).children("Start again")
          )

        return h.section
          .class("@container mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
          .attr("aria-labelledby", "multi-step-form-title")
          .onMount(CreateTimer({ creating: model.creating }))
          .children(
            h.p
              .attr("aria-live", "polite")
              .class("sr-only")
              .children(model.created ? "Clinic created" : `Step ${current + 1} of ${STEPS.length}: ${STEPS[current]!.title}`),
            header,
            model.created
              ? finished
              : h.div.key("body").class("p-5").children(
                h.div.class("relative -mx-1 overflow-hidden").children(
                  h.div.class("p-1").children(
                    stepper
                      .panel(
                        h.div
                          .key(shownStep.id)
                          .attr("tabindex", "-1")
                          .attr("role", "group")
                          .attr("aria-label", shownStep.title)
                          .class("outline-none"),
                        { enter, exit, transition, exitTransition }
                      )
                      .children(
                        h.form
                          .attr("novalidate", "")
                          .class("flex flex-col gap-5")
                          .on("submit", Message.Continue(), { preventDefault: true })
                          .children(
                            h.div.class("flex flex-col gap-1").children(
                              h.h3.class("text-lg font-semibold").children(shownStep.title),
                              h.p.class("text-sm text-muted-foreground").children(
                                [
                                  "Patients see this name on the booking page and in reminders.",
                                  "Bookings can only land inside these hours. Each person can narrow them later.",
                                  "Rough numbers are fine. You can add names and rooms after setup.",
                                  "Read it over once. Every answer can be changed from Settings."
                                ][shown]!
                              )
                            ),
                            ...stepBody(shown),
                            h.div.class("flex items-center justify-between gap-3 border-t border-border pt-5").children(
                              current === 0
                                ? Button(h, { variant: "outline" }).key("back").attr("type", "button").attr("disabled", "").children("Back")
                                : stepper
                                  .back(Button(h, { variant: "outline" }).key("back").attr("type", "button").attr("disabled", busy ? "" : undefined))
                                  .children("Back"),
                              Button(h, { variant: "default" })
                                .key("continue")
                                .attr("type", "submit")
                                .attr("disabled", busy ? "" : undefined)
                                .children(
                                  busy
                                    ? [Icon(h, LoaderCircle, { className: "size-4 animate-spin" }), "Creating the clinic"]
                                    : last
                                      ? `Create ${clinicName}`
                                      : "Continue"
                                )
                            )
                          )
                      )
                  )
                )
              )
          )
      }
    })
  }
})

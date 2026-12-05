// Feature launch card: a short looping tour of a new assistant feature, then
// a switch to turn it on for the workspace, or a button to try it. The tour
// advances on a beat from an Effect Stream (a Schedule-spaced stream run by a
// mount); it pauses while the pointer or focus is on the card, under reduced
// motion, and when a step is picked by hand. There is no model: the "Try it"
// run is canned.
import { Schedule, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Check } from "@/lib/icons"
import { reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { CalendarIcon, ClockIcon, Icon, SparklesIcon, UsersRoundIcon } from "./_ai-kit"
import { Avatar } from "./_support"

// ----- Sample data ---------------------------------------------------------------

interface Stage {
  readonly title: string
  readonly text: string
}
const STAGES: ReadonlyArray<Stage> = [
  { title: "Spots the gap", text: "A patient cancels and the slot shows up free on the calendar." },
  { title: "Asks the waitlist", text: "Fernhill texts the patients who asked for an earlier visit." },
  { title: "Fills the slot", text: "The first patient to reply gets it. Nobody rings round." }
]

const ROOMS = ["Room 1", "Room 2", "Room 3"] as const
const TIMES = ["9:00", "10:00", "11:00"] as const
/** b: booked, e: nothing booked, f: the freed slot. One string per time, one letter per room. */
const GRID = ["bbe", "bfb", "ebb"] as const

const WAITLIST = [
  { name: "Jun Park", initial: "J", hue: "sky" },
  { name: "Ida Moreau", initial: "I", hue: "violet" },
  { name: "Ravi Shah", initial: "R", hue: "pink" }
] as const

const BENEFITS = [
  { icon: CalendarIcon, text: "Rooms stay booked after late cancellations", tint: "bg-blue-500/20 text-blue-300" },
  { icon: UsersRoundIcon, text: "Patients on the waitlist are seen sooner", tint: "bg-emerald-500/20 text-emerald-300" },
  { icon: ClockIcon, text: "The front desk keeps its morning", tint: "bg-violet-500/20 text-violet-300" }
] as const

/** The tour beats every 100 ms; each step lasts this many beats. */
const BEAT_MS = 100
const STEP_BEATS = 36

// ----- Component -------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  Beat: {},
  Picked: { index: Schema.Number },
  Holding: { on: Schema.Boolean },
  Switched: { on: Schema.Boolean },
  Tried: {},
  Learned: {}
})

/** The tour's clock: a beat every BEAT_MS for as long as `on`; `run` restarts it. */
const Beats = Mount.makeStream(
  "FeatureLaunchBeats",
  { args: { run: Schema.Number, on: Schema.Boolean } } as any,
  ((_node: unknown, _args: unknown, changes: Stream.Stream<{ readonly run: number; readonly on: boolean }>) =>
    changes.pipe(
      Stream.switchMap((args) =>
        args.on ? Stream.fromSchedule(Schedule.spaced(BEAT_MS)).pipe(Stream.map(() => Message.Beat())) : Stream.empty
      )
    )) as any
) as (args: { readonly run: number; readonly on: boolean }) => any

export const AiFeatureLaunch = Html.component({
  name: "AiFeatureLaunchBlock",
  model: Schema.Struct({
    beat: Schema.Number,
    run: Schema.Number,
    /** The pointer or focus is on the card. */
    holding: Schema.Boolean,
    enabled: Schema.Boolean,
    /** The line beside the buttons. */
    note: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ beat: 0, run: 0, holding: false, enabled: false, note: "" }),
  update: {
    Beat: ($) => $.evolve({ beat: $.model.beat + 1 }),
    Picked: ($, { index }) => $.evolve({ beat: index * STEP_BEATS, run: $.model.run + 1 }),
    Holding: ($, { on }) => $.evolve({ holding: on }),
    Switched: ($, { on }) => $.evolve({ enabled: on, note: on ? "On for all four clinics" : "" }),
    Tried: ($) => $.evolve({ beat: 0, run: $.model.run + 1, note: "A sample cancellation is on your calendar" }),
    Learned: ($) => $.evolve({ note: "The Gap filler guide opened in a new tab" })
  },
  view: (h, model) => {
    const steps = STAGES.length
    const stage = Math.floor(model.beat / STEP_BEATS) % steps
    const progress = (model.beat % STEP_BEATS) / STEP_BEATS
    const playing = !model.holding && !reducedMotion()
    const filled = stage === 2
    const asking = stage >= 1

    const cell = (kind: string, r: number, c: number) => {
      const free = kind === "f"
      return h.span
        .key(`cell-${r}-${c}`)
        .attr(
          "class",
          cn(
            "flex h-7 w-[4.15rem] items-center justify-center rounded-md text-xs transition-colors duration-300",
            free
              ? filled
                ? "bg-success/20 text-success"
                : "border border-dashed border-orange-400/70 bg-orange-500/15 text-orange-200"
              : kind === "b"
              ? "bg-sky-500/15"
              : "bg-muted/40"
          )
        )
        .children(free ? (filled ? Icon(h, Check, { className: "size-3.5" }) : "Free") : "")
    }

    const grid = h.div
      .attr("class", "grid grid-cols-[2.6rem_repeat(3,4.15rem)] items-center gap-x-1.5 gap-y-1.5")
      .attr("aria-hidden", "true")
      .children(
        h.span,
        ...ROOMS.map((room) => h.span.key(`room-${room}`).attr("class", "text-center text-xs text-muted-foreground").children(room)),
        ...TIMES.flatMap((time, r) => [
          h.span.key(`time-${time}`).attr("class", "text-xs text-muted-foreground").children(time),
          ...GRID[r]!.split("").map((kind, c) => cell(kind, r, c))
        ])
      )

    const waitlist = h.ul
      .key("waitlist")
      .attr("class", cn("mt-[1.55rem] flex w-24 flex-col gap-1.5 transition-opacity duration-300", asking ? "opacity-100" : "opacity-0"))
      .attr("aria-hidden", "true")
      .children(
        ...WAITLIST.map((w, i) => {
          const yes = filled && i === 0
          return h.li
            .key(`wait-${w.initial}`)
            .attr(
              "class",
              cn(
                "flex h-[1.65rem] items-center gap-1.5 rounded-full pr-2 text-xs transition-colors duration-300",
                yes ? "bg-success/20 text-success" : "bg-muted/60 text-muted-foreground",
                filled && i > 0 && "opacity-60"
              )
            )
            .children(
              Avatar(h, { name: w.name, hue: w.hue, text: w.initial, className: "size-[1.4rem] text-[11px]" }),
              filled ? (yes ? "Yes!" : "Me too") : h.span.attr("class", "animate-pulse").children("...")
            )
        })
      )

    const dots = h.div
      .attr("class", "flex items-center gap-1.5")
      .children(
        ...STAGES.map((s, i) =>
          h.button
            .key(`dot-${i}`)
            .attr("type", "button")
            .attr("aria-label", `Show step ${i + 1} of ${steps}: ${s.title}`)
            .attr("aria-current", i === stage ? "step" : undefined)
            .attr(
              "class",
              "flex h-4 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )
            .on("click", Message.Picked({ index: i }))
            .children(
              h.span
                .attr("aria-hidden", "true")
                .attr("class", cn("block h-1.5 rounded-full bg-blue-400 transition-[width,opacity] duration-150", i === stage ? "opacity-100" : "opacity-50"))
                .style({ width: i === stage ? `${6 + progress * 26}px` : "6px" })
            )
        )
      )

    return h.section
      .attr("class", "w-[28rem] max-w-full rounded-2xl border border-border bg-card p-5 text-card-foreground")
      .attr("aria-label", "Feature launch card")
      .onMount(Beats({ run: model.run, on: playing }))
      .on("pointerenter", Message.Holding({ on: true }))
      .on("pointerleave", Message.Holding({ on: false }))
      .on("focusin", Message.Holding({ on: true }))
      .on("focusout", Message.Holding({ on: false }))
      .children(
        h.div
          .attr("class", "flex h-[9.5rem] items-start justify-center gap-4 overflow-hidden rounded-xl border border-border bg-background px-4 pt-[1.1rem]")
          .children(grid, waitlist),
        h.div
          .attr("class", "mt-4 flex items-center justify-between px-1")
          .children(dots, h.span.attr("class", "text-xs tabular-nums text-muted-foreground").children(`${stage + 1} of ${steps}`)),
        h.div
          .attr("class", "mt-4")
          .attr("aria-live", "off")
          .children(
            h.p
              .attr("class", "flex items-center gap-2 text-sm leading-5 text-muted-foreground")
              .children(Icon(h, SparklesIcon, { className: "size-3.5 text-primary" }), STAGES[stage]!.title),
            h.p.attr("class", "mt-1 text-sm leading-5 text-foreground").children(STAGES[stage]!.text)
          ),
        h.h2.attr("class", "mt-6 text-xl font-semibold leading-7 text-foreground").children("Fill cancelled slots without a phone call"),
        h.p
          .attr("class", "mt-1 text-sm leading-5 text-muted-foreground")
          .children("Gap filler offers every freed slot to your waitlist, then books the first yes."),
        h.ul
          .attr("class", "mt-5 flex flex-col gap-2.5")
          .children(
            ...BENEFITS.map((b) =>
              h.li
                .key(b.text)
                .attr("class", "flex items-center gap-3 text-sm text-foreground")
                .children(
                  h.span
                    .attr("aria-hidden", "true")
                    .attr("class", cn("inline-flex size-7 shrink-0 items-center justify-center rounded-md", b.tint))
                    .children(Icon(h, b.icon, { className: "size-3.5" })),
                  b.text
                )
            )
          ),
        h.div
          .attr("class", "mt-5 flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3")
          .children(
            h.div.children(
              h.label.attr("for", "launch-switch").attr("class", "block text-sm font-medium leading-5 text-foreground").children("Turn on for my workspace"),
              h.span.attr("id", "launch-hint").attr("class", "block text-xs leading-4 text-muted-foreground").children("Only admins see this switch")
            ),
            Switch(h, {
              key: "launch",
              id: "launch-switch",
              checked: model.enabled,
              onCheckedChange: (on) => Message.Switched({ on }),
              attrs: { "aria-describedby": "launch-hint" }
            })
          ),
        h.div
          .attr("class", "mt-4 flex flex-wrap items-center justify-end gap-2")
          .children(
            model.note !== ""
              ? h.p.key("note").attr("role", "status").attr("class", "mr-auto min-w-0 text-xs text-muted-foreground").children(model.note)
              : h.p.key("note").attr("role", "status").attr("class", "sr-only"),
            Button(h, { variant: "outline", className: "h-9 px-4 text-sm font-semibold" })
              .attr("type", "button")
              .on("click", Message.Learned())
              .children("Learn more"),
            Button(h, { variant: "default", className: "h-9 px-4 text-sm font-semibold" })
              .attr("type", "button")
              .on("click", Message.Tried())
              .children("Try it now")
          )
      )
  }
})

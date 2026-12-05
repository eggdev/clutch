// Release checklist: tick off the checks for a release, then start the
// rollout once nothing is left. The rollout then runs in four waves.
import { Effect, Queue, Schema, Stream } from "effect"
import { UiSchema } from "effect/ui"
import { Mount } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { Switch } from "@/components/ui/switch"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheckIcon, Initials, LockIcon, RocketIcon, type Hue } from "./_clinic-ui"

interface Check {
  readonly id: string
  readonly title: string
  readonly detail: string
  readonly owner: string
  readonly initials: string
  readonly hue: Hue
}

const CHECKS: ReadonlyArray<Check> = [
  {
    id: "migration",
    title: "Room booking migration passes on staging",
    detail: "All 41 clinics copied, no double-booked rooms found, owned by Kofi Mensah",
    owner: "Kofi Mensah",
    initials: "KM",
    hue: "violet"
  },
  {
    id: "reminders",
    title: "Reminder texts read by two front desk leads",
    detail: "Harbour Street and Mill Lane sign off on the new wording, owned by Noor Haddad",
    owner: "Noor Haddad",
    initials: "NH",
    hue: "orange"
  },
  {
    id: "rollback",
    title: "Rollback plan rehearsed",
    detail: "Restore takes under 10 minutes from the last snapshot, owned by Tomas Reyes",
    owner: "Tomas Reyes",
    initials: "TR",
    hue: "green"
  },
  {
    id: "notes",
    title: "Release notes ready for clinic managers",
    detail: "One page, with the two changes front desks will notice, owned by Lena Brandt",
    owner: "Lena Brandt",
    initials: "LB",
    hue: "pink"
  }
]

/** Header stack order, as the showcase draws it. */
const TEAM: ReadonlyArray<{ readonly initials: string; readonly name: string; readonly hue: Hue }> = [
  { initials: "TR", name: "Tomas Reyes", hue: "green" },
  { initials: "NH", name: "Noor Haddad", hue: "orange" },
  { initials: "KM", name: "Kofi Mensah", hue: "violet" },
  { initials: "LB", name: "Lena Brandt", hue: "pink" }
]

const WAVES = ["Pilot clinics", "Harbour Street group", "Northgate group", "Every other clinic"] as const
/** One wave lands this often while a rollout runs. */
const WAVE_MS = 1000

const Message = UiSchema.TaggedEnum({
  Toggled: { id: Schema.String, on: Schema.Boolean },
  SetNotify: { on: Schema.Boolean },
  Started: {},
  Advanced: {},
  Reset: {}
})

/** Ticks `Advanced` once per wave while `running`; stops when it is false. */
const RolloutClock = Mount.makeStream(
  "ReleaseReadinessClock",
  { args: { running: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setInterval> | undefined
        const apply = (args: { readonly running: boolean }) => {
          if (args.running && timer === undefined) {
            timer = setInterval(() => Queue.offerUnsafe(queue, Message.Advanced()), WAVE_MS)
          } else if (!args.running && timer !== undefined) {
            clearInterval(timer)
            timer = undefined
          }
        }
        apply(first)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearInterval(timer)))
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => apply(next))))
      })
    )
)

const Phase = Schema.Literals(["idle", "rolling", "done"])

export const ReleaseReadiness = Html.component({
  name: "ReleaseReadinessBlock",
  model: Schema.Struct({
    done: Schema.Array(Schema.String),
    notify: Schema.Boolean,
    phase: Phase,
    waves: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ done: ["migration", "rollback"], notify: true, phase: "idle" as const, waves: 0 }),
  update: {
    Toggled: ($, { id, on }) =>
      $.model.phase !== "idle"
        ? $.model
        : $.evolve({ done: on ? [...$.model.done.filter((d) => d !== id), id] : $.model.done.filter((d) => d !== id) }),
    SetNotify: ($, { on }) => ($.model.phase === "rolling" ? $.model : $.evolve({ notify: on })),
    Started: ($) =>
      $.model.phase === "idle" && $.model.done.length === CHECKS.length
        ? $.evolve({ phase: "rolling" as const, waves: 0 })
        : $.model,
    Advanced: ($) => {
      if ($.model.phase !== "rolling") return $.model
      const waves = $.model.waves + 1
      return waves >= WAVES.length ? $.evolve({ phase: "done" as const, waves: WAVES.length }) : $.evolve({ waves })
    },
    Reset: ($) => $.evolve({ done: [], phase: "idle" as const, waves: 0 })
  },
  view: (h, model) => {
    const total = CHECKS.length
    const doneCount = model.done.length
    const left = total - doneCount
    const complete = left === 0
    const locked = model.phase !== "idle"
    const summary = complete ? "Every check is done" : `${left} ${left === 1 ? "check" : "checks"} left`

    const row = (c: Check) => {
      const checked = model.done.includes(c.id)
      const id = `release-check-${c.id}`
      return h.li.key(c.id).children(
        h.label
          .attr("for", id)
          .attr(
            "class",
            cn(
              "group relative isolate flex items-start gap-3 rounded-xl px-3 py-2.5",
              locked ? "cursor-default" : "cursor-pointer"
            )
          )
          .children(
            h.span.attr("aria-hidden", "true").attr("class", "absolute inset-0 -z-10 rounded-xl group-hover:bg-muted/40"),
            Checkbox(h, {
              key: id,
              id,
              checked,
              disabled: locked,
              className: "mt-0.5",
              attrs: { "aria-describedby": `${id}-detail` },
              onCheckedChange: (on) => Message.Toggled({ id: c.id, on })
            }),
            h.span.attr("class", "flex min-w-0 flex-1 flex-col gap-0.5").children(
              h.span
                .attr(
                  "class",
                  cn(
                    "text-sm font-medium transition-colors",
                    checked ? "text-muted-foreground line-through decoration-muted-foreground" : "text-foreground"
                  )
                )
                .children(c.title),
              h.span.attr("id", `${id}-detail`).attr("class", "text-xs text-muted-foreground").children(c.detail)
            ),
            Initials(h, { initials: c.initials, hue: c.hue, title: c.owner })
          )
      )
    }

    const checksBar = Progress(h, {
      value: (doneCount / total) * 100,
      className: cn("h-1.5 bg-muted-foreground/20", complete ? "[&>div]:bg-emerald-400" : "[&>div]:bg-sky-400")
    }).attr("aria-label", "Checks done")

    const rolloutPct = model.phase === "done" ? 100 : ((model.waves + 0.5) / WAVES.length) * 100
    const rollout = h.div.attr("class", "flex flex-col gap-2").children(
      h.div.attr("class", "flex items-center justify-between gap-3 text-sm").children(
        h.span.attr("class", "flex items-center gap-2").attr("role", "status").children(
          model.phase === "done"
            ? Icon(h, CircleCheckIcon, { size: 16, className: "text-emerald-400" })
            : "",
          h.span
            .attr("class", cn(model.phase === "done" && "font-medium"))
            .children(
              model.phase === "done" ? "Live in every clinic" : `Rolling out to ${WAVES[Math.min(model.waves, WAVES.length - 1)]}`
            )
        ),
        h.span.attr("class", "tabular-nums text-muted-foreground").children(`${model.waves} of ${WAVES.length} waves`)
      ),
      Progress(h, {
        value: rolloutPct,
        className: cn("h-1.5 bg-muted-foreground/20", model.phase === "done" ? "[&>div]:bg-emerald-400" : "[&>div]:bg-sky-400")
      }).attr("aria-label", "Rollout")
    )

    const hint =
      model.phase === "idle"
        ? complete
          ? [h.span.key("ready").children("Ready when you are.")]
          : [
            h.span.key("lock-icon").attr("class", "shrink-0").children(Icon(h, LockIcon, { size: 14 })),
            h.span.key("lock-text").children("Starts once every check is done.")
          ]
        : [
          h.span
            .key("sent")
            .children(
              model.notify
                ? model.phase === "done" ? "Clinic managers got the release notes." : "Clinic managers were told it started."
                : "The clinic managers channel was not told."
            )
        ]

    const action =
      model.phase === "done"
        ? Button(h, { variant: "outline" }).on("click", Message.Reset()).children("Plan the next release")
        : model.phase === "rolling"
        ? Button(h, { loading: true }).attr("type", "button").children("Rolling out")
        : Button(h, { disabled: !complete })
          .attr("type", "button")
          .attr("aria-describedby", complete ? undefined : "release-readiness-hint")
          .on("click", Message.Started())
          .children(Icon(h, complete ? RocketIcon : LockIcon, { size: 16 }), "Start release")

    return Card(h, { className: "w-full max-w-xl overflow-hidden rounded-2xl" }).attr("aria-label", "Release checklist").children(
      h.div.attr("class", "flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4").children(
        h.div.attr("class", "min-w-0").children(
          h.h2.attr("class", "text-base font-semibold").children("Fernhill 4.2"),
          h.p.attr("class", "text-sm text-muted-foreground").children("Clinic workspace, ships Thursday, Nov 12")
        ),
        h.span
          .attr("role", "img")
          .attr("aria-label", TEAM.map((t) => t.name).join(", "))
          .attr("class", "flex items-center -space-x-1.5")
          .children(TEAM.map((t) => Initials(h, { initials: t.initials, hue: t.hue, title: t.name, className: "ring-2 ring-card" }).key(t.initials)))
      ),
      h.div.attr("class", "flex flex-col gap-2 px-5 pt-4").children(
        h.div.attr("class", "flex items-baseline justify-between gap-3 text-sm").children(
          h.span.attr("class", "font-medium").attr("aria-live", "polite").children(summary),
          h.span.attr("class", "tabular-nums text-muted-foreground").children(`${doneCount} of ${total}`)
        ),
        checksBar
      ),
      h.ul.attr("aria-label", "Release checks").attr("class", "flex flex-col gap-0.5 px-2 py-3").children(CHECKS.map(row)),
      h.div
        .attr("class", "flex flex-col gap-4 border-t border-border px-5 py-4")
        .onMount(RolloutClock({ running: model.phase === "rolling" }))
        .children(
          h.label.attr("for", "release-notify").attr("class", "flex cursor-pointer items-center justify-between gap-4 text-sm").children(
            h.span.attr("class", "flex flex-col").children(
              h.span.attr("class", "font-medium").children("Tell the clinic managers channel"),
              h.span.attr("class", "text-xs text-muted-foreground").children("Posts when the rollout starts and when it ends")
            ),
            Switch(h, {
              key: "release-notify",
              id: "release-notify",
              checked: model.notify,
              disabled: model.phase === "rolling",
              onCheckedChange: (on) => Message.SetNotify({ on })
            })
          ),
          model.phase === "idle" ? "" : rollout,
          h.div.attr("class", "flex flex-wrap items-center justify-between gap-3").children(
            h.p
              .attr("id", "release-readiness-hint")
              .attr("class", "flex items-center gap-2 text-xs text-muted-foreground")
              .children(hint),
            action
          )
        )
    )
  }
})

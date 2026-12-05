// TaskSteps: agent-style step list with spinner, shimmer on the active row, and tick/cross results. Restyled onto the
// catalog's semantic tokens so every design system themes it.

import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, reducedMotion } from "@/lib/motion"
import type { Transition } from "@/lib/motion"
import { presenceMount } from "./_motion-steps"

const POP: Transition = { type: "spring", stiffness: 640, damping: 22, mass: 0.7 }
const CELL: Transition = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 }
const STILL: Transition = { duration: 0 }

export type TaskStep = {
  id: string
  label: string

  meta?: string | undefined
}

export type TaskStepStatus = "pending" | "active" | "done" | "error"

export type UseTaskStepsOptions = {
  steps: ReadonlyArray<TaskStep>

  current: number

  failed?: boolean
}

export function taskSteps({ steps, current, failed = false }: UseTaskStepsOptions) {
  const complete = !failed && current >= steps.length

  const rows = steps.map((step, i) => ({
    ...step,
    status: (i < current
      ? ("done" as const)
      : i === current && failed
        ? ("error" as const)
        : i === current && !complete
          ? ("active" as const)
          : ("pending" as const)) satisfies TaskStepStatus,
  }))

  const active = rows.find((r) => r.status === "active")
  const sentence = failed
    ? `Failed at ${steps[Math.min(current, steps.length - 1)]?.label ?? "step"}`
    : complete
      ? `All ${steps.length} steps complete`
      : active
        ? `${active.label}, step ${current + 1} of ${steps.length}`
        : ""

  return { rows, complete, failed, sentence }
}

const Message = UiSchema.TaggedEnum({
  Mounted: {},
  Spoke: { sentence: Schema.String },
})

/**
 * Reports that the first render is committed (`AnimatePresence initial={false}`:
 * rows present now skip their enter), and says the sentence once it has held
 * for 500 ms.
 */
const Announce = Mount.makeStream(
  "TaskStepsAnnounce",
  { args: { sentence: Schema.String } },
  (_node: unknown, args, changes) =>
    Stream.callback<{ readonly _tag: "Mounted" } | { readonly _tag: "Spoke"; readonly sentence: string }>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setTimeout> | undefined
        const schedule = (sentence: string) => {
          clearTimeout(timer)
          if (!sentence) return
          timer = setTimeout(() => Queue.offerUnsafe(queue, { _tag: "Spoke", sentence }), 500)
        }
        Queue.offerUnsafe(queue, { _tag: "Mounted" })
        schedule(args.sentence)
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => schedule(next.sentence))))
        yield* Effect.addFinalizer(() => Effect.sync(() => clearTimeout(timer)))
      })
    )
)

export type TaskStepsOptions = UseTaskStepsOptions & {
  label?: string
  className?: string
  /** Tells two lists in one view apart. */
  key?: string
}

const TaskStepsView = Html.component({
  name: "TaskSteps",
  props: Schema.Struct({
    steps: Schema.Array(
      Schema.Struct({ id: Schema.String, label: Schema.String, meta: Schema.optional(Schema.String) })
    ),
    current: Schema.Number,
    failed: Schema.Boolean,
    label: Schema.String,
    className: Schema.String,
  }),
  model: Schema.Struct({ ready: Schema.Boolean, spoken: Schema.String }),
  message: Message,
}).make({
  init: () => ({ ready: false, spoken: "" }),
  update: {
    Mounted: ($) => $.evolve({ ready: true }),
    Spoke: ($, { sentence }) => ($.model.spoken === sentence ? $.model : $.evolve({ spoken: sentence })),
  },
  view: (h, model) => {
    const { steps, current, failed, label, className } = h.props
    const { rows, complete, sentence } = taskSteps({ steps, current, failed })
    const reduced = reducedMotion()
    const skipInitial = !model.ready
    const quiet = Mount.map(() => Component.noop)

    const Tick = h.svg
      .attrs({ viewBox: "0 0 256 256", width: "11", height: "11", fill: "none", "aria-hidden": "true" })
      .children(
        h.polyline.attrs({
          points: "216 72 104 184 48 128",
          stroke: "currentColor",
          "stroke-width": "26",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      )

    const Cross = h.svg
      .attrs({ viewBox: "0 0 256 256", width: "10", height: "10", fill: "none", "aria-hidden": "true" })
      .children(
        h.path.attrs({
          d: "M200 56 56 200 M56 56l144 144",
          stroke: "currentColor",
          "stroke-width": "26",
          "stroke-linecap": "round",
        })
      )

    const Arc = h.svg
      .attrs({ viewBox: "0 0 16 16", "aria-hidden": "true" })
      .class("size-3")
      .onMount(
        motion({
          initial: { rotate: 0 },
          animate: { rotate: 360 },
          transition: { duration: 0.8, ease: "linear", repeat: Infinity },
        })
      )
      .children(
        h.circle.attrs({
          cx: "8",
          cy: "8",
          r: "6",
          fill: "none",
          stroke: "currentColor",
          "stroke-opacity": "0.25",
          "stroke-width": "2",
        }),
        h.path.attrs({
          d: "M8 2 a6 6 0 0 1 6 6",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
        })
      )

    const cell = (status: TaskStepStatus) => {
      const enter = (initial: Record<string, unknown>, transition: Transition) =>
        presenceMount(true, { initial, animate: { opacity: 1, scale: 1 }, transition, skipInitial }).pipe(quiet)
      if (status === "done") {
        return h.span
          .key("done")
          .class(
            "col-start-1 row-start-1 grid size-4 place-items-center rounded-sm bg-[var(--success,oklch(0.63_0.15_155))]/15 text-[var(--success,oklch(0.63_0.15_155))]"
          )
          .onMount(enter(reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }, reduced ? STILL : POP))
          .children(Tick)
      }
      if (status === "error") {
        return h.span
          .key("error")
          .class("col-start-1 row-start-1 grid size-4 place-items-center rounded-sm bg-destructive/10 text-destructive")
          .onMount(enter(reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }, reduced ? STILL : POP))
          .children(Cross)
      }
      if (status === "active") {
        return h.span
          .key("active")
          .class("col-start-1 row-start-1 text-muted-foreground")
          .onMount(enter({ opacity: 0 }, reduced ? STILL : CELL))
          .children(Arc)
      }
      return h.span
        .key("pending")
        .class("col-start-1 row-start-1 size-[0.3125rem] rounded-[0.125rem] bg-muted-foreground/40")
        .onMount(enter({ opacity: 0 }, STILL))
    }

    return h.div
      .attr("class", `w-full ${className}`)
      .onMount(Announce({ sentence }).pipe(Mount.map((report) => report._tag === "Mounted" ? Message.Mounted() : Message.Spoke({ sentence: report.sentence }))))
      .children(
        h.ol
          .attr("aria-label", label)
          .class("space-y-0.5")
          .children(
            rows.map((row) => {
              const tone = row.status === "done"
                ? "text-muted-foreground"
                : row.status === "active"
                  ? "font-medium text-foreground"
                  : row.status === "error"
                    ? "font-medium text-destructive"
                    : "text-muted-foreground/70"

              return h.li
                .key(row.id)
                .attr("aria-current", row.status === "active" ? "step" : undefined)
                .class("flex h-7 items-center gap-2.5 px-1")
                .children(
                  h.span.class("relative grid size-4 shrink-0 place-items-center").children(cell(row.status)),
                  row.status === "active" && !reduced
                    ? h.span
                      .key("shimmer")
                      .class(
                        "min-w-0 flex-1 truncate bg-[linear-gradient(90deg,var(--muted-foreground)_38%,var(--foreground)_50%,var(--muted-foreground)_62%)] bg-clip-text text-[0.7813rem] font-medium text-transparent [background-size:220%_100%]"
                      )
                      .onMount(
                        motion({
                          initial: { backgroundPosition: "120% 0" },
                          animate: { backgroundPosition: ["120% 0", "-120% 0"] },
                          transition: { duration: 1.6, ease: "linear", repeat: Infinity },
                        })
                      )
                      .children(row.label)
                    : h.span
                      .key("label")
                      .class(`min-w-0 flex-1 truncate text-[0.7813rem] transition-colors duration-base ${tone}`)
                      .children(row.label),
                  row.meta
                    ? h.span
                      .key("meta")
                      .attr("aria-hidden", row.status !== "done" ? "true" : "false")
                      .class(
                        `shrink-0 font-mono text-[0.6563rem] tabular-nums transition-opacity duration-base ${
                          row.status === "done" ? "text-muted-foreground/70 opacity-100" : "opacity-0"
                        }`
                      )
                      .children(row.meta)
                    : null
                )
            })
          ),
        h.span.attr("role", "status").class("sr-only").children(model.spoken),
        h.span
          .attr("aria-live", complete || failed ? "polite" : "off")
          .class("sr-only")
          .children(complete ? "Run complete" : failed ? "Run failed" : "")
      )
  },
})

export function TaskSteps<M>(
  h: Html.H<M>,
  { steps, current, failed = false, label = "Task progress", className = "", key }: TaskStepsOptions
) {
  return TaskStepsView(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      steps: steps.map((step) => ({
        id: step.id,
        label: step.label,
        ...(step.meta === undefined ? {} : { meta: step.meta }),
      })),
      current,
      failed,
      label,
      className,
    },
  })
}

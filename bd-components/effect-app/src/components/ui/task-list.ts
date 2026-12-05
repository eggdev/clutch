import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, rawSvg, shape } from "./_ai-shared.ts"
import styles from "./task-list.module.css"

// Ported from https://www.aicss.dev/components/task-list
//
// A to-do list that works through its tasks: a header with a progress pie and a
// rolling "n/5" count, and one row per task that goes from a dotted ring to an
// arrow with a shimmering label to a check with a struck-through label. The
// schedule is the original's: the first task starts 700 ms after mount and each
// one takes 2250 ms (all of it done at once under `prefers-reduced-motion`). A
// mount on the root runs it. The header folds the list away.

const LABELS = [
  "Scaffold the project structure",
  "Build the component registry",
  "Implement entitlement gating",
  "Wire up Stripe checkout",
  "Polish the landing page"
]

const START_DELAY = 700
const STEP_MS = 2250 // how long each task stays "working"

const cls = (base: string, on?: boolean) => base + (on ? " " + styles.on : "")

const iconAttrs = (strong: boolean, on: boolean) => ({
  class: cls(styles.todoIcon + (strong ? " " + styles.strong : ""), on),
  viewBox: "0 0 24 24",
  width: "16",
  height: "16",
  "aria-hidden": "true"
})
const strokeAttrs = { fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" }

// ---- one character slot that rolls the old glyph up and the new one in on change ----

const RollMessage = UiSchema.TaggedEnum({
  Rolling: { from: Schema.String, to: Schema.String },
  Raised: {},
  Settled: {}
})

// Watches the digit it sits on. Each change of `char` starts a roll: the old
// glyph is shown with the new one under it, two frames later they slide up, and
// 380 ms after the change the slot goes back to a plain glyph.
const Roller = behavior(
  "TaskListRoller",
  { char: Schema.String },
  ({ args, send }) => {
    let prev = args.char
    let raf = 0
    let done: ReturnType<typeof setTimeout> | undefined
    const cancel = () => {
      cancelAnimationFrame(raf)
      if (done !== undefined) clearTimeout(done)
    }
    return Object.assign(cancel, {
      update: (next: { readonly char: string }) => {
        if (next.char === prev) return
        cancel()
        const from = prev
        prev = next.char
        send(RollMessage.Rolling({ from, to: next.char }) as never)
        raf = requestAnimationFrame(() => {
          raf = requestAnimationFrame(() => send(RollMessage.Raised() as never))
        })
        done = setTimeout(() => send(RollMessage.Settled() as never), 380)
      }
    })
  },
  { restart: "update" }
)

export const RollDigitComponent = Html.component({
  name: "TaskListRollDigit",
  props: Schema.Struct({ char: Schema.String }),
  model: Schema.Struct({ roll: Schema.NullOr(Schema.Struct({ from: Schema.String, to: Schema.String })), up: Schema.Boolean }),
  message: RollMessage
}).make({
  init: () => ({ roll: null, up: false }),
  update: {
    Rolling: ($, { from, to }) => $.evolve({ roll: { from, to }, up: false }),
    Raised: ($) => $.evolve({ up: true }),
    Settled: ($) => $.evolve({ roll: null })
  },
  view: (h, model) => {
    const { char } = h.props
    const { roll, up } = model
    return h.span
      .attr("class", styles.rollDigit)
      .onMount(Roller({ char }))
      .children(
        roll === null
          ? char
          : h.span
            .key("roll")
            .attr("class", cls(styles.rollInner!, up))
            .children(h.span.key("from").children(roll.from), h.span.key("to").children(roll.to))
      )
  }
})

const RollingCount = <M>(h: Html.H<M>, uid: string, value: string) =>
  h.span
    .attr("class", styles.rollCount)
    .attr("aria-label", value)
    .children(
      value.split("").map((c, i) =>
        RollDigitComponent(h as any, { key: `${uid}-digit-${i}`, props: { char: c } })
      ) as any
    )

const TaskListMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Advanced: { current: Schema.Number }
})

// Runs the schedule from the moment the list mounts.
const Clock = behavior("TaskListClock", {}, ({ send }) => {
  const n = LABELS.length
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    send(TaskListMessage.Advanced({ current: n }) as never)
    return
  }
  const timers = [setTimeout(() => send(TaskListMessage.Advanced({ current: 0 }) as never), START_DELAY)]
  for (let i = 0; i < n; i++) {
    timers.push(
      setTimeout(() => send(TaskListMessage.Advanced({ current: i + 1 }) as never), START_DELAY + (i + 1) * STEP_MS)
    )
  }
  return () => timers.forEach(clearTimeout)
})

export const TaskListComponent = Html.component({
  name: "TaskList",
  props: Schema.Struct({ uid: Schema.String }),
  // -1 = not started (plan shown), 0..n-1 = working on that task, n = all done
  model: Schema.Struct({ collapsed: Schema.Boolean, current: Schema.Number }),
  message: TaskListMessage
}).make({
  init: () => ({ collapsed: false, current: -1 }),
  update: {
    Toggled: ($) => $.evolve({ collapsed: !$.model.collapsed }),
    Advanced: ($, { current }) => $.evolve({ current })
  },
  view: (h, model) => {
    const { uid } = h.props
    const { collapsed, current } = model
    const n = LABELS.length
    const started = current >= 0
    const allDone = current >= n
    const running = started && !allDone
    const pct = Math.round((Math.min(Math.max(current, 0), n) / n) * 100)

    const headIcon = allDone
      ? rawSvg(
        h,
        { class: styles.todoHeadCheck!, viewBox: "0 0 24 24", width: "16", height: "16", "aria-hidden": "true" },
        shape(h, "path", {
          "fill-rule": "evenodd",
          "clip-rule": "evenodd",
          d: "M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z",
          fill: "currentColor"
        })
      ).key("done")
      : running
      ? h.span
        .key("pie")
        .attr("class", styles.todoHeadPie)
        .style({ "--todo-pie": pct + "%" } as any)
        .attr("aria-hidden", "true")
        .children(
          rawSvg(
            h,
            { class: styles.todoHeadPieRing!, viewBox: "0 0 24 24" },
            shape(h, "circle", {
              cx: "12",
              cy: "12",
              r: "10.5",
              fill: "none",
              stroke: "currentColor",
              "stroke-width": "2.2",
              "stroke-dasharray": "2.2 4.4",
              "stroke-linecap": "round"
            })
          )
        )
      : rawSvg(
        h,
        { class: styles.todoListIcon!, viewBox: "0 0 24 24", width: "16", height: "16", "aria-hidden": "true" },
        shape(h, "path", {
          d: "M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z",
          ...strokeAttrs
        })
      ).key("list")

    return h.div
      .attr("class", styles.todo)
      .onMount(Clock({}))
      .children(
        h.button
          .attr("type", "button")
          .attr("class", styles.todoHead)
          .attr("aria-expanded", collapsed ? "false" : "true")
          .attr("aria-label", "Toggle to-dos")
          .on("click", TaskListMessage.Toggled())
          .children(
            h.span.attr("class", styles.todoHeadIcon).children(
              headIcon,
              rawSvg(
                h,
                { class: styles.todoChevron!, viewBox: "0 0 24 24", width: "16", height: "16", "aria-hidden": "true" },
                shape(h, "path", {
                  d: "m19.5 8.25-7.5 7.5-7.5-7.5",
                  fill: "none",
                  stroke: "currentColor",
                  "stroke-width": "1.8",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round"
                })
              ).key("chevron")
            ),
            h.span.attr("class", styles.todoTitle).children("To-dos"),
            h.span
              .attr("class", styles.todoCount)
              .children(RollingCount(h, uid, Math.min(Math.max(current, 0), n) + "/" + n))
          ),
        h.div.attr("class", styles.todoCollapsible + (collapsed ? " " + styles.isCollapsed : "")).children(
          h.div.attr("class", styles.todoInner).children(
            h.ul.attr("class", styles.todoList).children(
              LABELS.map((label, i) => {
                const done = started && i < current
                const active = started && i === current && !allDone
                return h.li
                  .key(String(i))
                  .attr("class", styles.todoItem + (done ? " " + styles.done : active ? " " + styles.active : ""))
                  .style({ "--i": String(i) } as any)
                  .children(
                    h.span.attr("class", styles.todoIconWrap).children(
                      rawSvg(
                        h,
                        iconAttrs(false, !done && !active),
                        shape(h, "circle", {
                          cx: "12",
                          cy: "12",
                          r: "9",
                          fill: "none",
                          stroke: "currentColor",
                          "stroke-width": "1.8",
                          "stroke-dasharray": "1.8 3.6",
                          "stroke-linecap": "round"
                        })
                      ).key("dashed"),
                      rawSvg(
                        h,
                        iconAttrs(true, active),
                        shape(h, "path", { d: "m12.75 15 3-3m0 0-3-3m3 3h-7.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z", ...strokeAttrs })
                      ).key("arrow"),
                      rawSvg(
                        h,
                        iconAttrs(false, done),
                        shape(h, "path", { d: "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z", ...strokeAttrs })
                      ).key("check")
                    ),
                    h.span.attr("class", styles.todoLabel).attr("data-label", label).children(label)
                  )
              })
            )
          )
        )
      )
  }
})

export interface TaskListOptions {
  /** Tells two lists in one view apart. */
  readonly key?: string | undefined
}

const TaskList = <M>(h: Html.H<M>, options: TaskListOptions = {}) =>
  TaskListComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { uid: h.id("task-list", options.key) }
  })

export { TaskList, TaskList as TodoList }

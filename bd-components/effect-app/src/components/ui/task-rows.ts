import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_IN, FADE_UP, installCss, POP_IN, rawSvg, shape } from "./_ai-shared.ts"

// TaskRows: live agent task status. Rows enter staggered, a ring spinner
// counts progress, a row fails with a retry badge and then resolves, and
// every row expands to its detail steps.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// Usage:
//   TaskRows(h, { key: "rows" })
//   TaskRows(h, { key: "list", variant: "List" })
//
// The schedule is the original's: TICKS[t] ms after tick t comes tick t + 1,
// a mount on the root runs the chain from the moment the rows mount.

const KEYFRAMES = [FADE_IN, FADE_UP, POP_IN].join("\n")
installCss("bui-task-rows-keyframes", KEYFRAMES)

const TICKS = [600, 900, 2400, 1400, 2400, 600]

type Child = any

const TaskRowsMessage = UiSchema.TaggedEnum({
  Ticked: {},
  Toggled: { key: Schema.String, open: Schema.Boolean }
})

const Clock = behavior("TaskRowsClock", {}, ({ send }) => {
  let tick = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const next = () => {
    if (tick >= TICKS.length - 1) return
    timer = setTimeout(() => {
      tick += 1
      send(TaskRowsMessage.Ticked() as never)
      next()
    }, TICKS[tick])
  }
  next()
  return () => {
    if (timer !== undefined) clearTimeout(timer)
  }
})

const SpinnerRing = <M>(h: Html.H<M>, options: { readonly active?: boolean | undefined; readonly children?: Child }) => {
  const size = 24
  const stroke = 2
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return h.span
    .attr("class", "relative inline-flex shrink-0 items-center justify-center")
    .style({ width: `${size}px`, height: `${size}px` })
    .children(
      rawSvg(
        h,
        { width: String(size), height: String(size), class: cn("absolute inset-0", options.active && "animate-spin"), "aria-hidden": "true" },
        shape(h, "circle", {
          cx: String(size / 2),
          cy: String(size / 2),
          r: String(r),
          fill: "none",
          stroke: "var(--border)",
          "stroke-width": String(stroke)
        }),
        options.active
          ? shape(h, "circle", {
            cx: String(size / 2),
            cy: String(size / 2),
            r: String(r),
            fill: "none",
            stroke: "var(--muted-foreground)",
            "stroke-width": String(stroke),
            "stroke-linecap": "round",
            "stroke-dasharray": `${c * 0.28} ${c * 0.72}`
          })
          : null
      ),
      h.span
        .attr("class", "relative text-[0.6563rem] font-semibold tabular-nums text-foreground")
        .children(options.children ?? null)
    )
}

const Badge = <M>(h: Html.H<M>, tone: "fail" | "ok", children: Child) =>
  h.span
    .attr(
      "class",
      cn(
        "flex size-[1.375rem] shrink-0 items-center justify-center rounded-full",
        tone === "fail" ? "bg-destructive text-background" : "bg-primary text-primary-foreground"
      )
    )
    .style({ animation: "bui-pop-in 300ms cubic-bezier(0.23,1,0.32,1) both" })
    .children(children)

const XIcon = <M>(h: Html.H<M>) =>
  rawSvg(
    h,
    { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "3.5", "stroke-linecap": "round", "aria-hidden": "true" },
    shape(h, "path", { d: "M18 6L6 18M6 6l12 12" })
  )
const CheckIcon = <M>(h: Html.H<M>) =>
  rawSvg(
    h,
    { width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "3.5", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
    shape(h, "path", { d: "M20 6L9 17l-5-5" })
  )
const RetryIcon = <M>(h: Html.H<M>) =>
  rawSvg(
    h,
    { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "3", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
    shape(h, "path", { d: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" })
  )

const StatusPill = <M>(h: Html.H<M>, tone: "ok" | "fail", spin: boolean, children: Child) =>
  h.span
    .attr(
      "class",
      cn(
        "inline-flex h-[1.375rem] items-center gap-1.5 rounded-full px-2 text-[0.7188rem] font-medium",
        tone === "ok" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
      )
    )
    .style({ animation: "bui-fade-in 200ms ease-out both" })
    .children(children, spin ? h.span.key("spin").attr("class", "flex animate-spin").children(RetryIcon(h)) : null)

interface RowSpec {
  readonly key: string
  readonly badge: Child
  readonly label: string
  readonly amount: string
  readonly pill: Child
  readonly details: ReadonlyArray<{ readonly label: string; readonly meta: string }>
}

export const TaskRowsComponent = Html.component({
  name: "TaskRows",
  props: Schema.Struct({
    variant: Schema.Literals(["Capsules", "List"]),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ tick: Schema.Number, manualOpen: Schema.Record(Schema.String, Schema.Boolean) }),
  message: TaskRowsMessage
}).make({
  init: () => ({ tick: 0, manualOpen: {} }),
  update: {
    Ticked: ($) => $.evolve({ tick: $.model.tick + 1 }),
    Toggled: ($, { key, open }) => $.evolve({ manualOpen: { ...$.model.manualOpen, [key]: open } })
  },
  view: (h, model) => {
    const { variant, className } = h.props
    const { tick, manualOpen } = model
    const row2: "pending" | "failed" | "done" = tick < 3 ? "pending" : tick === 3 ? "failed" : "done"

    const rows: ReadonlyArray<RowSpec> = [
      {
        key: "verify",
        badge: Badge(h, "ok", CheckIcon(h)),
        label: "Verified vendor records",
        amount: "12 suppliers",
        pill: StatusPill(h, "ok", false, "Completed"),
        details: [
          { label: "Matched tax and contact IDs", meta: "12/12" },
          { label: "Flagged stale records", meta: "0" }
        ]
      },
      {
        key: "index",
        badge: SpinnerRing(h, { active: true, children: "2" }),
        label: "Build reorder task list",
        amount: "7 SKUs",
        pill: null,
        details: [
          { label: "Reading POS export", meta: "3 files" },
          { label: "Scoring stockout risk", meta: "68%" }
        ]
      },
      {
        key: "draft",
        badge: row2 === "pending"
          ? SpinnerRing(h, { children: "3" })
          : row2 === "failed"
          ? Badge(h, "fail", XIcon(h))
          : Badge(h, "ok", CheckIcon(h)),
        label: "Draft supplier emails",
        amount: "2 messages",
        pill: row2 === "failed"
          ? StatusPill(h, "fail", true, "Failed")
          : row2 === "done"
          ? StatusPill(h, "ok", false, "Completed")
          : null,
        details: [
          { label: "Cone supplier follow-up", meta: "draft" },
          { label: "Pistachio reorder note", meta: "draft" }
        ]
      }
    ]

    const list = variant === "List"
    return h.div
      .attr(
        "class",
        cn(
          "flex w-full max-w-[27.5rem] flex-col",
          list ? "gap-0 self-start overflow-hidden rounded-xl border border-border bg-card shadow-sm" : "min-h-[12.25rem] gap-2",
          className
        )
      )
      .onMount(Clock({}))
      .children(
        rows.map((row, i) => {
          const open = manualOpen[row.key] ?? (row.key === "index" && tick === 2)
          return h.div
            .key(row.key)
            .attr(
              "class",
              cn(
                "self-stretch overflow-hidden transition-[border-radius] duration-slow",
                list ? "border-b border-border last:border-0" : "border border-border bg-card shadow-sm"
              )
            )
            .style({
              borderRadius: list ? "0px" : open ? "14px" : "22px",
              animation: `bui-fade-up 450ms cubic-bezier(0.23,1,0.32,1) ${i * 80}ms both`
            })
            .children(
              h.button
                .attr("type", "button")
                .attr("aria-expanded", open ? "true" : "false")
                .on("click", TaskRowsMessage.Toggled({ key: row.key, open: !open }))
                .attr(
                  "class",
                  "flex h-11 w-full items-center gap-2.5 px-2.5 text-left transition-colors duration-fast hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )
                .children(
                  h.span.attr("class", "flex size-6 shrink-0 items-center justify-center").children(row.badge),
                  h.span
                    .attr("class", "min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-foreground")
                    .children(row.label),
                  h.span.attr("class", "text-[0.7813rem] text-foreground/70 tabular-nums").children(row.amount),
                  row.pill,
                  h.span
                    .attr("aria-hidden", "true")
                    .attr("class", "-ml-2 flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground")
                    .children(
                      rawSvg(
                        h,
                        {
                          width: "15",
                          height: "15",
                          viewBox: "0 0 24 24",
                          fill: "none",
                          stroke: "currentColor",
                          "stroke-width": "2.2",
                          "stroke-linecap": "round",
                          "stroke-linejoin": "round",
                          class: "transition-transform duration-slow"
                        },
                        shape(h, "path", { d: "M6 9l6 6 6-6" })
                      ).style({ transform: open ? "rotate(180deg)" : "rotate(0)" })
                    )
                ),
              h.div
                .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
                .style({
                  gridTemplateRows: open ? "1fr" : "0fr",
                  opacity: open ? "1" : "0",
                  transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)"
                })
                .children(
                  h.div.attr("class", "overflow-hidden").children(
                    h.div.attr("class", "mb-2.5 grid grid-cols-[1.5rem_1fr] gap-2.5 px-2.5").children(
                      h.span.attr("aria-hidden", "true").attr("class", "mx-auto h-full w-px bg-border"),
                      h.div.attr("class", "flex flex-col gap-1.5").children(
                        row.details.map((d, j) => {
                          const line = h.div.key(d.label).attr("class", "flex items-center justify-between")
                          return (open
                            ? line.style({ animation: `bui-fade-up 300ms cubic-bezier(0.23,1,0.32,1) ${120 + j * 100}ms both` })
                            : line).children(
                              h.span.attr("class", "text-[0.75rem] text-foreground/70").children(d.label),
                              h.span.attr("class", "font-mono text-[0.7188rem] text-muted-foreground tabular-nums").children(d.meta)
                            )
                        })
                      )
                    )
                  )
                )
            )
        }),
        // The original ends with an inline `<style>`; as the last child it also keeps
        // `last:border-0` off the last row of the List variant, so the element stays.
        h.el("style").children(KEYFRAMES)
      )
  }
})

export interface TaskRowsOptions {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
  /** "Capsules" (default) renders floating rows; "List" renders one card. */
  readonly variant?: "Capsules" | "List" | undefined
  readonly className?: string | undefined
}

const TaskRows = <M>(h: Html.H<M>, options: TaskRowsOptions = {}) =>
  TaskRowsComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      variant: options.variant ?? "Capsules",
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

// Standalone parts kept for the showcase bundle contract.
export interface TaskRowOptions {
  readonly title: string
  readonly index?: number | undefined
  readonly meta?: string | undefined
  readonly status?: "pending" | "running" | "completed" | "failed" | undefined
  readonly className?: string | undefined
  /** Sub rows under the title; built by the caller with its own `h`. */
  readonly children?: Child
}

const TaskRow = <M>(h: Html.H<M>, options: TaskRowOptions) => {
  const { title, index, meta, status = "pending", className, children } = options
  const indexText = index === undefined ? null : String(index)
  return h.div.attr("class", cn("flex flex-col gap-1.5 rounded-xl border border-border bg-card px-3 py-2.5", className)).children(
    h.div.attr("class", "flex items-center gap-2").children(
      status === "running"
        ? SpinnerRing(h, { active: true, children: indexText })
        : status === "completed"
        ? Badge(h, "ok", CheckIcon(h))
        : status === "failed"
        ? Badge(h, "fail", XIcon(h))
        : SpinnerRing(h, { children: indexText }),
      h.span.attr("class", "min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-foreground").children(title),
      meta ? h.span.attr("class", "shrink-0 text-[0.7813rem] text-foreground/70 tabular-nums").children(meta) : null,
      status === "completed" ? StatusPill(h, "ok", false, "Completed") : null,
      status === "failed" ? StatusPill(h, "fail", false, "Failed") : null
    ),
    children ? h.div.attr("class", "flex flex-col gap-1 pl-8").children(children) : null
  )
}

const TaskSubRow = <M>(
  h: Html.H<M>,
  options: { readonly title: string; readonly meta?: string | undefined; readonly className?: string | undefined }
) =>
  h.div
    .attr("class", cn("flex items-center justify-between gap-2 text-[0.75rem] text-foreground/70", options.className))
    .children(
      h.span.attr("class", "min-w-0 flex-1 truncate").children(options.title),
      options.meta
        ? h.span.attr("class", "shrink-0 font-mono text-[0.7188rem] text-muted-foreground tabular-nums").children(options.meta)
        : null
    )

export { TaskRows, TaskRow, TaskSubRow }

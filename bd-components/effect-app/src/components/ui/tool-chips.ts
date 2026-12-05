import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_IN, FADE_UP, installCss, POP_IN, rawSvg, shape } from "./_ai-shared.ts"

// ToolChips: an agent run as compact rows: tool calls with inline chips, then
// file-diff chips summarizing the edits. Hover a row to reveal its chevron;
// every row expands to show what the tool actually did.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// Usage:
//   ToolChips(h, { key: "run" })
//   ToolChips(h, { key: "run", summary: "2 tool calls", rows: [...], diffs: [...] })
//
// The rows arrive one per STEP_MS from mount (a mount on the root keeps the
// clock); the diff chips follow once every row is in.

installCss("bui-tool-chips-keyframes", [FADE_IN, FADE_UP, POP_IN].join("\n"))

const STEP_MS = 700

type Child = any

const strokeGroup = { fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }

/** The inside of a row's icon: `think`, `write`, `run` or `read`. */
const iconNode = <M>(h: Html.H<M>, name: string) => {
  switch (name) {
    case "think":
      return shape(h, "path", { d: "M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" })
    case "write":
      return shape(h, "g", strokeGroup, shape(h, "path", { d: "M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" }))
    case "read":
      return shape(
        h,
        "g",
        strokeGroup,
        shape(h, "path", { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" }),
        shape(h, "path", { d: "M14 2v6h6" })
      )
    default:
      return shape(h, "g", strokeGroup, shape(h, "path", { d: "M4 17l6-5-6-5M12 19h8" }))
  }
}

export interface ToolDetailLine {
  readonly text: string
  readonly tone?: "add" | undefined
}

export interface ToolRow {
  readonly icon: string
  readonly label: string
  readonly chip: string
  readonly mono?: boolean | undefined
  readonly detailMono?: boolean | undefined
  readonly detail: ReadonlyArray<ToolDetailLine>
}

export interface ToolDiff {
  readonly file: string
  readonly add: number
  readonly del: number
}

const DEFAULT_ROWS: ReadonlyArray<ToolRow> = [
  {
    icon: "think",
    label: "Thinking",
    chip: "Planning the churn schedule",
    detail: [
      { text: "Weekend demand carries pistachio, so it churns first." },
      { text: "Batch capacity leaves two evening freezer windows." }
    ]
  },
  {
    icon: "write",
    label: "Write 204 lines",
    chip: "ChurnSchedule.tsx",
    mono: true,
    detailMono: true,
    detail: [
      { text: "+ const windows = slots.filter((s) => s.temp <= -12)", tone: "add" },
      { text: "+ return schedule(windows, { hero: \"pistachio\" })", tone: "add" }
    ]
  },
  {
    icon: "run",
    label: "Rebuild and verify",
    chip: "npm run freeze",
    mono: true,
    detailMono: true,
    detail: [{ text: "✓ built in 1.2s" }, { text: "✓ 34 checks passed" }]
  },
  {
    icon: "read",
    label: "Read image",
    chip: "flavor-chart.png",
    mono: true,
    detail: [
      { text: "1280 x 720, line chart, three summers." },
      { text: "Mint chip trends up 12% through July." }
    ]
  }
]

const DEFAULT_DIFFS: ReadonlyArray<ToolDiff> = [
  { file: "flavors.css", add: 13, del: 0 },
  { file: "ChurnSchedule.tsx", add: 74, del: 41 },
  { file: "menu.ts", add: 8, del: 2 }
]

const ToolChipsMessage = UiSchema.TaggedEnum({
  Stepped: {},
  Toggled: {},
  RowToggled: { label: Schema.String }
})

// The step counter: one tick per STEP_MS until every row and the diffs are in. A
// change of `total` goes on from the current step.
const Clock = behavior(
  "ToolChipsClock",
  { total: Schema.Number },
  ({ args, send }) => {
    let total = args.total
    let step = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      if (timer !== undefined || step >= total) return
      timer = setTimeout(() => {
        timer = undefined
        step += 1
        send(ToolChipsMessage.Stepped() as never)
        schedule()
      }, STEP_MS)
    }
    schedule()
    return Object.assign(
      () => {
        if (timer !== undefined) clearTimeout(timer)
      },
      {
        update: (next: { readonly total: number }) => {
          total = next.total
          schedule()
        }
      }
    )
  },
  { restart: "update" }
)

export const ToolChipsComponent = Html.component({
  name: "ToolChips",
  props: Schema.Struct({
    summary: Schema.String,
    rows: Schema.Any,
    diffs: Schema.Any,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ step: Schema.Number, open: Schema.Boolean, openRows: Schema.Array(Schema.String) }),
  message: ToolChipsMessage
}).make({
  init: () => ({ step: 0, open: true, openRows: [] }),
  update: {
    Stepped: ($) => $.evolve({ step: $.model.step + 1 }),
    Toggled: ($) => $.evolve({ open: !$.model.open }),
    RowToggled: ($, { label }) =>
      $.evolve({
        openRows: $.model.openRows.includes(label)
          ? $.model.openRows.filter((l) => l !== label)
          : [...$.model.openRows, label]
      })
  },
  view: (h, model) => {
    const { summary, className } = h.props
    const rows = h.props.rows as ReadonlyArray<ToolRow>
    const diffs = h.props.diffs as ReadonlyArray<ToolDiff>
    const { step, open, openRows } = model
    const total = rows.length + 1

    return h.div
      .attr("class", cn("min-h-[12.5rem] w-full max-w-[20rem] pb-1", className))
      .onMount(Clock({ total }))
      .children(
        h.button
          .attr("type", "button")
          .attr("aria-expanded", open ? "true" : "false")
          .on("click", ToolChipsMessage.Toggled())
          .attr(
            "class",
            "-mx-1.5 flex w-fit items-center gap-1.5 rounded-md px-1.5 py-1 text-[0.7813rem] text-foreground/70 transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )
          .children(
            rawSvg(
              h,
              {
                width: "12",
                height: "12",
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "2.2",
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                class: "transition-transform duration-base",
                "aria-hidden": "true"
              },
              shape(h, "path", { d: "M6 9l6 6 6-6" })
            ).style({ transform: open ? "rotate(0deg)" : "rotate(-90deg)" }),
            h.span.attr("class", "tabular-nums").children(summary)
          ),
        h.div
          .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
          .style({ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? "1" : "0" })
          .children(
            h.div.attr("class", "-mx-1 overflow-hidden px-1.5 pb-1").children(
              h.div.attr("class", "mt-1.5 flex flex-col gap-1").children(
                rows.slice(0, step).map((row) => {
                  const rowOpen = openRows.includes(row.label)
                  return h.div
                    .key(row.label)
                    .style({ animation: "bui-fade-up 300ms cubic-bezier(0.23,1,0.32,1) both" })
                    .children(
                      h.button
                        .attr("type", "button")
                        .attr("aria-expanded", rowOpen ? "true" : "false")
                        .on("click", ToolChipsMessage.RowToggled({ label: row.label }))
                        .attr(
                          "class",
                          "group/row -mx-[0.1875rem] flex h-7 w-[calc(100%+0.375rem)] min-w-0 items-center gap-2 rounded-md px-[0.1875rem] text-left transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        )
                        .children(
                          h.span.attr("class", "relative flex size-4 shrink-0 items-center justify-center text-muted-foreground").children(
                            rawSvg(
                              h,
                              {
                                width: "13",
                                height: "13",
                                viewBox: "0 0 24 24",
                                fill: row.icon === "think" ? "currentColor" : "none",
                                stroke: "currentColor",
                                class: cn("transition-opacity duration-fast group-hover/row:opacity-0", rowOpen && "opacity-0"),
                                "aria-hidden": "true"
                              },
                              iconNode(h, row.icon)
                            ),
                            rawSvg(
                              h,
                              {
                                width: "12",
                                height: "12",
                                viewBox: "0 0 24 24",
                                fill: "none",
                                stroke: "currentColor",
                                "stroke-width": "2.2",
                                "stroke-linecap": "round",
                                "stroke-linejoin": "round",
                                class: cn(
                                  "absolute transition-[opacity,transform] duration-fast group-hover/row:opacity-100",
                                  rowOpen ? "opacity-100" : "opacity-0"
                                ),
                                "aria-hidden": "true"
                              },
                              shape(h, "path", { d: "M6 9l6 6 6-6" })
                            ).style({ transform: rowOpen ? "rotate(0deg)" : "rotate(-90deg)" })
                          ),
                          h.span.attr("class", "shrink-0 text-[0.7813rem] font-medium text-foreground").children(row.label),
                          h.span
                            .attr(
                              "class",
                              cn(
                                "inline-flex h-[1.375rem] min-w-0 flex-1 items-center truncate rounded-md border border-border bg-muted px-1.5 text-[0.7188rem] text-foreground/70 transition-colors duration-fast hover:bg-accent",
                                row.mono && "font-mono"
                              )
                            )
                            .children(row.chip)
                        ),
                      h.div
                        .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
                        .style({
                          gridTemplateRows: rowOpen ? "1fr" : "0fr",
                          opacity: rowOpen ? "1" : "0",
                          transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)"
                        })
                        .children(
                          h.div.attr("class", "min-h-0 overflow-hidden").children(
                            h.div
                              .attr("class", "mt-0.5 mb-1 ml-2 flex flex-col gap-0.5 border-l border-border py-0.5 pl-3.5")
                              .children(
                                row.detail.map((line) =>
                                  h.span
                                    .key(line.text)
                                    .attr(
                                      "class",
                                      cn(
                                        "truncate text-[0.7188rem] leading-[1.6]",
                                        row.detailMono && "font-mono",
                                        line.tone === "add" ? "text-[color:var(--chart-2)]" : "text-foreground/70"
                                      )
                                    )
                                    .children(line.text)
                                )
                              )
                          )
                        )
                    )
                })
              ),
              step >= total && diffs.length > 0
                ? h.div
                  .key("diffs")
                  .attr("class", "mt-2.5 flex max-w-full flex-wrap gap-1.5 border-t border-border pt-2.5")
                  .children(
                    diffs.map((d, i) =>
                      h.span
                        .key(d.file)
                        .attr(
                          "class",
                          "inline-flex h-7 max-w-full cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2 font-mono text-[0.7188rem] text-foreground shadow-sm transition-colors duration-fast hover:bg-accent"
                        )
                        .style({ animation: `bui-pop-in 250ms cubic-bezier(0.23,1,0.32,1) ${i * 80}ms both` })
                        .children(
                          h.span.attr("class", "min-w-0 truncate").children(d.file),
                          h.span.attr("class", "shrink-0 text-[color:var(--chart-2)] tabular-nums").children(`+${d.add}`),
                          d.del > 0 ? h.span.attr("class", "shrink-0 text-destructive tabular-nums").children(`-${d.del}`) : null
                        )
                    ),
                    h.button
                      .key("more")
                      .attr("type", "button")
                      .attr(
                        "class",
                        "inline-flex h-7 items-center rounded-md px-1.5 font-mono text-[0.7188rem] text-muted-foreground underline decoration-transparent underline-offset-2 transition-colors duration-fast hover:text-foreground hover:decoration-current"
                      )
                      .style({ animation: `bui-fade-in 300ms ease-out ${diffs.length * 80}ms both` })
                      .children("+2 more")
                  )
                : null
            )
          )
      )
  }
})

export interface ToolChipsOptions {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
  readonly summary?: string | undefined
  readonly rows?: ReadonlyArray<ToolRow> | undefined
  readonly diffs?: ReadonlyArray<ToolDiff> | undefined
  readonly className?: string | undefined
}

const ToolChips = <M>(h: Html.H<M>, options: ToolChipsOptions = {}) =>
  ToolChipsComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      summary: options.summary ?? "4 tool calls, 2 messages",
      rows: options.rows ?? DEFAULT_ROWS,
      diffs: options.diffs ?? DEFAULT_DIFFS,
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

// Standalone chip kept for the showcase bundle contract.
export interface ToolChipOptions {
  readonly label: string
  readonly kind?: "call" | "edit" | "read" | undefined
  readonly meta?: string | undefined
  readonly status?: "running" | "done" | "failed" | undefined
  readonly className?: string | undefined
}

const ToolChip = <M>(h: Html.H<M>, options: ToolChipOptions) => {
  const { label, kind = "call", meta, status, className } = options
  return h.span
    .attr(
      "class",
      cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 font-mono text-[0.6875rem] text-foreground",
        status === "failed" && "border-destructive/40 text-destructive",
        className
      )
    )
    .attr("data-status", status)
    .children(
      h.span
        .attr(
          "class",
          cn("text-muted-foreground", status === "running" && "animate-pulse text-primary", status === "failed" && "text-destructive")
        )
        .children(
          rawSvg(
            h,
            { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "aria-hidden": "true" },
            iconNode(h, kind === "edit" ? "write" : kind === "read" ? "read" : "run")
          )
        ),
      label,
      meta ? h.span.attr("class", "text-muted-foreground").children(meta) : null
    )
}

export { ToolChips, ToolChip }

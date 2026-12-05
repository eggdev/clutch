import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, FADE_IN, FADE_UP, installCss, rawSvg, shape, SHIMMER_TEXT } from "./_ai-shared.ts"

// ThinkingTrace: expandable agent trace with staged playback, four variants:
//   Steps      step list with spinner then muted checks
//   Reasoning  prose reasoning that expands, then settles
//   Search     web-search trace: query plus sources read
//   Coding     tool trace: files read, edits, commands
// The trace runs once, settles, and remains expandable.
// Ported from Beautiful UI: https://beautiful-ui-five.vercel.app/
//
// Usage:
//   ThinkingTrace(h, { key: "steps", variant: "Steps" })
//   ThinkingTrace(h, { key: "search", variant: "Search" })
//
// The playback is the original's: STAGES[s] ms after stage s comes stage s + 1,
// a mount on the root keeps the clock from the moment the trace mounts.

installCss("bui-thinking-trace-keyframes", [SHIMMER_TEXT, FADE_IN, FADE_UP].join("\n"))

const STAGES = [800, 600, 1800, 2600, 1600]

export interface TraceRow {
  readonly primary: string
  readonly secondary?: string | undefined
  readonly mono?: boolean | undefined
  readonly add?: number | undefined
  readonly del?: number | undefined
  readonly href?: string | undefined
}

export interface TraceVariant {
  readonly active: string
  readonly done: string
  readonly rows: ReadonlyArray<TraceRow>
  readonly query?: string | undefined
}

export type ThinkingTraceVariant = "Steps" | "Reasoning" | "Search" | "Coding"

const VARIANTS: Record<ThinkingTraceVariant, TraceVariant> = {
  Steps: {
    active: "Thinking",
    done: "Thought for 4 seconds",
    rows: [
      { primary: "Reading flavor briefs" },
      { primary: "Scanning supplier lists" },
      { primary: "Comparing tasting notes", secondary: "6 flavors" },
      { primary: "Writing the scoop report" }
    ]
  },
  Reasoning: {
    active: "Thinking",
    done: "Thought for 4 seconds",
    rows: [
      { primary: "Summer demand spikes for stone-fruit flavors: peach and apricot lead." },
      { primary: "I should check cone inventory before promoting a waffle-bowl special." }
    ]
  },
  Search: {
    active: "Searching the web",
    done: "Searched the web",
    query: "best waffle cone supplier",
    rows: [
      { primary: "Joy Cone", secondary: "joycone.com", href: "https://joycone.com/" },
      { primary: "WebstaurantStore", secondary: "webstaurantstore.com", href: "https://www.webstaurantstore.com/" },
      { primary: "The Konery", secondary: "thekonery.com", href: "https://www.thekonery.com/" }
    ]
  },
  Coding: {
    active: "Running tools",
    done: "Ran 3 tools",
    rows: [
      { primary: "Read", secondary: "flavors.ts", mono: true },
      { primary: "Edit", secondary: "ChurnSchedule.tsx", mono: true, add: 74, del: 41 },
      { primary: "Run", secondary: "npm run freeze", mono: true }
    ]
  }
}

const SourceDot = <M>(h: Html.H<M>, index: number) => {
  const tones = ["bg-primary", "bg-muted-foreground", "bg-foreground"]
  return h.span
    .attr("class", cn("flex size-3.5 shrink-0 items-center justify-center rounded-full text-background", tones[index % 3]))
    .children(
      rawSvg(
        h,
        { width: "9", height: "9", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.5", "aria-hidden": "true" },
        shape(h, "circle", { cx: "12", cy: "12", r: "9" }),
        shape(h, "path", { d: "M3.5 12h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" })
      )
    )
}

const checkIcon = <M>(h: Html.H<M>) =>
  rawSvg(
    h,
    {
      width: "14",
      height: "14",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      class: "shrink-0 text-muted-foreground",
      "aria-hidden": "true"
    },
    shape(h, "path", { d: "M20 6L9 17l-5-5" })
  )

const ThinkingTraceMessage = UiSchema.TaggedEnum({
  Staged: {},
  Toggled: {},
  ToolPicked: { primary: Schema.String }
})

const Clock = behavior("ThinkingTraceClock", {}, ({ send }) => {
  let stage = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const next = () => {
    if (stage >= STAGES.length - 1) return
    timer = setTimeout(() => {
      stage += 1
      send(ThinkingTraceMessage.Staged() as never)
      next()
    }, STAGES[stage])
  }
  next()
  return () => {
    if (timer !== undefined) clearTimeout(timer)
  }
})

const isAutoExpanded = (stage: number) => stage >= 1 && stage < 4

export const ThinkingTraceComponent = Html.component({
  name: "ThinkingTrace",
  props: Schema.Struct({
    variant: Schema.Literals(["Steps", "Reasoning", "Search", "Coding"]),
    data: Schema.optional(Schema.Any),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    stage: Schema.Number,
    manualExpanded: Schema.NullOr(Schema.Boolean),
    selectedTool: Schema.NullOr(Schema.String)
  }),
  message: ThinkingTraceMessage
}).make({
  init: () => ({ stage: 0, manualExpanded: null, selectedTool: null }),
  update: {
    Staged: ($) => $.evolve({ stage: $.model.stage + 1 }),
    Toggled: ($) =>
      $.evolve({ manualExpanded: !($.model.manualExpanded ?? isAutoExpanded($.model.stage)) }),
    ToolPicked: ($, { primary }) => $.evolve({ selectedTool: $.model.selectedTool === primary ? null : primary })
  },
  view: (h, model) => {
    const { variant, className } = h.props
    const { stage, manualExpanded, selectedTool } = model
    const v = (h.props.data as TraceVariant | undefined) ?? VARIANTS[variant] ?? VARIANTS.Steps
    const autoExpanded = isAutoExpanded(stage)
    const expanded = manualExpanded ?? autoExpanded
    const working = stage < 3
    const visible = stage < 2 ? 0 : stage === 2 ? Math.min(2, v.rows.length) : v.rows.length

    return h.div
      .attr("class", cn("flex min-h-[7.5rem] w-full max-w-[23.75rem] flex-col", className))
      .onMount(Clock({}))
      .children(
        h.button
          .attr("type", "button")
          .attr("aria-expanded", expanded ? "true" : "false")
          .on("click", ThinkingTraceMessage.Toggled())
          .attr(
            "class",
            "-mx-1.5 flex w-fit items-center gap-2 rounded-md px-1.5 py-1 transition-colors duration-fast hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )
          .children(
            rawSvg(
              h,
              {
                width: "16",
                height: "16",
                viewBox: "0 0 24 24",
                fill: "currentColor",
                class: working ? "text-foreground/70" : "text-muted-foreground",
                "aria-hidden": "true"
              },
              shape(h, "path", { d: "M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" })
            ),
            working
              ? h.span
                .key("working")
                .attr("class", "bg-clip-text text-[0.8125rem] font-medium whitespace-nowrap text-transparent")
                .style({
                  backgroundImage: "linear-gradient(90deg, var(--muted-foreground) 35%, var(--foreground) 50%, var(--muted-foreground) 65%)",
                  backgroundSize: "200% 100%",
                  animation: "bui-shimmer-text 1.4s linear infinite"
                })
                .children(v.active)
              : h.span
                .key("done")
                .attr("class", "text-[0.8125rem] font-medium whitespace-nowrap text-foreground/70")
                .style({ animation: "bui-fade-in 350ms ease-out both" })
                .children(v.done),
            rawSvg(
              h,
              {
                width: "14",
                height: "14",
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "2.2",
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                class: "text-muted-foreground transition-transform duration-slow",
                "aria-hidden": "true"
              },
              shape(h, "path", { d: "M6 9l6 6 6-6" })
            ).style({ transform: expanded ? "rotate(180deg)" : "rotate(0)" })
          ),
        h.div
          .attr("class", "grid transition-[grid-template-rows,opacity] duration-slow")
          .style({
            gridTemplateRows: expanded ? "1fr" : "0fr",
            opacity: expanded ? "1" : "0",
            transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)"
          })
          .children(
            h.div.attr("class", "overflow-hidden").children(
              h.div.attr("class", "relative mt-1 ml-[0.3125rem] border-l border-border pl-4").children(
                h.div.attr("class", "flex flex-col gap-1 py-1").children(
                  v.query
                    ? (() => {
                      const line = h.div.key("query").attr("class", "flex h-6 items-center gap-2 px-1.5")
                      return (expanded
                        ? line.style({ animation: "bui-fade-up 300ms cubic-bezier(0.23,1,0.32,1) both" })
                        : line).children(
                          rawSvg(
                            h,
                            {
                              width: "14",
                              height: "14",
                              viewBox: "0 0 24 24",
                              fill: "none",
                              stroke: "currentColor",
                              "stroke-width": "2",
                              "stroke-linecap": "round",
                              class: "shrink-0 text-muted-foreground",
                              "aria-hidden": "true"
                            },
                            shape(h, "circle", { cx: "11", cy: "11", r: "7" }),
                            shape(h, "path", { d: "M21 21l-4.3-4.3" })
                          ),
                          h.span.attr("class", "text-[0.7813rem] text-foreground/70").children(v.query)
                        )
                    })()
                    : null,
                  v.rows.slice(0, visible).map((row, i) => {
                    const content = [
                      variant === "Search" ? SourceDot(h, i).key("dot") : null,
                      variant === "Steps"
                        ? i < visible - 1 || !working
                          ? checkIcon(h).key("check")
                          : h.span
                            .key("spinner")
                            .attr("class", "size-3 shrink-0 animate-spin rounded-full border-[0.0938rem] border-border border-t-foreground/70")
                        : null,
                      h.span
                        .key("primary")
                        .attr(
                          "class",
                          cn(
                            "min-w-0 truncate text-[0.7813rem]",
                            variant === "Reasoning" ? "whitespace-normal leading-relaxed text-foreground/70" : "font-medium text-foreground"
                          )
                        )
                        .children(row.primary),
                      row.secondary
                        ? h.span
                          .key("secondary")
                          .attr("class", cn("shrink-0 text-[0.7188rem] text-muted-foreground", row.mono && "font-mono"))
                          .children(row.secondary)
                        : null,
                      row.add !== undefined
                        ? h.span.key("diff").attr("class", "shrink-0 font-mono text-[0.6875rem] tabular-nums").children(
                          h.span.attr("class", "text-[color:var(--chart-2)]").children(`+${row.add}`),
                          " ",
                          h.span.attr("class", "text-destructive").children(`-${row.del ?? ""}`)
                        )
                        : null
                    ]
                    const rowClass = "flex min-h-7 w-full items-center gap-2 rounded-[0.375rem] px-1.5 py-0.5 text-left"
                    const animation = { animation: `bui-fade-up 320ms cubic-bezier(0.23,1,0.32,1) ${i * 120}ms both` }

                    if (variant === "Search") {
                      return h.a
                        .key(row.primary)
                        .attr("href", row.href)
                        .attr("target", "_blank")
                        .attr("rel", "noreferrer")
                        .attr("class", cn(rowClass, "transition-colors duration-fast hover:bg-accent"))
                        .style(animation)
                        .children(content)
                    }
                    if (variant === "Coding") {
                      const isSelected = selectedTool === row.primary
                      return h.button
                        .key(row.primary)
                        .attr("type", "button")
                        .attr("aria-pressed", isSelected ? "true" : "false")
                        .on("click", ThinkingTraceMessage.ToolPicked({ primary: row.primary }))
                        .attr("class", cn(rowClass, "transition-colors duration-fast", isSelected ? "bg-muted" : "hover:bg-accent"))
                        .style(animation)
                        .children(content)
                    }
                    return h.div.key(row.primary).attr("class", rowClass).style(animation).children(content)
                  }),
                  variant === "Search" && stage >= 3
                    ? h.span
                      .key("more")
                      .attr("class", "text-[0.75rem] text-muted-foreground")
                      .style({ animation: "bui-fade-in 300ms ease-out both" })
                      .children("+7 more")
                    : null
                )
              )
            )
          )
      )
  }
})

export interface ThinkingTraceOptions {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
  readonly variant?: ThinkingTraceVariant | undefined
  /** Override the built-in demo rows. */
  readonly data?: TraceVariant | undefined
  readonly className?: string | undefined
}

const ThinkingTrace = <M>(h: Html.H<M>, options: ThinkingTraceOptions = {}) =>
  ThinkingTraceComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      variant: options.variant ?? "Steps",
      ...(options.data === undefined ? {} : { data: options.data }),
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

// Back-compat named export used by the showcase bundle: a single trace row is
// not part of the Beautiful UI source, so it renders a one-row Steps trace.
export interface ThinkingTraceItemOptions {
  readonly kind?: "step" | "reasoning" | "search" | "coding" | undefined
  readonly title: string
  readonly className?: string | undefined
  /** Trailing text. */
  readonly children?: unknown
}

const ThinkingTraceItem = <M>(h: Html.H<M>, options: ThinkingTraceItemOptions) =>
  h.div.attr("class", cn("flex items-center gap-2", options.className)).children(
    checkIcon(h),
    h.span.attr("class", "min-w-0 truncate text-[0.7813rem] font-medium text-foreground").children(options.title),
    options.children ? h.span.attr("class", "shrink-0 text-[0.7188rem] text-muted-foreground").children(options.children as any) : null
  )

export { ThinkingTrace, ThinkingTraceItem }

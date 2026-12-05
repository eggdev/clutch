import type { Html } from "effect/ui/html"

import { motionEl, Presence, presence } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { rawSvg, shape } from "./_ai-shared.ts"

// ThinkingSteps: chain-of-thought display with sequential animation.
// Ported from fluid-functionalism (mickadesign), simplified to drop the
// shape/icon-context dependencies. Use semantic tokens only.
//
// Usage:
//   ThinkingSteps(h, { className }).children(
//     ThinkingStep(h, { key: "a", status: "complete", title: "Reading project spec" }),
//     ThinkingStep(h, { key: "b", status: "active", title: "Generating component" }),
//     ThinkingStep(h, { key: "c", status: "pending", title: "Saving result" })
//   )

export type StepStatus = "complete" | "active" | "pending"

const EASE = [0.4, 0, 0.2, 1] as const

/** The list: `<div class="relative flex flex-col gap-3">`. The caller adds the steps with `.children(...)`. */
const ThinkingSteps = <M>(h: Html.H<M>, options: { readonly className?: string | undefined } = {}) =>
  h.div.attr("class", cn("relative flex flex-col gap-3", options.className))

const StatusDot = <M>(h: Html.H<M>, status: StepStatus) => {
  if (status === "complete") {
    return h.span.attr("class", "flex h-4 w-4 items-center justify-center rounded-full bg-foreground text-background").children(
      rawSvg(
        h,
        {
          width: "10",
          height: "10",
          viewBox: "0 0 12 12",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "aria-hidden": "true"
        },
        shape(h, "path", { d: "M2.5 6.5 L5 9 L9.5 3.5" })
      )
    )
  }
  if (status === "active") {
    return h.span.attr("class", "relative flex h-4 w-4 items-center justify-center").children(
      motionEl(h.span.attr("class", "absolute inset-0 rounded-full bg-foreground/20"), {
        // motion/react starts a keyframe animation with no `initial` from its first keyframe.
        initial: { scale: 1, opacity: 0.6 },
        animate: { scale: [1, 1.6, 1], opacity: [0.6, 0, 0.6] },
        transition: { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
      }),
      h.span.attr("class", "relative h-2 w-2 rounded-full bg-foreground")
    )
  }
  return h.span
    .attr("class", "flex h-4 w-4 items-center justify-center")
    .children(h.span.attr("class", "h-2 w-2 rounded-full border border-border bg-background"))
}

export interface ThinkingStepOptions {
  /** Tells two steps in one view apart. */
  readonly key?: string | undefined
  readonly status?: StepStatus | undefined
  readonly title: string
  /** Shown under the title once the step is not pending; built by the caller with its own `h`. */
  readonly description?: unknown
  /** When false, hides the vertical connector below this step. */
  readonly showConnector?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * One step. It fades in 4px from below on mount; the description grows in
 * and out as the status leaves and returns to `pending`.
 */
const ThinkingStep = <M>(h: Html.H<M>, options: ThinkingStepOptions) => {
  const { status = "pending", title, description, showConnector = true, className } = options
  const key = options.key ?? title
  const describe = description !== undefined && description !== null && description !== "" && description !== false
  const text = h.span.attr(
    "class",
    cn(
      "text-[0.8125rem] font-medium leading-5",
      status === "pending" && "text-muted-foreground",
      status === "active" && "text-foreground",
      status === "complete" && "text-foreground"
    )
  )
  const desc = Presence(h as any, {
    key: `${key}-description`,
    props: presence({
      present: describe && status !== "pending",
      initial: { opacity: 0, height: 0 },
      animate: { opacity: 1, height: "auto" },
      exit: { opacity: 0, height: 0 },
      transition: { duration: 0.16, ease: EASE },
      initialOnMount: false
    }),
    view: (p: any) =>
      p
        .element(h.div.attr("class", "overflow-hidden text-[0.75rem] leading-5 text-muted-foreground"))
        ?.children(describe ? (description as any) : "")
  })
  return motionEl(
    h.div
      .key(key)
      .attr("class", cn("relative flex gap-3", className))
      .attr("data-status", status),
    {
      initial: { opacity: 0, y: 4 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.24, ease: EASE }
    }
  ).children(
    h.div.attr("class", "relative flex flex-col items-center").children(
      StatusDot(h, status),
      showConnector
        ? h.span
          .attr("class", cn("mt-1 w-px flex-1 bg-border", status === "complete" && "bg-foreground/40"))
          .attr("aria-hidden", "true")
        : null
    ),
    h.div.attr("class", "flex flex-col gap-1 pb-3 -mt-0.5").children(text.children(title), desc as any)
  )
}

/**
 * A row of source chips. Each pops in (opacity and scale from 0.9) 40 ms after the
 * one before.
 */
const ThinkingStepSources = <M>(
  h: Html.H<M>,
  options: { readonly className?: string | undefined; readonly children: ReadonlyArray<unknown> }
) =>
  h.div.attr("class", cn("flex flex-wrap gap-1.5 pt-1", options.className)).children(
    options.children.map((child, i) =>
      motionEl(
        h.span
          .key(String(i))
          .attr(
            "class",
            "inline-flex items-center rounded-md border border-border bg-background px-2 py-0.5 text-[0.6875rem] text-muted-foreground"
          ),
        {
          initial: { opacity: 0, scale: 0.9 },
          animate: { opacity: 1, scale: 1 },
          transition: { duration: 0.16, delay: i * 0.04, ease: EASE }
        }
      ).children(child as any)
    )
  )

export { ThinkingSteps, ThinkingStep, ThinkingStepSources }

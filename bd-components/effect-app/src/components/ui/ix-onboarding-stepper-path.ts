import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import { OnboardingStepLabels } from "./ix-onboarding-stepper-labels"
import { getOnboardingStepState } from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

const LEVEL_PATH_HEIGHTS = [62, 24, 58, 18, 52]
const LEVEL_PATH_VIEWBOX_HEIGHT = 80

/** Renders a stable level path whose active stroke reveals from left to right. */
export function OnboardingPathIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  const points = steps.map((_, stepIndex) => ({
    x: steps.length > 1 ? 6 + (stepIndex * 88) / (steps.length - 1) : 50,
    y: LEVEL_PATH_HEIGHTS[stepIndex] ?? 50,
  }))
  const pointList = points.map(({ x, y }) => `${x},${y}`).join(" ")
  const progressEdge = points[index]?.x ?? 0

  return h.div.attr("data-progress-style", "path").children(
    h.div.class("relative h-20").children(
      h.svg
        .attrs({ viewBox: "0 0 100 80", preserveAspectRatio: "none" })
        .class("absolute inset-0 size-full")
        .children(
          h.polyline
            .attrs({ points: pointList, fill: "none", "vector-effect": "non-scaling-stroke", "stroke-width": "2" })
            .class("stroke-border"),
        ),
      h.svg
        .attr("data-level-path-progress", "")
        .attr("data-progress-edge", String(progressEdge))
        .attr("data-progress-clip", `inset(0 ${100 - progressEdge}% 0 0)`)
        .attrs({ viewBox: "0 0 100 80", preserveAspectRatio: "none" })
        .class("absolute inset-0 size-full")
        .onMount(
          motion({ initial: false, animate: { clipPath: `inset(0 ${100 - progressEdge}% 0 0)` }, transition }),
        )
        .children(
          h.polyline
            .attrs({
              points: pointList,
              fill: "none",
              "vector-effect": "non-scaling-stroke",
              "stroke-width": "3",
              "stroke-linecap": "round",
              "stroke-linejoin": "round",
            })
            .class("stroke-primary"),
        ),
      h.ol.class("absolute inset-0 list-none p-0").children(
        steps.map((step, stepIndex) => {
          const state = getOnboardingStepState(stepIndex, index)
          const point = points[stepIndex]
          return h.li
            .key(step.id)
            .attr("data-step-state", state)
            .class("absolute -translate-x-1/2 -translate-y-1/2")
            .style({
              left: `${point?.x ?? 50}%`,
              top: `${((point?.y ?? 50) / LEVEL_PATH_VIEWBOX_HEIGHT) * 100}%`,
            })
            .children(
              h.span
                .class(
                  `grid size-9 place-items-center rounded-full border-4 border-card text-xs font-semibold tabular-nums ${
                    state === "upcoming"
                      ? "bg-muted text-muted-foreground"
                      : state === "current"
                        ? "bg-primary text-primary-foreground ring-4 ring-primary/15"
                        : "bg-primary text-primary-foreground"
                  }`,
                )
                .onMount(
                  motion({ initial: false, animate: { scale: state === "current" ? 1.12 : 1 }, transition }),
                )
                .children(String(stepIndex + 1)),
            )
        }),
      ),
    ),
    OnboardingStepLabels(h, { steps, index, mode: labelMode }),
  )
}

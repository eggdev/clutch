import type { Html } from "effect/ui/html"

import { Check, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Steps / Stepper. Completed: bg-primary with a check. Active: ring-2
// ring-primary text-primary. Upcoming: bg-secondary text-muted-foreground.

export interface Step {
  readonly title: string
  readonly description?: string | undefined
}

export interface StepsOptions {
  readonly steps: ReadonlyArray<Step>
  readonly currentStep: number
  readonly orientation?: "horizontal" | "vertical" | undefined
  readonly className?: string | undefined
}

const Steps = <M>(h: Html.H<M>, options: StepsOptions) => {
  const { steps, currentStep, className } = options
  const orientation = options.orientation ?? "horizontal"
  const horizontal = orientation === "horizontal"
  return h.div
    .attr(
      "class",
      cn(
        "flex",
        horizontal ? "flex-row items-start gap-0" : "flex-col gap-0",
        className
      )
    )
    .children(
      steps.map((step, index) => {
        const isCompleted = index < currentStep
        const isActive = index === currentStep
        const isLast = index === steps.length - 1
        return h.div
          .key(String(index))
          .attr("class", cn("flex", horizontal ? "flex-col items-center flex-1" : "flex-row gap-3"))
          .children(
            h.div
              .attr(
                "class",
                cn("flex", horizontal ? "flex-col items-center" : "flex-row items-start gap-3")
              )
              .children(
                // Step indicator
                h.div
                  .attr(
                    "class",
                    cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium transition-colors",
                      isCompleted && "bg-primary text-primary-foreground",
                      isActive && "ring-2 ring-primary ring-offset-2 bg-background text-primary",
                      !isCompleted && !isActive && "bg-secondary text-muted-foreground"
                    )
                  )
                  .children(
                    isCompleted
                      ? Icon(h, Check, { className: "h-4 w-4" })
                      : h.span.children(`${index + 1}`)
                  ),
                // Connector line
                horizontal && !isLast
                  ? h.div.attr(
                      "class",
                      cn("mt-4 h-px w-full flex-1", isCompleted ? "bg-primary" : "bg-border")
                    )
                  : null
              ),
            // Step content
            h.div
              .attr("class", horizontal ? "mt-2 text-center" : "pb-6")
              .children(
                h.p
                  .attr("class", cn("text-sm font-medium", isActive ? "text-foreground" : "text-muted-foreground"))
                  .children(step.title),
                step.description === undefined
                  ? null
                  : h.p.attr("class", "mt-0.5 text-xs text-muted-foreground").children(step.description)
              ),
            // Vertical connector
            !horizontal && !isLast
              ? h.div.attr("class", cn("ml-4 h-6 w-px", isCompleted ? "bg-primary" : "bg-border"))
              : null
          )
      })
    )
}

export { Steps }

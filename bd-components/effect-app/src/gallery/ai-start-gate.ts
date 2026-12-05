/**
 * Gallery helper for demos of timed components. Every schedule runs from the
 * component's mount, so the demo shows a Start button and mounts its content on
 * click; the side-by-side check then compares both pages at the same moments
 * after the click. The React twin is `next-app/gallery-demos/ai-start-gate.ts`.
 */
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"

const GateMessage = UiSchema.TaggedEnum({ Started: {} })

export const gated = (name: string, view: (h: Html.H<any>) => any) =>
  Html.component({ name, model: Schema.Struct({ started: Schema.Boolean }), message: GateMessage }).make({
    init: () => ({ started: false }),
    update: { Started: ($) => $.evolve({ started: true }) },
    view: (h, model) =>
      model.started
        ? view(h as any)
        : Button(h as any, { variant: "outline", size: "sm" }).on("click", GateMessage.Started()).children("Start")
  })

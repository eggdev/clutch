/**
 * Gallery helpers. A demo module's default export is a component with no
 * props, mounted by `main.ts` at /gallery/<name>. For a demo with no state,
 * `stateless("ButtonDemo", (h) => ...)` builds that component.
 */
import { Schema } from "effect"
import { Html } from "effect/ui/html"

export const stateless = (name: string, view: (h: Html.H<never>) => any) =>
  Html.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => view(h as any)
  })

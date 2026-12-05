import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { Label } from "./label"

// Field: Label + control + optional description + optional error.
// Label text-sm font-medium, description and error text-xs; an error shows in
// text-destructive and turns the control's border destructive.

export interface FieldOptions {
  readonly label?: string | undefined
  /** `htmlFor`: the id of the control this field labels. */
  readonly htmlFor?: string | undefined
  readonly description?: string | undefined
  readonly error?: string | undefined
  readonly required?: boolean | undefined
  readonly optional?: boolean | undefined
  readonly className?: string | undefined
  /** Other attributes for the root `<div>`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  /** The control: an `Input(h)`, `Textarea(h)`, `NativeSelect(h, ...)`. */
  readonly children: unknown
}

const Field = <M>(h: Html.H<M>, options: FieldOptions) => {
  const hasError = Boolean(options.error)
  return h.div
    .attr("class", cn("flex flex-col gap-1.5", options.className))
    .attrs(options.attrs ?? {})
    .children(
      options.label
        ? h.div.attr("class", "flex items-center gap-1.5").children(
          Label(h, {
            ...(options.htmlFor === undefined ? {} : { htmlFor: options.htmlFor }),
            className: cn("text-sm font-medium leading-none text-foreground", hasError && "text-destructive")
          }).children(options.label),
          options.required
            ? h.span.attr("class", "text-destructive text-sm leading-none").attr("aria-hidden", "true").children("*")
            : null,
          options.optional && !options.required
            ? h.span.attr("class", "text-xs text-muted-foreground").children("(optional)")
            : null
        )
        : null,
      h.div
        .attr(
          "class",
          cn(
            hasError && [
              "[&_input]:border-destructive",
              "[&_input]:focus-visible:border-destructive",
              "[&_input]:focus-visible:shadow-[0_0_0_0.1875rem_hsl(var(--destructive)/0.12)]",
              "[&_textarea]:border-destructive",
              "[&_select]:border-destructive"
            ]
          )
        )
        .children(options.children as any),
      options.description && !hasError
        ? h.p.attr("class", "text-xs text-muted-foreground leading-relaxed").children(options.description)
        : null,
      hasError
        ? h.p.attr("class", "text-xs text-destructive leading-relaxed flex items-center gap-1").children(
          h.svg
            .attrs({
              xmlns: "http://www.w3.org/2000/svg",
              viewBox: "0 0 16 16",
              fill: "currentColor",
              class: "h-3 w-3 shrink-0",
              "aria-hidden": "true"
            })
            .children(
              h.path.attrs({
                "fill-rule": "evenodd",
                d: "M8 15A7 7 0 1 0 8 1a7 7 0 0 0 0 14Zm0-10a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 5Zm0 6.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z",
                "clip-rule": "evenodd"
              })
            ),
          options.error!
        )
        : null
    )
}

export { Field }

import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"

import { presence } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { PresenceDom } from "./_presence-dom"

// CheckboxGroup: a group wrapper for a contiguous set of checkboxes that
// merges their backgrounds so adjacent selected items read as one shape.
// The check and the merged background are drawn by `PresenceDom` (a headless
// `Presence` child that first returns nothing never renders again).
// Controlled: `value` is the selected values, `onValueChange` reports the next.

/**
 * What the original takes as a `ReactNode`: text, a number, an element or
 * node built from `h`, or an array of those. Falsy values draw nothing.
 */
export type CheckboxGroupContent<M> =
  | string
  | number
  | false
  | null
  | undefined
  | View.Content<M, any>
  | ReadonlyArray<CheckboxGroupContent<M>>

export interface CheckboxGroupOption<M = any> {
  readonly value: string
  readonly label: CheckboxGroupContent<M>
  readonly description?: CheckboxGroupContent<M>
  readonly disabled?: boolean | undefined
}

/** `ReactNode` to children: numbers as text, arrays flattened, `false`/`null`/`undefined`/`""` dropped. */
const flatten = <M>(content: CheckboxGroupContent<M>): Array<any> =>
  Array.isArray(content)
    ? content.flatMap((item) => flatten(item))
    : content === undefined || content === null || content === false || content === ""
    ? []
    : typeof content === "number"
    ? [String(content)]
    : [content]

export interface CheckboxGroupOptions<M> {
  /** Tells two groups in one view apart. */
  readonly key: string
  readonly options: ReadonlyArray<CheckboxGroupOption<M>>
  readonly value: ReadonlyArray<string>
  readonly onValueChange: (value: Array<string>) => M | undefined
  readonly orientation?: "vertical" | "horizontal" | undefined
  readonly name?: string | undefined
  readonly className?: string | undefined
  /** Other attributes for the root, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
}

/**
 * ```ts
 * CheckboxGroup(h, {
 *   key: "fruit", value: model.fruit, onValueChange: (value) => Message.ChangedFruit({ value }),
 *   options: [{ value: "apple", label: "Apple", description: "Crisp and sweet" }]
 * })
 * ```
 */
const CheckboxGroup = <M>(h: Html.H<M>, options: CheckboxGroupOptions<M>) => {
  const orientation = options.orientation ?? "vertical"
  const isSelected = (v: string) => options.value.includes(v)
  const toggle = (v: string) =>
    options.onValueChange(isSelected(v) ? options.value.filter((x) => x !== v) : [...options.value, v])
  const all = options.options
  return h.div
    .attr(
      "class",
      cn(
        "relative inline-flex overflow-hidden rounded-md border border-border bg-background",
        orientation === "vertical" ? "flex-col" : "flex-row",
        options.className
      )
    )
    .attrs({ role: "group", ...options.attrs })
    .children(
      ...all.map((opt, i) => {
        const selected = isSelected(opt.value)
        const prevSelected = i > 0 ? isSelected(all[i - 1]!.value) : false
        const nextSelected = i < all.length - 1 ? isSelected(all[i + 1]!.value) : false
        return h.label
          .attr(
            "class",
            cn(
              "focus-within:outline-none focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring",
              "relative flex cursor-pointer items-start gap-3 px-3 py-2.5 text-[0.8125rem] transition-colors",
              "hover:bg-accent/50",
              opt.disabled && "cursor-not-allowed opacity-50",
              orientation === "vertical" && i > 0 && "border-t border-border",
              orientation === "horizontal" && i > 0 && "border-l border-border"
            )
          )
          .key(opt.value)
          .onMount(
            PresenceDom({
              present: selected,
              spec: presence({
                present: selected,
                initial: { opacity: 0 },
                animate: { opacity: 1 },
                exit: { opacity: 0 },
                transition: { duration: 0.12 }
              }).spec,
              tag: "span",
              prepend: true,
              attrs: { "aria-hidden": "true" },
              className: cn(
                "absolute inset-0 bg-accent",
                orientation === "vertical" && prevSelected && "border-t-transparent",
                orientation === "vertical" && nextSelected && "border-b-transparent"
              )
            })
          )
          .children(
            h.span.attr("class", "relative z-10 flex items-center pt-0.5").children(
              h.span
                .attr(
                  "class",
                  cn(
                    "flex h-4 w-4 items-center justify-center rounded-sm border transition-colors",
                    selected ? "border-foreground bg-foreground text-background" : "border-border bg-background"
                  )
                )
                .onMount(
                  PresenceDom({
                    present: selected,
                    spec: presence({
                      present: selected,
                      initial: { opacity: 0 },
                      animate: { opacity: 1 },
                      exit: { opacity: 0 },
                      transition: { duration: 0.16 }
                    }).spec,
                    tag: "svg",
                    className: "",
                    attrs: {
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
                    html: '<path d="M2.5 6.5 L5 9 L9.5 3.5"></path>'
                  })
                )
            ),
            h.input
              .attrs({
                type: "checkbox",
                name: options.name,
                value: opt.value,
                class: "sr-only",
                ...(opt.disabled === true ? { disabled: "" } : {})
              })
              .checked(selected)
              .on("change", toggle(opt.value) as any),
            h.span.attr("class", "relative z-10 flex flex-col gap-0.5").children(
              h.span.attr("class", "font-medium text-foreground").children(...flatten(opt.label)),
              // `{opt.description && ...}`: a falsy description draws nothing.
              flatten(opt.description).length === 0
                ? null
                : h.span.attr("class", "text-[0.75rem] text-muted-foreground").children(...flatten(opt.description))
            )
          )
      })
    )
}

export { CheckboxGroup }

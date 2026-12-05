import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// NativeSelect: a native <select> styled to match the design system, with a
// custom chevron over `appearance-none`.

export interface NativeSelectOptions<M> {
  readonly error?: boolean | undefined
  readonly className?: string | undefined
  /** Controlled value. Without it the browser keeps the choice. */
  readonly value?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  /** Other attributes for the `<select>`, such as `id`, `name`, `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  /** The `<option>` elements, built with `h.option`. */
  readonly children: ReadonlyArray<unknown>
}

/**
 * ```ts
 * NativeSelect(h, { value: model.fruit, onChange: (v) => Message.Picked({ v }), children: [h.option.attr("value", "a").children("Apple")] })
 * ```
 */
const NativeSelect = <M>(h: Html.H<M>, options: NativeSelectOptions<M>) => {
  let select = h.select
    .attr(
      "class",
      cn(
        "flex h-10 w-full appearance-none items-center",
        "rounded-[0.625rem] border border-border bg-background",
        "pl-3 pr-9 py-2 text-sm text-foreground",
        "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
        "cursor-pointer",
        "transition duration-base ease-out",
        "hover:border-foreground/30",
        "focus:outline-none focus:border-foreground focus:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
        "disabled:cursor-not-allowed disabled:bg-secondary disabled:opacity-70",
        "[&>option]:bg-background [&>option]:text-foreground",
        options.error === true && [
          "border-destructive",
          "focus:border-destructive focus:shadow-[0_0_0_0.1875rem_hsl(var(--destructive)/0.12)]"
        ],
        options.className
      )
    )
    .attrs(options.attrs ?? {})
  if (options.disabled === true) select = select.attr("disabled", "") as typeof select
  if (options.value !== undefined) select = select.value(options.value) as typeof select
  const onChange = options.onChange
  if (onChange !== undefined) select = select.on("change", ({ value }: { value: string }) => onChange(value)) as typeof select
  return h.div.attr("class", "relative w-full").children(
    select.children(...(options.children as Array<any>)),
    // Custom chevron icon
    h.div
      .attr("class", "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground")
      .attr("aria-hidden", "true")
      .children(
        h.svg
          .attrs({
            xmlns: "http://www.w3.org/2000/svg",
            width: "16",
            height: "16",
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2",
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          })
          .children(h.path.attr("d", "m6 9 6 6 6-6"))
      )
  )
}

export { NativeSelect }

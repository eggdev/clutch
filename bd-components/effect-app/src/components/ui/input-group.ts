import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// InputGroup: input with prefix/suffix addons, visually merged inside one
// border. The addons share the same rounded container as the input.

export interface InputGroupOptions {
  /** Text or an icon for the leading addon. */
  readonly prefix?: unknown
  readonly suffix?: unknown
  readonly size?: "default" | "sm" | undefined
  readonly disabled?: boolean | undefined
  readonly error?: boolean | undefined
  readonly className?: string | undefined
  /** Other attributes for the root `<div>`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  /** The input, built with `Input(h)`. */
  readonly children: unknown
}

/**
 * ```ts
 * InputGroup(h, { prefix: "https://", suffix: ".com", children: Input(h).attr("placeholder", "mysite") })
 * ```
 */
const InputGroup = <M>(h: Html.H<M>, options: InputGroupOptions) => {
  const size = options.size ?? "default"
  const addon = (side: "r" | "l", content: unknown) =>
    h.div
      .attr(
        "class",
        cn(
          side === "r" ? "flex items-center justify-center border-r border-border bg-secondary px-3" : "flex items-center justify-center border-l border-border bg-secondary px-3",
          "text-sm text-muted-foreground select-none shrink-0",
          "[&>svg]:h-4 [&>svg]:w-4",
          size === "default" ? "h-10" : "h-9"
        )
      )
      .children(content as any)
  return h.div
    .attr(
      "class",
      cn(
        // Outer container acts as the visible border+shadow container
        "flex w-full items-stretch overflow-hidden",
        "rounded-[0.625rem] border border-border bg-background",
        "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
        "transition duration-base ease-out",
        "focus-within:border-foreground focus-within:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
        "hover:border-foreground/30",
        options.error === true && [
          "border-destructive",
          "focus-within:border-destructive focus-within:shadow-[0_0_0_0.1875rem_hsl(var(--destructive)/0.12)]"
        ],
        options.disabled === true && "cursor-not-allowed bg-secondary opacity-70",
        size === "sm" && "rounded-lg",
        options.className
      )
    )
    .attrs(options.attrs ?? {})
    .children(
      options.prefix ? addon("r", options.prefix) : null,
      // The input child: strip its own border/shadow/rounded since the parent handles it.
      h.div
        .attr(
          "class",
          cn(
            "flex-1 [&_input]:border-0 [&_input]:shadow-none [&_input]:rounded-none",
            "[&_input]:focus-visible:ring-0 [&_input]:focus-visible:shadow-none [&_input]:focus-visible:border-0",
            "[&_input]:h-full [&_input]:w-full [&_input]:bg-transparent",
            options.disabled === true && "[&_input]:cursor-not-allowed"
          )
        )
        .children(options.children as any),
      options.suffix ? addon("l", options.suffix) : null
    )
}

export { InputGroup }

import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Color Swatch: displays a color with an optional label and hex code.

export type ColorSwatchSize = "sm" | "md" | "lg"

export interface ColorSwatchOptions {
  readonly color: string
  readonly label?: string | undefined
  readonly size?: ColorSwatchSize | undefined
  readonly showHex?: boolean | undefined
  readonly className?: string | undefined
}

const sizeClasses = {
  sm: "h-6 w-6 rounded-lg",
  md: "h-8 w-8 rounded-[0.625rem]",
  lg: "h-12 w-12 rounded-[0.75rem]",
}

const ColorSwatch = <M>(h: Html.H<M>, options: ColorSwatchOptions) => {
  const { color, label, size = "md", showHex, className } = options
  const hasText = label !== undefined && label !== "" || showHex === true
  return h.div.attr("class", cn("flex flex-col items-center gap-1.5", className)).children(
    h.div
      .attr("class", cn(sizeClasses[size], "ring-1 ring-border/50 shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.08)]"))
      .attr("title", color)
      .style({ backgroundColor: color }),
    hasText
      ? h.div.attr("class", "flex flex-col items-center gap-0.5").children(
          label === undefined || label === ""
            ? null
            : h.span.attr("class", "text-xs font-medium text-foreground").children(label),
          showHex === true
            ? h.span.attr("class", "font-mono text-[0.625rem] text-muted-foreground").children(color)
            : null
        )
      : null
  )
}

export interface ColorPaletteOptions {
  readonly colors: ReadonlyArray<{ readonly color: string; readonly label?: string | undefined }>
  readonly size?: ColorSwatchSize | undefined
  readonly showHex?: boolean | undefined
  readonly className?: string | undefined
}

const ColorPalette = <M>(h: Html.H<M>, options: ColorPaletteOptions) =>
  h.div.attr("class", cn("flex flex-wrap gap-3", options.className)).children(
    options.colors.map((c, i) =>
      ColorSwatch(h, {
        color: c.color,
        ...(c.label === undefined ? {} : { label: c.label }),
        ...(options.size === undefined ? {} : { size: options.size }),
        ...(options.showHex === undefined ? {} : { showHex: options.showHex })
      }).key(String(i))
    )
  )

export { ColorSwatch, ColorPalette }

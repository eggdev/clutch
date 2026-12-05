import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import { intFmt } from "../chart-formatters"

export interface TooltipRow {
  color: string
  label: string
  value: string | number
}

/**
 * Popover-style header row: medium-weight label separated from the body by a
 * full-width border. Use it at the top of custom `ChartTooltip` `content`.
 */
export function TooltipHeader(h: AnyH, options: { className?: string | undefined } = {}) {
  return h.div.class(
    cn("border-b px-3.5 py-2.5 text-left font-medium text-popover-foreground text-sm", options.className)
  )
}

export interface TooltipContentOptions {
  title?: string | undefined
  rows: TooltipRow[]
  /** Optional additional content (e.g., markers) */
  children?: unknown
}

export function TooltipContent(h: AnyH, { title, rows, children }: TooltipContentOptions) {
  const hasBody = rows.length > 0 || Boolean(children)
  return h.div.children(
    title ? TooltipHeader(h).children(title) : null,
    hasBody
      ? h.div.class("px-3.5 py-3").children(
          rows.length > 0
            ? h.div.class("space-y-2").children(
                rows.map((row) =>
                  h.div
                    .class("flex items-center justify-between gap-6")
                    .key(`${row.label}-${row.color}`)
                    .children(
                      h.div.class("flex min-w-0 items-center gap-2").children(
                        h.span.class("size-2 shrink-0 rounded-full").style({ backgroundColor: row.color }),
                        h.span.class("truncate text-muted-foreground text-sm").children(row.label)
                      ),
                      h.span
                        .class("text-right font-medium text-popover-foreground text-sm tabular-nums")
                        .children(typeof row.value === "number" ? intFmt(row.value) : row.value)
                    )
                )
              )
            : null,
          children
            ? h.div.class(cn("transition-opacity duration-200 ease-out", rows.length > 0 && "mt-2")).children(children as any)
            : null
        )
      : null
  )
}

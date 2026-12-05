import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Shared by the money blocks: a number whose digits roll to their new value,
// as on the showcase. Each digit is a 0-9 column that slides when the digit
// changes. Digits are keyed from the right, so `$1,505.09` becoming
// `$1,382.40` moves every column instead of rebuilding the text. Screen
// readers get the plain text.

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const

export interface RollingNumberOptions {
  /** Tells two rolling numbers in one parent apart. */
  readonly key: string
  /** The number already formatted, such as `$18,420.55` or `80%`. */
  readonly text: string
  readonly className?: string | undefined
}

export const RollingNumber = <M>(h: Html.H<M>, options: RollingNumberOptions) => {
  const chars = Array.from(options.text)
  return h.span
    .key(options.key)
    .attr("class", cn("inline-flex tabular-nums", options.className))
    .children(
      h.span.key(`${options.key}-text`).attr("class", "sr-only").children(options.text),
      h.span
        .key(`${options.key}-visual`)
        .attr("aria-hidden", "true")
        .attr("class", "inline-flex")
        .children(
          chars.map((ch, i) => {
            const fromRight = chars.length - 1 - i
            const digit = DIGITS.indexOf(ch as (typeof DIGITS)[number])
            if (digit < 0) {
              return h.span.key(`${options.key}-c${fromRight}`).attr("class", "whitespace-pre").children(ch)
            }
            return h.span
              .key(`${options.key}-d${fromRight}`)
              .attr("class", "relative inline-block overflow-hidden")
              .children(
                h.span.key("sizer").attr("class", "invisible").children("0"),
                h.span
                  .key("column")
                  .attr(
                    "class",
                    "absolute inset-x-0 top-0 flex flex-col items-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out"
                  )
                  .style({ transform: `translateY(-${digit * 10}%)` })
                  .children(DIGITS.map((d) => h.span.key(d).children(d)))
              )
          })
        )
    )
}

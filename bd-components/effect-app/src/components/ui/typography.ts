import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Typography: light theme, precise sizing
// Uses Inter font family, tight leading for headings, relaxed for body.
// Each element returns its builder: the caller chains `.children(...)`.

export interface TypographyOptions {
  readonly className?: string | undefined
}

const H1 = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.h1.attr(
    "class",
    cn(
      "scroll-m-20 text-4xl font-semibold tracking-tight text-foreground leading-[1.15]",
      options.className
    )
  )

const H2 = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.h2.attr(
    "class",
    cn(
      "scroll-m-20 text-3xl font-semibold tracking-tight text-foreground leading-[1.2]",
      "first:mt-0 mt-10",
      options.className
    )
  )

const H3 = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.h3.attr(
    "class",
    cn(
      "scroll-m-20 text-2xl font-semibold tracking-tight text-foreground leading-[1.25]",
      options.className
    )
  )

const H4 = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.h4.attr(
    "class",
    cn(
      "scroll-m-20 text-xl font-semibold tracking-tight text-foreground leading-[1.3]",
      options.className
    )
  )

const P = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.p.attr(
    "class",
    cn("text-sm text-foreground leading-relaxed [&:not(:first-child)]:mt-4", options.className)
  )

const Lead = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.p.attr("class", cn("text-base text-muted-foreground leading-relaxed", options.className))

const Large = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.div.attr("class", cn("text-base font-medium text-foreground", options.className))

const Small = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.small.attr("class", cn("text-xs font-medium text-foreground leading-none", options.className))

const Muted = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.p.attr("class", cn("text-sm text-muted-foreground leading-relaxed", options.className))

const Blockquote = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.blockquote.attr(
    "class",
    cn(
      "mt-6 border-l-2 border-primary pl-6 italic text-muted-foreground text-sm leading-relaxed",
      options.className
    )
  )

const Code = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.code.attr(
    "class",
    cn(
      "block w-full rounded-[0.625rem] border border-border bg-secondary px-4 py-3",
      "font-mono text-sm text-foreground leading-relaxed",
      "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
      "overflow-x-auto",
      options.className
    )
  )

const InlineCode = <M>(h: Html.H<M>, options: TypographyOptions = {}) =>
  h.code.attr(
    "class",
    cn(
      "relative rounded-md border border-border bg-secondary px-1.5 py-0.5",
      "font-mono text-xs font-medium text-foreground",
      options.className
    )
  )

const Typography = { H1, H2, H3, H4, P, Lead, Large, Small, Muted, Blockquote, Code, InlineCode }

export { H1, H2, H3, H4, P, Lead, Large, Small, Muted, Blockquote, Code, InlineCode, Typography }

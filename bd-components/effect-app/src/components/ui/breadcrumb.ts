import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"

import { Icon, ChevronRight, MoreHorizontal } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Breadcrumb: a `<nav aria-label="breadcrumb">` with an ordered list of items.

export interface ClassOptions {
  readonly className?: string | undefined
}

const Breadcrumb = <M>(h: Html.H<M>, options: ClassOptions = {}) =>
  h.nav.attr("aria-label", "breadcrumb").attr("class", options.className)

const BreadcrumbList = <M>(h: Html.H<M>, options: ClassOptions = {}) =>
  h.ol.attr(
    "class",
    cn(
      "flex flex-wrap items-center gap-1.5 break-words text-sm text-muted-foreground sm:gap-2.5",
      options.className
    )
  )

const BreadcrumbItem = <M>(h: Html.H<M>, options: ClassOptions = {}) =>
  h.li.attr("class", cn("inline-flex items-center gap-1.5", options.className))

const BreadcrumbLink = <M>(h: Html.H<M>, options: ClassOptions = {}) =>
  h.a.attr("class", cn("transition-colors hover:text-foreground", options.className))

const BreadcrumbPage = <M>(h: Html.H<M>, options: ClassOptions = {}) =>
  h.span
    .attr("role", "link")
    .attr("aria-disabled", "true")
    .attr("aria-current", "page")
    .attr("class", cn("font-medium text-foreground", options.className))

export interface BreadcrumbSeparatorOptions extends ClassOptions {
  /** The separator's content. A chevron by default. */
  readonly children?: string | View.Content<any, any> | undefined
}

const BreadcrumbSeparator = <M>(h: Html.H<M>, options: BreadcrumbSeparatorOptions = {}) =>
  h.li
    .attr("role", "presentation")
    .attr("aria-hidden", "true")
    .attr("class", cn("[&>svg]:h-3.5 [&>svg]:w-3.5", options.className))
    .children(options.children ?? Icon(h, ChevronRight))

const BreadcrumbEllipsis = <M>(h: Html.H<M>, options: ClassOptions = {}) =>
  h.span
    .attr("role", "presentation")
    .attr("aria-hidden", "true")
    .attr("class", cn("flex h-9 w-9 items-center justify-center", options.className))
    .children(Icon(h, MoreHorizontal, { className: "h-4 w-4" }), h.span.attr("class", "sr-only").children("More"))

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis
}

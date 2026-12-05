import type { Html } from "effect/ui/html"

import { buttonVariants } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Icon, MoreHorizontal } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Pagination: clean minimal style
// Active page: bg-primary text-primary-foreground rounded-[0.625rem]
// Other pages: bg-transparent hover:bg-secondary

export interface PaginationClassOptions {
  readonly className?: string | undefined
}

/** `<nav role="navigation" aria-label="pagination">`. */
const Pagination = <M>(h: Html.H<M>, options: PaginationClassOptions = {}) =>
  h.nav
    .attr("role", "navigation")
    .attr("aria-label", "pagination")
    .attr("class", cn("mx-auto flex w-full justify-center", options.className))

const PaginationContent = <M>(h: Html.H<M>, options: PaginationClassOptions = {}) =>
  h.ul.attr("class", cn("flex flex-row items-center gap-1", options.className))

const PaginationItem = <M>(h: Html.H<M>, options: PaginationClassOptions = {}) =>
  h.li.attr("class", cn("", options.className) || undefined)

export interface PaginationLinkOptions extends PaginationClassOptions {
  readonly isActive?: boolean | undefined
  readonly size?: "sm" | "default" | "lg" | "icon" | "icon-sm" | null | undefined
}

/** An `<a>` styled as a button. The caller sets `href` and handlers and chains children. */
const PaginationLink = <M>(h: Html.H<M>, options: PaginationLinkOptions = {}) => {
  const { className, isActive, size = "icon" } = options
  return h.a
    .attr("aria-current", isActive ? "page" : undefined)
    .attr(
      "class",
      cn(
        buttonVariants({ variant: isActive ? "default" : "ghost", size }),
        isActive ? "" : "text-muted-foreground hover:text-foreground",
        className
      )
    )
}

/** The "Previous" link. Its children are the chevron and the label. */
const PaginationPrevious = <M>(h: Html.H<M>, options: PaginationLinkOptions = {}) =>
  PaginationLink(h, {
    ...options,
    size: options.size ?? "default",
    className: cn("gap-1 pl-2.5 text-sm text-muted-foreground hover:text-foreground", options.className)
  })
    .attr("aria-label", "Go to previous page")
    .children(Icon(h, ChevronLeft, { className: "h-4 w-4" }), h.span.children("Previous"))

/** The "Next" link. Its children are the label and the chevron. */
const PaginationNext = <M>(h: Html.H<M>, options: PaginationLinkOptions = {}) =>
  PaginationLink(h, {
    ...options,
    size: options.size ?? "default",
    className: cn("gap-1 pr-2.5 text-sm text-muted-foreground hover:text-foreground", options.className)
  })
    .attr("aria-label", "Go to next page")
    .children(h.span.children("Next"), Icon(h, ChevronRight, { className: "h-4 w-4" }))

const PaginationEllipsis = <M>(h: Html.H<M>, options: PaginationClassOptions = {}) =>
  h.span
    .attr("aria-hidden", "true")
    .attr("class", cn("flex h-9 w-9 items-center justify-center text-muted-foreground", options.className))
    .children(Icon(h, MoreHorizontal, { className: "h-4 w-4" }), h.span.attr("class", "sr-only").children("More pages"))

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
}

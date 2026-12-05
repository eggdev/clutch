import type { Html } from "effect/ui/html"

import { Avatar } from "@/components/ui/avatar"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

// Issue Tracker: one row per issue with a priority dot, key, title, status and
// the assignee's avatar. A `Table` holds the rows; a finished issue is struck
// through.

export type IssueStatus = "In Progress" | "In Review" | "Todo" | "Done"

export interface Issue {
  readonly key: string
  readonly title: string
  readonly status: IssueStatus
  readonly assignee: string
  /** Tailwind class for the dot. */
  readonly dot: string
}

export const defaultIssues: ReadonlyArray<Issue> = [
  { key: "ENG-142", title: "Implement OAuth2 flow", status: "In Progress", assignee: "M", dot: "bg-red-500" },
  { key: "ENG-141", title: "Fix sidebar scroll on mobile", status: "In Review", assignee: "J", dot: "bg-orange-500" },
  { key: "ENG-139", title: "Add dark mode for email templates", status: "Todo", assignee: "A", dot: "bg-yellow-500" },
  { key: "ENG-137", title: "Refactor auth middleware", status: "Todo", assignee: "M", dot: "bg-muted-foreground/60" },
  { key: "ENG-134", title: "Update Figma tokens export script", status: "Done", assignee: "T", dot: "bg-muted-foreground/60" }
]

export interface IssueTrackerOptions {
  readonly issues?: ReadonlyArray<Issue> | undefined
  readonly className?: string | undefined
}

export const IssueTracker = <M>(h: Html.H<M>, options: IssueTrackerOptions = {}) =>
  Table(h, { className: cn("text-sm", options.className) })
    .attr("aria-label", "Issues")
    .children(
      TableBody(h).children(
        ...(options.issues ?? defaultIssues).map((issue) => {
          const done = issue.status === "Done"
          return TableRow(h, { className: "border-0 hover:bg-transparent" })
            .key(issue.key)
            .children(
              TableCell(h, { className: "w-[4.5rem] whitespace-nowrap py-[8.5px] pl-1.5 pr-0" }).children(
                h.div.attr("class", "flex items-center gap-3").children(
                  h.span
                    .attr("class", cn("size-2 shrink-0 rounded-full", issue.dot))
                    .attr("aria-hidden", "true"),
                  h.span.attr("class", "font-mono text-[11px] text-muted-foreground").children(issue.key)
                )
              ),
              TableCell(h, { className: "py-[8.5px] pl-3 pr-2" }).children(
                h.span
                  .attr("class", cn("text-[13px]", done ? "text-muted-foreground line-through" : "text-foreground"))
                  .children(issue.title)
              ),
              TableCell(h, { className: "w-24 whitespace-nowrap py-[8.5px] pr-2 text-right text-[11px] text-muted-foreground" })
                .children(issue.status),
              TableCell(h, { className: "w-8 py-[8.5px] pl-2 pr-1.5" }).children(
                Avatar(h, {
                  key: `issue-avatar-${issue.key}`,
                  view: (a) =>
                    a.root({ className: "size-[18px]" }).children(
                      a.fallback({ className: "bg-primary text-[10px] font-semibold text-primary-foreground" })
                        ?.children(issue.assignee)
                    )
                })
              )
            )
        })
      )
    )

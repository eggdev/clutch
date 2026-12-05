import { Icon, TrendingUp } from "@/lib/icons"

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card.ts"

// The card frame the shadcn chart examples share: a header with a title and
// a description, the chart, and an optional footer. Private to the chart
// ports; each option mirrors a class name the original sets.

export interface ChartCardOptions {
  readonly cardClassName?: string | undefined
  readonly headerClassName?: string | undefined
  readonly titleClassName?: string | undefined
  readonly descriptionClassName?: string | undefined
  readonly contentClassName?: string | undefined
  readonly footerClassName?: string | undefined
  readonly title: any
  readonly description: any
  readonly chart: any
  /** Footer children; omitted for a card without a footer. */
  readonly footer?: ReadonlyArray<any> | undefined
}

export const ChartCard = (h: any, options: ChartCardOptions) =>
  Card(h, { className: options.cardClassName }).children(
    CardHeader(h, { className: options.headerClassName }).children(
      CardTitle(h, { className: options.titleClassName }).children(options.title),
      CardDescription(h, { className: options.descriptionClassName }).children(options.description)
    ),
    CardContent(h, { className: options.contentClassName }).children(options.chart),
    ...(options.footer === undefined
      ? []
      : [CardFooter(h, { className: options.footerClassName === undefined ? "flex-col items-start gap-2 text-sm" : options.footerClassName }).children(...options.footer)])
  )

/** The footer pair most examples use: a bold line with a trend icon, then a muted note. */
export const trendingFooter = (
  h: any,
  options: { readonly note?: string; readonly up?: string; readonly icon?: boolean } = {}
) => {
  const { note = "Showing total visitors for the last 6 months", up = "Trending up by 5.2% this month", icon = true } = options
  return [
    h.div.attr("class", "flex gap-2 leading-none font-medium").children(
      ...(icon ? [`${up} `, Icon(h, TrendingUp, { className: "h-4 w-4" })] : [up])
    ),
    h.div.attr("class", "leading-none text-muted-foreground").children(note)
  ]
}

import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import {
  chartCenterContainerClassName,
  chartCenterLabelClassName,
  chartCenterValueClassName
} from "./chart-center-typography"
import { ChartStatFlow, type ChartStatFlowFormat, defaultChartStatFlowFormat } from "./chart-stat-flow"

export type GaugeLabelPlacement = "top" | "bottom" | "left" | "right"
export type GaugeLabelAlign = "start" | "center" | "end"

export interface GaugeLabelShellProps {
  centerValue: number
  defaultLabel?: string | undefined
  prefix?: string | undefined
  suffix?: string | undefined
  formatOptions?: ChartStatFlowFormat | undefined
  align?: GaugeLabelAlign | undefined
  className?: string | undefined
  /** Distinguishes two labels under one parent. */
  key?: string | undefined
}

const labelAlignClass: Record<GaugeLabelAlign, string> = {
  start: "items-start text-left",
  center: "items-center text-center",
  end: "items-end text-right"
}

export function GaugeLabelShell(h: AnyH, props: GaugeLabelShellProps) {
  const {
    centerValue,
    defaultLabel = "Total",
    prefix,
    suffix,
    formatOptions = defaultChartStatFlowFormat,
    align = "center",
    className,
    key = "gauge-label"
  } = props
  return h.div
    .key(key)
    .attr("class", cn(chartCenterContainerClassName, "flex min-w-0 flex-col", labelAlignClass[align], className))
    .children(
      ChartStatFlow(h, {
        key: `${key}-flow`,
        formatOptions,
        label: defaultLabel,
        labelClassName: cn(
          chartCenterLabelClassName,
          "text-[length:var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))]"
        ),
        prefix,
        suffix,
        value: centerValue,
        valueClassName: cn(
          chartCenterValueClassName,
          "text-[length:var(--chart-foreground, var(--muted-foreground))]"
        )
      }) as never
    )
}

const crossAxisSelf: Record<GaugeLabelAlign, string> = {
  start: "self-start",
  center: "self-center",
  end: "self-end"
}

const crossAxisAlign: Record<GaugeLabelAlign, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end"
}

const inlineAxisAlign: Record<GaugeLabelAlign, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end"
}

export function GaugeLabelLayout(
  h: AnyH,
  props: {
    placement: GaugeLabelPlacement
    align: GaugeLabelAlign
    label: unknown | null
    children: unknown
    className?: string | undefined
  }
) {
  const { placement, align, label, children, className } = props

  if (!label) return h.div.attr("class", cn("w-full min-w-0", className)).children(children as never)

  if (placement === "top") {
    return h.div
      .attr("class", cn("flex w-full min-w-0 flex-col gap-3", crossAxisAlign[align], className))
      .children(
        h.div.key("label").attr("class", crossAxisSelf[align]).children(label as never),
        h.div.key("track").attr("class", "w-full min-w-0").children(children as never)
      )
  }

  if (placement === "bottom") {
    return h.div
      .attr("class", cn("flex w-full min-w-0 flex-col gap-3", crossAxisAlign[align], className))
      .children(
        h.div.key("track").attr("class", "w-full min-w-0").children(children as never),
        h.div.key("label").attr("class", crossAxisSelf[align]).children(label as never)
      )
  }

  if (placement === "left") {
    return h.div
      .attr("class", cn("flex w-full min-w-0 items-center gap-4", inlineAxisAlign[align], className))
      .children(
        h.div.key("label").attr("class", "shrink-0").children(label as never),
        h.div.key("track").attr("class", "min-w-0 flex-1").children(children as never)
      )
  }

  return h.div
    .attr("class", cn("flex w-full min-w-0 items-center gap-4", inlineAxisAlign[align], className))
    .children(
      h.div.key("track").attr("class", "min-w-0 flex-1").children(children as never),
      h.div.key("label").attr("class", "shrink-0").children(label as never)
    )
}

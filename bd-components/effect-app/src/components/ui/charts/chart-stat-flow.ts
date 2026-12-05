/**
 * `ChartStatFlow`: the value + label stack of the pie, ring and gauge centers.
 *
 * `@number-flow/react` is the vanilla `number-flow` custom element underneath:
 * the React wrapper defines `number-flow-react` (a `NumberFlowLite` subclass),
 * renders it with `data-will-change`, and sets `data` from `formatToData`.
 * Here the same element is defined, and a mount sets `data` the same way
 * (`isolate`: each element animates on its own, `batched` off).
 */
import NumberFlowLite, { define, formatToData } from "number-flow/lite"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import { flat } from "./chart-keys"

/** Subset of `Intl.NumberFormatOptions` supported by NumberFlow */
export interface ChartStatFlowFormat {
  notation?: "standard" | "compact" | undefined
  compactDisplay?: "short" | "long" | undefined
  minimumFractionDigits?: number | undefined
  maximumFractionDigits?: number | undefined
  minimumIntegerDigits?: number | undefined
  minimumSignificantDigits?: number | undefined
  maximumSignificantDigits?: number | undefined
  style?: "decimal" | "percent" | "currency" | undefined
  currency?: string | undefined
  currencyDisplay?: "symbol" | "narrowSymbol" | "code" | "name" | undefined
  unit?: string | undefined
  unitDisplay?: "short" | "long" | "narrow" | undefined
}

export const defaultChartStatFlowFormat: ChartStatFlowFormat = {
  notation: "standard",
  maximumFractionDigits: 0
}

class NumberFlowElement extends NumberFlowLite {}
define("number-flow-react", NumberFlowElement)

const formatters = new Map<string, Intl.NumberFormat>()
const formatterFor = (format: ChartStatFlowFormat): Intl.NumberFormat => {
  const key = JSON.stringify(format)
  let formatter = formatters.get(key)
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(undefined, format as Intl.NumberFormatOptions)
    formatters.set(key, formatter)
  }
  return formatter
}

interface FlowSpec {
  readonly value: number
  readonly format: ChartStatFlowFormat
  readonly prefix?: string
  readonly suffix?: string
}

/** Sets the element's `data` (what the React wrapper does in render): a change animates. */
const NumberFlowMount = Mount.make(
  "ChartNumberFlow",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      const el = node as unknown as NumberFlowLite
      let last = ""
      const apply = (json: string) => {
        if (json === last) return
        last = json
        const s = JSON.parse(json) as FlowSpec
        ;(el as any).batched = false
        ;(el as any).data = formatToData(s.value, formatterFor(s.format), s.prefix, s.suffix)
      }
      apply(spec)
      yield* Stream.runForEach(changes, ({ spec: next }) => Effect.sync(() => apply(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

/** The text NumberFlow shows, as a plain string. */
export function formatStatValue(
  value: number,
  formatOptions: ChartStatFlowFormat,
  prefix?: string,
  suffix?: string
): string {
  return `${prefix ?? ""}${formatterFor(formatOptions).format(value)}${suffix ?? ""}`
}

export interface ChartStatFlowProps {
  value: number
  label: string
  formatOptions?: ChartStatFlowFormat | undefined
  prefix?: string | undefined
  suffix?: string | undefined
  valueClassName?: string | undefined
  labelClassName?: string | undefined
  /** Content of the round badge above the value (a builder). */
  icon?: unknown
  /** Distinguishes two flows under one parent. */
  key?: string | undefined
}

/**
 * Shared value + label stack using NumberFlow (same layout as pie / ring centers).
 * Returns the children (icon, value, label); the parent provides flex alignment.
 */
export function ChartStatFlow(h: AnyH, props: ChartStatFlowProps): any[] {
  const {
    value,
    label,
    formatOptions = defaultChartStatFlowFormat,
    prefix,
    suffix,
    valueClassName = "text-2xl font-bold",
    labelClassName = "text-xs",
    icon,
    key = "stat"
  } = props
  const spec: FlowSpec = {
    value,
    format: formatOptions,
    ...(prefix === undefined ? {} : { prefix }),
    ...(suffix === undefined ? {} : { suffix })
  }
  return flat([
    icon
      ? h.div
          .key(`${key}-icon`)
          .attr("class", "mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted/50")
          .children(icon as never)
      : null,
    h.span
      .key(`${key}-value`)
      .attr("class", cn("text-foreground tabular-nums", valueClassName))
      .children(
        (h as any)
          .el("number-flow-react")
          .key(`${key}-flow`)
          .attr("data-will-change", "")
          .onMount(NumberFlowMount({ spec: JSON.stringify(spec) }))
      ),
    h.span.key(`${key}-label`).attr("class", cn("mt-0.5 text-muted-foreground", labelClassName)).children(label)
  ])
}

export default ChartStatFlow

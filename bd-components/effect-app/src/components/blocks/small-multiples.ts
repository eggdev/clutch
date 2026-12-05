// Small multiples: weekly bookings at eight clinics in eight small charts that
// share one crosshair (hover or arrow-key any chart and all follow), a sort
// (latest, growth, name), an own or shared scale, and a switch that dims the
// clinics whose trend is flat.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Switch } from "@/components/ui/switch"
import { ArrowUp, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { ArrowDownIcon, BLUE, clamp, fmtInt, fmtPct, MetricCard, MetricHeader, RangePicker, rng } from "./_metrics"
import { RollingNumber } from "./_roll"

const GREEN = "oklch(0.78 0.12 150)"
const CORAL = "oklch(0.76 0.14 38)"
const PURPLE = "oklch(0.76 0.12 290)"
const PINK = "oklch(0.78 0.13 350)"

// -----------------------------------------------------------------------------
// Sample data: 26 weeks, May 4 to Oct 26 2026. Each clinic's range, first and latest
// week are fixed (they are what the cells state); the weeks between are a seeded wobble
// around the trend, scaled to touch both ends of the range.
// -----------------------------------------------------------------------------

const WEEKS = 26
const START = new Date(2026, 4, 4)
const FLAT_BELOW = 4

interface Spec {
  readonly name: string
  readonly color: string
  readonly latest: number
  /** Change over the half year, in percent. */
  readonly growth: number
  readonly lo: number
  readonly hi: number
  readonly seed: number
  /** Wobble as a share of the range. */
  readonly wobble: number
}

const specs: ReadonlyArray<Spec> = [
  { name: "Harbour Street", color: BLUE, latest: 536, growth: 29.8, lo: 398, hi: 556, seed: 3, wobble: 0.12 },
  { name: "Orchard Road", color: PURPLE, latest: 321, growth: -9.1, lo: 308, hi: 368, seed: 8, wobble: 0.5 },
  { name: "Mill Lane", color: GREEN, latest: 295, growth: -0.7, lo: 269, hi: 319, seed: 14, wobble: 0.55 },
  { name: "Northgate", color: CORAL, latest: 270, growth: 42.9, lo: 179, hi: 280, seed: 21, wobble: 0.1 },
  { name: "Castle Hill", color: CORAL, latest: 243, growth: -11.6, lo: 232, hi: 294, seed: 30, wobble: 0.22 },
  { name: "Riverside", color: BLUE, latest: 234, growth: -1.3, lo: 221, hi: 253, seed: 37, wobble: 0.6 },
  { name: "The Quay", color: PINK, latest: 211, growth: 48.6, lo: 134, hi: 220, seed: 41, wobble: 0.1 },
  { name: "Elm Park", color: GREEN, latest: 160, growth: 61.6, lo: 92, hi: 167, seed: 52, wobble: 0.1 }
]

interface Clinic extends Spec {
  readonly series: ReadonlyArray<number>
}

const build = (spec: Spec): Clinic => {
  const next = rng(spec.seed * 977)
  const first = Math.round(spec.latest / (1 + spec.growth / 100))
  const raw: number[] = []
  for (let k = 1; k < WEEKS - 1; k++) {
    const t = k / (WEEKS - 1)
    const trend = spec.growth >= 0 ? t : 1 - t * 0.35
    raw.push(trend + (next() - 0.5) * 2 * spec.wobble)
  }
  const rmin = Math.min(...raw)
  const rmax = Math.max(...raw)
  const mid = raw.map((r) => Math.round(spec.lo + ((r - rmin) / (rmax - rmin)) * (spec.hi - spec.lo)))
  return { ...spec, series: [first, ...mid, spec.latest] }
}

const clinics: ReadonlyArray<Clinic> = specs.map(build)
const totals: ReadonlyArray<number> = Array.from({ length: WEEKS }, (_, k) => clinics.reduce((a, c) => a + c.series[k]!, 0))
const totalMin = Math.min(...totals)
const totalMax = Math.max(...totals)
const sharedLo = Math.round(Math.min(...clinics.map((c) => c.lo)) * 0.5)
const sharedHi = Math.round(Math.max(...clinics.map((c) => c.hi)) * 1.068)

const weekDate = (k: number) => new Date(START.getFullYear(), START.getMonth(), START.getDate() + k * 7)
const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const weekLabel = (k: number) => monthDay.format(weekDate(k))

type SortId = "latest" | "growth" | "name"

const sorted = (by: SortId): ReadonlyArray<Clinic> =>
  [...clinics].sort((a, b) =>
    by === "latest" ? b.latest - a.latest : by === "growth" ? b.growth - a.growth : a.name.localeCompare(b.name)
  )

// -----------------------------------------------------------------------------
// Behaviors
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedSort: { sort: Schema.String },
  PickedScale: { scale: Schema.String },
  DimmedFlat: { on: Schema.Boolean },
  /** The shared crosshair: a week, or -1 for none. */
  Hovered: { week: Schema.Number },
  Nudged: { delta: Schema.Number }
})

/** A pointer over any plot reports the week under it; leaving clears it. */
const PlotPointer = Mount.makeStream(
  "SmallMultiplesPlot",
  { args: { weeks: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        let weeks = first.weeks
        let last = -2
        const send = (week: number) => {
          if (week === last) return
          last = week
          Queue.offerUnsafe(queue, Message.Hovered({ week }))
        }
        const move = (e: PointerEvent) => {
          const box = node.getBoundingClientRect()
          send(clamp(Math.round(((e.clientX - box.left) / box.width) * (weeks - 1)), 0, weeks - 1))
        }
        const leave = () => send(-1)
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("pointermove", move)
            node.addEventListener("pointerdown", move)
            node.addEventListener("pointerleave", leave)
          }),
          () =>
            Effect.sync(() => {
              node.removeEventListener("pointermove", move)
              node.removeEventListener("pointerdown", move)
              node.removeEventListener("pointerleave", leave)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            weeks = next.weeks
          })
        )
      })
    )
)

/** Cells slide to their new places when the sort changes (a FLIP on the grid's children). */
const Reorder = Mount.make(
  "SmallMultiplesReorder",
  { args: { order: Schema.String } },
  (node: unknown, _first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return
      const rects = () => {
        const map = new Map<string, DOMRect>()
        node.querySelectorAll<HTMLElement>("[data-cell]").forEach((el) => map.set(el.dataset.cell!, el.getBoundingClientRect()))
        return map
      }
      let before = rects()
      yield* Stream.runForEach(changes, () =>
        Effect.sync(() => {
          const after = rects()
          const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
          if (!reduced) {
            node.querySelectorAll<HTMLElement>("[data-cell]").forEach((el) => {
              const from = before.get(el.dataset.cell!)
              const to = after.get(el.dataset.cell!)
              if (!from || !to) return
              const dx = from.left - to.left
              const dy = from.top - to.top
              if (dx === 0 && dy === 0) return
              el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" })
            })
          }
          before = after
        })
      )
    }).pipe(Effect.as(undefined as never))
)

// -----------------------------------------------------------------------------
// A cell
// -----------------------------------------------------------------------------

const GOOD = "text-[oklch(0.8_0.13_152)]"
const BAD = "text-[oklch(0.8_0.12_45)]"

const Cell = (h: Html.H<any>, o: { readonly clinic: Clinic; readonly shared: boolean; readonly hover: number; readonly dim: boolean; readonly col: number; readonly row: number }) => {
  const c = o.clinic
  const lo = o.shared ? sharedLo : c.lo
  const hi = o.shared ? sharedHi : c.hi
  const y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100
  const x = (k: number) => (k / (WEEKS - 1)) * 100
  const line = c.series.map((v, k) => `${k === 0 ? "M" : "L"} ${x(k).toFixed(3)} ${y(v).toFixed(3)}`).join(" ")
  const area = `${line} L 100 100 L 0 100 Z`
  const total = totals.map((t, k) => `${k === 0 ? "M" : "L"} ${x(k).toFixed(3)} ${(100 - ((t - totalMin) / (totalMax - totalMin)) * 100).toFixed(3)}`).join(" ")
  const at = o.hover >= 0 ? o.hover : WEEKS - 1
  const value = c.series[at]!
  const flat = Math.abs(c.growth) < FLAT_BELOW
  const up = c.growth >= 0
  return h.div
    .key(c.name)
    .attr("data-cell", c.name)
    .attr("class", cn("flex flex-col px-4 pb-3.5 pt-4 motion-safe:transition-opacity motion-safe:duration-300", o.dim && flat && "opacity-[0.45]"))
    .children(
      h.div
        .attr("class", "flex items-baseline justify-between gap-2")
        .children(
          h.span.attr("class", "truncate text-sm font-medium leading-5 text-foreground").children(c.name),
          h.span.attr("class", "text-sm font-semibold tabular-nums leading-5 text-foreground").children(RollingNumber(h, { key: `${c.name}-v`, text: fmtInt(value) }))
        ),
      h.span
        .attr("class", cn("mt-0.5 inline-flex items-center gap-1 text-xs font-medium tabular-nums", up ? GOOD : BAD))
        .children(
          up ? Icon(h, ArrowUp, { className: "size-3" }) : Icon(h, ArrowDownIcon, { className: "size-3" }),
          h.span.attr("class", "sr-only").children(up ? "Up" : "Down"),
          fmtPct(Math.abs(c.growth), 1),
          h.span.attr("class", "sr-only").children(" over the half year")
        ),
      h.div
        .attr("class", "mt-3 flex items-stretch gap-4")
        .children(
          h.div
            .attr("class", "relative h-20 min-w-0 flex-1 cursor-crosshair")
            .onMount(PlotPointer({ weeks: WEEKS }))
            .children(
              h.svg
                .attr("viewBox", "0 0 100 100")
                .attr("preserveAspectRatio", "none")
                .attr("aria-hidden", "true")
                .attr("class", "absolute inset-0 size-full overflow-visible")
                .children(
                  h.path.key("area").attrs({ d: area, fill: c.color, "fill-opacity": "0.14", stroke: "none" }),
                  h.path.key("total").attrs({
                    d: total,
                    fill: "none",
                    stroke: "var(--muted-foreground)",
                    "stroke-opacity": "0.55",
                    "stroke-width": "1",
                    "stroke-dasharray": "2 2",
                    "vector-effect": "non-scaling-stroke"
                  }),
                  h.path.key("line").attrs({
                    d: line,
                    fill: "none",
                    stroke: c.color,
                    "stroke-width": "1.75",
                    "stroke-linejoin": "round",
                    "vector-effect": "non-scaling-stroke"
                  })
                ),
              o.hover >= 0
                ? h.div
                  .key("cross")
                  .attr("class", "pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-muted-foreground/50")
                  .style({ left: `${x(at)}%` })
                : null,
              h.span
                .key("dot")
                .attr("aria-hidden", "true")
                .attr("class", "pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card")
                .style({ left: `${x(at)}%`, top: `${y(value)}%`, background: c.color })
            ),
          h.div
            .attr("class", "flex w-7 shrink-0 flex-col justify-between text-right text-xs tabular-nums leading-none text-muted-foreground")
            .attr("aria-hidden", "true")
            .children(h.span.key("hi").children(fmtInt(hi)), h.span.key("lo").children(fmtInt(lo)))
        )
    )
}

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

export const SmallMultiples = Html.component({
  name: "SmallMultiples",
  model: Schema.Struct({ sort: Schema.String, scale: Schema.String, dim: Schema.Boolean, hover: Schema.Number }),
  message: Message
}).make({
  init: () => ({ sort: "latest", scale: "own", dim: true, hover: -1 }),
  update: {
    PickedSort: ($, { sort }) => $.evolve({ sort }),
    PickedScale: ($, { scale }) => $.evolve({ scale }),
    DimmedFlat: ($, { on }) => $.evolve({ dim: on }),
    Hovered: ($, { week }) => $.evolve({ hover: week }),
    Nudged: ($, { delta }) =>
      $.evolve({ hover: delta === 0 ? -1 : clamp(($.model.hover < 0 ? WEEKS - 1 : $.model.hover) + delta, 0, WEEKS - 1) })
  },
  view: (h, model) => {
    const order = sorted(model.sort as SortId)
    const at = model.hover >= 0 ? model.hover : WEEKS - 1
    const total = totals[at]!
    const first = weekLabel(0)
    const last = weekLabel(WEEKS - 1)

    const keys = (e: { readonly key: string; readonly shift: boolean }) => {
      const step = e.shift ? 4 : 1
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") return Message.Nudged({ delta: -step })
      if (e.key === "ArrowRight" || e.key === "ArrowUp") return Message.Nudged({ delta: step })
      if (e.key === "Home") return Message.Hovered({ week: 0 })
      if (e.key === "End") return Message.Hovered({ week: WEEKS - 1 })
      if (e.key === "Escape") return Message.Hovered({ week: -1 })
      return undefined
    }

    return MetricCard(h).attr("aria-labelledby", "small-multiples-title").children(
      MetricHeader(h, { id: "small-multiples-title", title: "Bookings by clinic", subtitle: `Weekly bookings, ${first} to ${last}` }),
      h.div
        .attr("class", "flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-border px-5 pb-5 pt-1")
        .children(
          RangePicker(h, {
            key: "small-multiples-sort",
            label: "Sort clinics by:",
            options: [
              { value: "latest", label: "Latest" },
              { value: "growth", label: "Growth" },
              { value: "name", label: "Name" }
            ],
            value: model.sort,
            onChange: (sort) => Message.PickedSort({ sort })
          }),
          RangePicker(h, {
            key: "small-multiples-scale",
            label: "Scale:",
            options: [
              { value: "own", label: "Own scale" },
              { value: "shared", label: "Shared scale" }
            ],
            value: model.scale,
            onChange: (scale) => Message.PickedScale({ scale })
          }),
          h.label
            .attr("class", "flex cursor-pointer items-center gap-3 text-sm text-muted-foreground")
            .children(
              "Dim flat trends",
              Switch(h, { key: "small-multiples-dim", checked: model.dim, onCheckedChange: (on: boolean) => Message.DimmedFlat({ on }) })
            )
        ),
      h.div
        .attr("class", "flex items-center justify-between gap-4 border-b border-border px-5 py-3.5")
        .children(
          h.p
            .attr("class", "flex items-baseline gap-2 text-sm leading-5")
            .attr("aria-live", "polite")
            .children(
              h.span.attr("class", "font-medium text-foreground").children(model.hover < 0 ? `Latest week ${weekLabel(WEEKS - 1)}` : `Week of ${weekLabel(model.hover)}`),
              h.span.attr("class", "text-muted-foreground").children("Total"),
              h.span.attr("class", "font-medium text-foreground").children(RollingNumber(h, { key: "small-multiples-total", text: fmtInt(total) }))
            ),
          h.p
            .attr("class", "flex items-center gap-3 text-xs text-muted-foreground")
            .attr("aria-hidden", "true")
            .children(
              h.span.attr("class", "flex items-center gap-1.5").children(h.span.attr("class", "h-0 w-3 border-t-2").style({ borderColor: BLUE }), "Clinic"),
              h.span.attr("class", "flex items-center gap-1.5").children(h.span.attr("class", "h-0 w-3 border-t border-dashed border-muted-foreground"), "All clinics, scaled to fit")
            )
        ),
      h.div
        .attr("role", "application")
        .attr("tabindex", "0")
        .attr("aria-label", "Weekly bookings at eight clinics. Use the arrow keys to move a week in every chart.")
        .attr("class", "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60")
        .on("keydown", keys as never, { preventDefault: true } as never)
        .on("blur", Message.Hovered({ week: -1 }))
        .children(
          h.div
            .attr("class", "grid grid-cols-4")
            .onMount(Reorder({ order: model.sort }))
            .children(
              ...order.map((c, i) =>
                h.div
                  .key(c.name)
                  .attr("data-cell", c.name)
                  .attr("class", cn("border-border", i % 4 !== 3 && "border-r", i < 4 && "border-b"))
                  .children(Cell(h, { clinic: c, shared: model.scale === "shared", hover: model.hover, dim: model.dim, col: i % 4, row: Math.floor(i / 4) }))
              )
            )
        ),
      h.p
        .attr("class", "border-t border-border px-5 py-3.5 text-xs leading-4 text-muted-foreground")
        .children(`Flat means bookings moved less than ${FLAT_BELOW.toFixed(1)}% over the half year.`)
    )
  }
})

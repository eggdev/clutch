import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { isNumber } from "@/lib/better-design-guards"
import { motion, reducedMotion } from "@/lib/motion"
import type { Transition } from "@/lib/motion"

const CELL: Transition = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 }

const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1]
const ROLL: Transition = { duration: 0.18, ease: EASE }
const STILL: Transition = { duration: 0 }

const slotFor = (digits: number) => Math.max(32, 18 + digits * 8)
const GAP = 4

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

const arrow = (can: boolean) =>
  `flex h-8 w-8 shrink-0 items-center justify-center rounded-md outline-none transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
    can ? "text-muted-foreground hover:bg-muted hover:text-foreground" : "text-muted-foreground/70"
  }`

export type PaginationItem = number | "gap-l" | "gap-r"

export function paginate(page: number, count: number, siblings: number, boundaries: number): PaginationItem[] {
  const total = 2 * boundaries + 2 * siblings + 3
  if (count <= total) return range(1, count)

  const nearStart = page < boundaries + siblings + 2
  const nearEnd = page > count - boundaries - siblings - 1

  if (nearStart) {
    return [...range(1, 2 * siblings + boundaries + 2), "gap-r", ...range(count - boundaries + 1, count)]
  }
  if (nearEnd) {
    return [...range(1, boundaries), "gap-l", ...range(count - 2 * siblings - boundaries - 1, count)]
  }
  return [
    ...range(1, boundaries),
    "gap-l",
    ...range(page - siblings, page + siblings),
    "gap-r",
    ...range(count - boundaries + 1, count),
  ]
}

export type UsePaginationOptions = {
  count: number
  page?: number | undefined
  defaultPage?: number | undefined
  siblings?: number | undefined
  boundaries?: number | undefined
}

const clampPage = (value: number, count: number) => Math.min(Math.max(1, value), Math.max(1, count))

/** `usePagination`'s derived values for the shown `page`. `previous` is the page at the last render. */
export function paginationState(
  { count, siblings = 1, boundaries = 1 }: UsePaginationOptions,
  page: number,
  previous: number,
) {
  const current = clampPage(page, count)
  const items = paginate(current, count, siblings, boundaries)
  return {
    page: current,
    count,
    items,
    direction: current >= previous ? (1 as const) : (-1 as const),
    thumbIndex: items.indexOf(current),
    canPrev: current > 1,
    canNext: current < count,
  }
}

const Message = UiSchema.TaggedEnum({
  Went: { page: Schema.Number },
  Rendered: { page: Schema.Number },
  Spoke: { text: Schema.String },
})

export const PaginationEvents = UiSchema.TaggedEnum({ ChangedPage: { page: Schema.Number } })

type Report =
  | { readonly _tag: "Rendered"; readonly page: number }
  | { readonly _tag: "Spoke"; readonly text: string }

/**
 * The effects of `usePagination` and `Pagination`: remember the page shown
 * at the last render (for the direction of the roll), and announce
 * `Page n of m` once the page has held for 500 ms.
 */
const TrackPage = Mount.makeStream(
  "TrackPage",
  { args: { page: Schema.Number, count: Schema.Number } },
  (_node: unknown, args, changes) =>
    Stream.callback<Report>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setTimeout> | undefined
        const track = (a: typeof args) => {
          Queue.offerUnsafe(queue, { _tag: "Rendered", page: a.page })
          clearTimeout(timer)
          timer = setTimeout(
            () => Queue.offerUnsafe(queue, { _tag: "Spoke", text: `Page ${a.page} of ${Math.max(1, a.count)}` }),
            500
          )
        }
        track(args)
        yield* Effect.forkScoped(Stream.runForEach(changes, (next) => Effect.sync(() => track(next))))
        yield* Effect.addFinalizer(() => Effect.sync(() => clearTimeout(timer)))
      })
    )
)

export type PaginationOptions = UsePaginationOptions & {
  /** Reports the page a click or arrow asks for: store it and pass it back as `page` when controlled. */
  onPageChange?: ((page: number) => unknown) | undefined
  label?: string
  className?: string
  /** Tells two paginations in one view apart. */
  key?: string
}

const PaginationView = Html.component({
  name: "Pagination",
  props: Schema.Struct({
    count: Schema.Number,
    page: Schema.optional(Schema.Number),
    defaultPage: Schema.optional(Schema.Number),
    siblings: Schema.Number,
    boundaries: Schema.Number,
    label: Schema.String,
    className: Schema.String,
  }),
  model: Schema.Struct({ internal: Schema.Number, previous: Schema.Number, spoken: Schema.String }),
  message: Message,
  events: PaginationEvents,
}).make({
  init: ($) => {
    const start = clampPage($.props.defaultPage ?? 1, $.props.count)
    return { internal: start, previous: clampPage($.props.page ?? start, $.props.count), spoken: "" }
  },
  update: {
    Went: ($, { page }) => {
      const current = clampPage($.props.page ?? $.model.internal, $.props.count)
      const next = clampPage(page, $.props.count)
      if (next === current) return $.model
      return $.props.page === undefined
        ? $.evolve({ internal: next }).emit(PaginationEvents.ChangedPage({ page: next }))
        : $.emit(PaginationEvents.ChangedPage({ page: next }))
    },
    Rendered: ($, { page }) => ($.model.previous === page ? $.model : $.evolve({ previous: page })),
    Spoke: ($, { text }) => ($.model.spoken === text ? $.model : $.evolve({ spoken: text })),
  },
  view: (h, model) => {
    const { count, label, className } = h.props
    const state = paginationState(h.props, h.props.page ?? model.internal, model.previous)
    const { items, direction, thumbIndex, canPrev, canNext } = state
    const current = state.page

    const reduced = reducedMotion()
    const digits = String(Math.max(1, count)).length
    const slot = slotFor(digits)

    const Chevron = (flip: boolean) => {
      const svg = h.svg.attrs({ viewBox: "0 0 12 12", width: "12", height: "12", "aria-hidden": "true" } as any)
        .attr("focusable" as any, "false")
      return (flip ? svg.class("-scale-x-100") : svg).children(
        h.path.attrs({
          d: "M4.75 2.75 8 6l-3.25 3.25",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "1.6",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      )
    }

    return h.nav
      .attr("aria-label", label)
      .attr("class", `inline-block ${className}`)
      .onMount(TrackPage({ page: current, count }).pipe(
        Mount.map((report: Report) =>
          report._tag === "Rendered" ? Message.Rendered({ page: report.page }) : Message.Spoke({ text: report.text })
        )
      ))
      .children(
        h.div.class("flex items-center").style({ gap: `${GAP}px` }).children(
          h.button
            .attr("type", "button")
            .attr("aria-label", "Previous page")
            .attr("aria-disabled", String(!canPrev) as "true" | "false")
            .class(arrow(canPrev))
            .on("click", () => (canPrev ? Message.Went({ page: current - 1 }) : undefined))
            .children(Chevron(true)),
          h.div.class("relative").children(
            h.span
              .attr("aria-hidden", "true")
              .class("absolute inset-y-0 left-0 rounded-md bg-primary")
              .style({ width: `${slot}px` })
              .onMount(
                motion({
                  initial: false,
                  animate: { x: thumbIndex * (slot + GAP) },
                  transition: reduced ? STILL : CELL,
                })
              ),
            h.ol.class("relative flex").style({ gap: `${GAP}px` }).children(
              items.map((item) => {
                if (!isNumber(item)) {
                  return h.li
                    .key(item)
                    .attr("aria-hidden", "true")
                    .style({ width: `${slot}px` })
                    .class("flex h-8 items-center justify-center text-[0.7813rem] text-muted-foreground/70")
                    .children("…")
                }

                const selected = item === current
                return h.li.key(`slot-${item}`).style({ width: `${slot}px` }).children(
                  h.button
                    .attr("type", "button")
                    .attr("aria-label", `Page ${item}`)
                    .attr("aria-current", selected ? "page" : undefined)
                    .on("click", Message.Went({ page: item }))
                    .class(
                      `flex h-8 w-full items-center justify-center rounded-md text-[0.7813rem] tabular-nums outline-none transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
                        selected
                          ? "font-medium text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`
                    )
                    .children(
                      h.span
                        .key(String(item))
                        .onMount(
                          motion({
                            initial: reduced ? false : { opacity: 0, x: 8 * direction },
                            animate: { opacity: 1, x: 0 },
                            transition: reduced ? STILL : ROLL,
                          })
                        )
                        .children(String(item))
                    )
                )
              })
            )
          ),
          h.button
            .attr("type", "button")
            .attr("aria-label", "Next page")
            .attr("aria-disabled", String(!canNext) as "true" | "false")
            .class(arrow(canNext))
            .on("click", () => (canNext ? Message.Went({ page: current + 1 }) : undefined))
            .children(Chevron(false))
        ),
        h.span.attr("role", "status").class("sr-only").children(model.spoken)
      )
  },
})

export function Pagination<M>(
  h: Html.H<M>,
  { count, page, defaultPage, siblings = 1, boundaries = 1, onPageChange, label = "Pagination", className = "", key }:
    PaginationOptions
) {
  return PaginationView(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      count,
      ...(page === undefined ? {} : { page }),
      ...(defaultPage === undefined ? {} : { defaultPage }),
      siblings,
      boundaries,
      label,
      className,
    },
    onEmit: { ChangedPage: ({ page }) => onPageChange?.(page) as M | undefined },
  })
}

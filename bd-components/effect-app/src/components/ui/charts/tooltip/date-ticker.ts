import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { reducedMotion } from "@/lib/motion"
import type { AnyH } from "../chart-context"
import { springNumber, type SpringNumber } from "../chart-motion"

const TICKER_ITEM_HEIGHT = 24
const TICKER_SPRING = { stiffness: 400, damping: 35 }
/** Full scroll stacks are skipped above this count: single label + instant updates. */
const COMPACT_TICKER_THRESHOLD = 60

interface TickerSegment {
  value: string
  key: string
  startIndex: number
}

/** One entry per consecutive run of equal values, keyed by its start index. */
function toSegments(values: readonly string[]): TickerSegment[] {
  const segments: TickerSegment[] = []
  values.forEach((value, index) => {
    if (segments.at(-1)?.value !== value) {
      segments.push({ value, key: `${value}-${index}`, startIndex: index })
    }
  })
  return segments
}

/** Index of the segment containing label `index` (0 when out of range). */
function segmentIndexAt(segments: readonly TickerSegment[], index: number, total: number) {
  if (index < 0 || index >= total) return 0
  for (let i = segments.length - 1; i >= 0; i--) {
    const segment = segments[i]
    if (segment && segment.startIndex <= index) return i
  }
  return 0
}

const stackTransform = (y: number) => `translateX(-50%) translateY(${y}px)`

/**
 * Drives the ticker's springs after commit. Each stack's `y` scrolls to the
 * active segment and each wrapper's width follows the active item's measured
 * width (the first measure snaps, so the pill never grows in from zero).
 *
 * The ticker's markup mirrors the React version:
 * `root > div > div.flex > [monthWrapper, dayWrapper]`, each wrapper holding
 * one stack whose children carry `data-ticker-item`.
 */
const DateTickerMount = Mount.make(
  "ChartDateTicker",
  { args: { compact: Schema.Boolean, monthIndex: Schema.Number, dayIndex: Schema.Number, itemsKey: Schema.String } },
  (node: HTMLElement, args, changes) =>
    Effect.gen(function*() {
      let cur = args
      const springs: SpringNumber[] = []
      let cancelled = false

      interface Lane {
        wrapper: HTMLElement
        stack: HTMLElement
        y: SpringNumber | null
        width: SpringNumber
        widths: number[]
        measured: boolean
      }

      const lanes: Lane[] = []
      const wrappers = cur.compact
        ? [node.querySelector<HTMLElement>(":scope > div")]
        : [...node.querySelectorAll<HTMLElement>(":scope > div > div > div")]
      for (const wrapper of wrappers) {
        if (!wrapper) continue
        const stack = wrapper.querySelector<HTMLElement>(":scope > div")
        if (!stack) continue
        const lane: Lane = {
          wrapper,
          stack,
          y: cur.compact
            ? null
            : springNumber(0, TICKER_SPRING, (v) => {
                stack.style.transform = stackTransform(v)
              }),
          width: springNumber(0, TICKER_SPRING, (v) => {
            wrapper.style.width = `${v}px`
          }),
          widths: [],
          measured: false
        }
        springs.push(lane.width)
        if (lane.y) springs.push(lane.y)
        lanes.push(lane)
      }

      const driveSpring = (value: SpringNumber, target: number, instant: boolean) => {
        if (instant) value.jump(target)
        else value.set(target)
      }

      const activeIndex = (laneIndex: number) =>
        cur.compact ? 0 : laneIndex === 0 ? cur.monthIndex : cur.dayIndex

      const measure = (snap: boolean) => {
        if (cancelled) return
        const reduce = reducedMotion()
        lanes.forEach((lane, laneIndex) => {
          lane.widths = Array.from(lane.stack.querySelectorAll<HTMLElement>("[data-ticker-item]"), (item) =>
            item.getBoundingClientRect().width
          )
          const next = lane.widths[activeIndex(laneIndex)]
          if (next === undefined) return
          driveSpring(lane.width, next, snap || !lane.measured || reduce)
          lane.measured = true
        })
      }

      const follow = () => {
        const reduce = reducedMotion()
        lanes.forEach((lane, laneIndex) => {
          const index = activeIndex(laneIndex)
          const target = lane.widths[index]
          if (target !== undefined) driveSpring(lane.width, target, reduce)
          if (lane.y) driveSpring(lane.y, -index * TICKER_ITEM_HEIGHT, reduce)
        })
      }

      measure(true)
      follow()
      void (document as any).fonts?.ready?.then(() => measure(false))

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          cancelled = true
          for (const spring of springs) spring.destroy()
        })
      )
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          const itemsChanged = next.itemsKey !== cur.itemsKey
          cur = next
          if (itemsChanged) measure(false)
          follow()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export interface DateTickerOptions {
  currentIndex: number
  labels: ArrayLike<string> & { readonly length: number }
}

/** `DateTicker`: the rolling month / day pill. Render it only while the tooltip is visible. */
export function DateTicker(h: AnyH, { currentIndex, labels }: DateTickerOptions) {
  if (labels.length === 0) return null
  const all = Array.from({ length: labels.length }, (_, i) => labels[i] ?? "")

  if (labels.length > COMPACT_TICKER_THRESHOLD) {
    const label = all[currentIndex] ?? all[0] ?? ""
    return h.div
      .class("overflow-hidden rounded-full bg-foreground px-4 py-1 text-background")
      .onMount(
        DateTickerMount({ compact: true, monthIndex: 0, dayIndex: 0, itemsKey: label })
      )
      .children(
        h.div
          .class("relative h-6")
          .style({ width: "0px" })
          .children(
            h.div
              .class("absolute top-0 left-1/2 flex h-6 items-center")
              .style({ transform: "translateX(-50%)" })
              .children(h.span.class("whitespace-nowrap font-medium text-sm").attr("data-ticker-item", "").children(label))
          )
      )
  }

  const parsed = all.map((label) => {
    const parts = label.split(" ")
    return { month: parts[0] || "", day: parts[1] || "" }
  })
  const monthSegments = toSegments(parsed.map((label) => label.month))
  const daySegments = toSegments(parsed.map((label) => label.day))
  const currentMonthIndex = segmentIndexAt(monthSegments, currentIndex, parsed.length)
  const currentDayIndex = segmentIndexAt(daySegments, currentIndex, parsed.length)

  const stack = (segments: TickerSegment[]) =>
    h.div
      .class("relative h-6 overflow-hidden")
      .style({ width: "0px" })
      .children(
        h.div
          .class("absolute top-0 left-1/2 flex flex-col items-center")
          .style({ transform: stackTransform(0) })
          .children(
            segments.map((segment) =>
              h.div
                .class("flex h-6 shrink-0 items-center justify-center")
                .attr("data-ticker-item", "")
                .key(segment.key)
                .children(h.span.class("whitespace-nowrap font-medium text-sm").children(segment.value))
            )
          )
      )

  return h.div
    .class("overflow-hidden rounded-full bg-foreground px-4 py-1 text-background")
    .onMount(
      DateTickerMount({
        compact: false,
        monthIndex: currentMonthIndex,
        dayIndex: currentDayIndex,
        itemsKey: `${monthSegments.length}:${daySegments.length}:${all[0]}`
      })
    )
    .children(
      h.div
        .class("relative h-6 overflow-hidden")
        .children(
          h.div.class("flex items-center justify-center gap-1").children(stack(monthSegments), stack(daySegments))
        )
    )
}

import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, reducedMotion } from "@/lib/motion"
import type { Transition } from "@/lib/motion"

const FILL: Transition = { type: "spring", stiffness: 210, damping: 34, mass: 0.9 }
const CROSSFADE: Transition = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 }
const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1]
const DRAW: Transition = { duration: 0.3, ease: EASE, delay: 0.08 }
const INSTANT: Transition = { duration: 0 }

/**
 * Where reading is measured. React's refs cannot be props, so an element is
 * named by a CSS selector (`"#reader"`), resolved when the component mounts.
 * `scroller` is the scrolling element (the window when absent) and `target`
 * the element whose height is the length of the text (the scroller's or the
 * page's scroll height when absent).
 */
export type UseReadingProgressOptions = {
  target?: string
  scroller?: string
  steps?: number
  words?: number
  wordsPerMinute?: number
}

export type ReadingProgressState = {
  step: number
  steps: number
  progress: number
  percent: number
  minutesLeft: number
  totalMinutes: number
  complete: boolean
}

function clamp01(n: number) {
  if (!Number.isFinite(n) || n < 0) return 0
  return n > 1 ? 1 : n
}

/** `useReadingProgress`'s derived values, from the measured `step`. */
export function readingProgressState({
  step,
  steps = 24,
  words = 0,
  wordsPerMinute = 220,
}: { step: number } & UseReadingProgressOptions): ReadingProgressState {
  const progress = steps > 0 ? step / steps : 1
  const totalMinutes = words > 0 ? Math.max(1, Math.ceil(words / wordsPerMinute)) : 0
  const minutesLeft = words > 0 ? Math.ceil(((1 - progress) * words) / wordsPerMinute) : 0
  return {
    step,
    steps,
    progress,
    percent: Math.round(progress * 100),
    minutesLeft,
    totalMinutes,
    complete: step >= steps,
  }
}

const Message = UiSchema.TaggedEnum({ Read: { step: Schema.Number } })

/**
 * Measures how far the reader has scrolled, in `steps`: the `read` of
 * `useReadingProgress`, run on scroll, resize and when the elements resize.
 */
const TrackReading = Mount.makeStream(
  "TrackReading",
  { args: { target: Schema.String, scroller: Schema.String, steps: Schema.Number } },
  (_node: unknown, args, changes) =>
    Stream.callback<number>((queue) =>
      Effect.gen(function*() {
        const setup = (a: typeof args) => {
          const scrollEl = a.scroller === "" ? null : document.querySelector<HTMLElement>(a.scroller)
          const targetEl = a.target === "" ? null : document.querySelector<HTMLElement>(a.target)
          const source: EventTarget = scrollEl ?? window
          let frame = 0

          const read = () => {
            frame = 0
            const viewport = scrollEl ? scrollEl.clientHeight : window.innerHeight
            let ratio: number
            if (targetEl) {
              const rect = targetEl.getBoundingClientRect()
              const base = scrollEl ? scrollEl.getBoundingClientRect().top : 0
              const travel = rect.height - viewport
              ratio = travel <= 0 ? 1 : (base - rect.top) / travel
            } else if (scrollEl) {
              const travel = scrollEl.scrollHeight - scrollEl.clientHeight
              ratio = travel <= 0 ? 1 : scrollEl.scrollTop / travel
            } else {
              const doc = document.documentElement
              const travel = doc.scrollHeight - viewport
              ratio = travel <= 0 ? 1 : window.scrollY / travel
            }
            Queue.offerUnsafe(queue, Math.round(clamp01(ratio) * a.steps))
          }
          const schedule = () => {
            if (frame) return
            frame = requestAnimationFrame(read)
          }

          source.addEventListener("scroll", schedule, { passive: true })
          window.addEventListener("resize", schedule)
          const observer = !("ResizeObserver" in globalThis) ? null : new ResizeObserver(schedule)
          if (observer) {
            if (targetEl) observer.observe(targetEl)
            if (scrollEl) observer.observe(scrollEl)
            if (!targetEl && !scrollEl) observer.observe(document.documentElement)
          }
          read()
          return () => {
            source.removeEventListener("scroll", schedule)
            window.removeEventListener("resize", schedule)
            observer?.disconnect()
            if (frame) cancelAnimationFrame(frame)
            frame = 0
          }
        }
        let cleanup = setup(args)
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              cleanup()
              cleanup = setup(next)
            })
          )
        )
        yield* Effect.addFinalizer(() => Effect.sync(() => cleanup()))
      })
    )
)

export type ReadingProgressOptions = UseReadingProgressOptions & {
  label?: string
  doneLabel?: string
  className?: string
  /** Tells two indicators in one view apart. */
  key?: string
}

/** The reading progress component: its Model is the measured step. */
const ReadingProgressView = Html.component({
  name: "ReadingProgress",
  props: Schema.Struct({
    target: Schema.String,
    scroller: Schema.String,
    steps: Schema.Number,
    words: Schema.Number,
    wordsPerMinute: Schema.Number,
    label: Schema.String,
    doneLabel: Schema.String,
    className: Schema.String,
  }),
  model: Schema.Struct({ step: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ step: 0 }),
  update: { Read: ($, { step }) => ($.model.step === step ? $.model : $.evolve({ step })) },
  view: (h, model) => {
    const { target, scroller, steps, words, wordsPerMinute, label, doneLabel, className } = h.props
    const { step, percent, minutesLeft, totalMinutes, complete } = readingProgressState({
      step: model.step,
      steps,
      words,
      wordsPerMinute,
    })

    const reduced = reducedMotion()
    const fillTransition = reduced ? INSTANT : FILL
    const fadeTransition = reduced ? INSTANT : CROSSFADE

    const estimate = words > 0
    const readout = `${minutesLeft} min left`
    const finish = `${doneLabel} · ${totalMinutes} min`
    const valueText = estimate ? `${percent}% read, ${readout}` : `${percent}% read`

    return h.div
      .attr("class", `flex items-center gap-3 ${className}`)
      .onMount(
        TrackReading({ target, scroller, steps }).pipe(Mount.map((read: number) => Message.Read({ step: read }))),
      )
      .children(
        h.div
          .attr("role", "progressbar")
          .attr("aria-label", label)
          .attr("aria-valuemin", "0")
          .attr("aria-valuemax", String(steps))
          .attr("aria-valuenow", String(step))
          .attr("aria-valuetext", valueText)
          .class("min-w-0 flex-1 rounded-sm bg-muted p-[0.125rem] shadow-inner")
          .children(
            h.div
              .class("h-[0.1875rem] origin-left rounded-[0.125rem] bg-[var(--ring)]")
              .style({ width: "100%" })
              .onMount(
                motion({ initial: false, animate: { scaleX: step / Math.max(1, steps) }, transition: fillTransition }),
              ),
          ),
        estimate
          ? h.div
            .key("estimate")
            .class("grid shrink-0 justify-items-end font-mono text-[0.6563rem] tabular-nums")
            .children(
              h.span
                .attr("aria-hidden", "true")
                .class("invisible col-start-1 row-start-1 flex items-center gap-1 whitespace-nowrap")
                .children(h.span.class("w-3 shrink-0"), finish),
              h.span
                .attr("aria-hidden", "true")
                .class("col-start-1 row-start-1 whitespace-nowrap text-muted-foreground")
                .onMount(motion({ initial: false, animate: { opacity: complete ? 0 : 1 }, transition: fadeTransition }))
                .children(readout),
              h.span
                .attr("aria-hidden", "true")
                .class("col-start-1 row-start-1 flex items-center gap-1 whitespace-nowrap text-foreground")
                .onMount(motion({ initial: false, animate: { opacity: complete ? 1 : 0 }, transition: fadeTransition }))
                .children(
                  h.svg
                    .attrs({
                      width: "12",
                      height: "12",
                      viewBox: "0 0 256 256",
                      fill: "none",
                      "aria-hidden": "true",
                    })
                    .children(
                      h.polyline
                        .attrs({
                          points: "216 72 104 184 48 128",
                          stroke: "currentColor",
                          "stroke-width": "16",
                          "stroke-linecap": "round",
                          "stroke-linejoin": "round",
                        })
                        .onMount(
                          motion({
                            initial: false,
                            animate: { pathLength: complete ? 1 : 0 },
                            transition: reduced ? INSTANT : DRAW,
                          }),
                        ),
                    ),
                  h.span
                    .onMount(motion({ initial: false, animate: { x: complete ? 0 : 4 }, transition: fadeTransition }))
                    .children(finish),
                ),
            )
          : null,
      )
  },
})

export function ReadingProgress<M>(
  h: Html.H<M>,
  {
    target = "",
    scroller = "",
    steps = 24,
    words = 0,
    wordsPerMinute = 220,
    label = "Reading progress",
    doneLabel = "End",
    className = "",
    key,
  }: ReadingProgressOptions,
) {
  return ReadingProgressView(h, {
    ...(key === undefined ? {} : { key }),
    props: { target, scroller, steps, words, wordsPerMinute, label, doneLabel, className },
  })
}

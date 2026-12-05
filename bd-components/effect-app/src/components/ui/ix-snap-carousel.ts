import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { animate, type AnimationPlaybackControls } from "motion"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { dragController, motionValue } from "./_motion-gesture.ts"
import { behavior, freeze } from "./_motion-small.ts"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const WALL = { type: "spring", stiffness: 700, damping: 30, mass: 0.5 } as const
const WALL_IMPULSE = 900
const INSTANT = { duration: 0 } as const

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** The edge fade a peeking carousel wears, as a CSS mask image. */
const peekMask = (peek: number) =>
  `linear-gradient(to right, transparent 0, black ${peek + 14}px, black calc(100% - ${peek + 14}px), transparent 100%)`

const CarouselMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number },
  DragStarted: {},
  Targeted: { target: Schema.Number },
  Released: { to: Schema.Number },
  GoTo: { to: Schema.Number },
  Move: { dir: Schema.Number }
})

export const SnapCarouselEvents = UiSchema.TaggedEnum({
  /** `onIndexChange`. */
  IndexChanged: { index: Schema.Number }
})

type Msg = typeof CarouselMessage.Type

// -----------------------------------------------------------------------------
// The track: `useSnapCarousel`'s motion value, drag and glide
// -----------------------------------------------------------------------------

const TrackArgs = {
  index: Schema.Number,
  step: Schema.Number,
  total: Schema.Number,
  momentum: Schema.Number,
  maxFlick: Schema.Number,
  disabled: Schema.Boolean,
  reduced: Schema.Boolean,
  bounceSeq: Schema.Number,
  bounceDir: Schema.Number
}

const Track = behavior(
  "IxSnapCarouselTrack",
  TrackArgs,
  ({ node, args, send }) => {
    const message = (m: Msg) => send(m as never)
    let a = args
    const x = motionValue(0)
    let anim: AnimationPlaybackControls | undefined
    let desired: number | null = null
    let lastStep = 0
    let dragging = false
    let lastTarget = a.index

    x.on("change", (v: number) => {
      node.style.transform = v === 0 ? "none" : `translateX(${v}px)`
    })

    const glide = (to: number, velocity = 0) => {
      desired = to
      anim?.stop()
      anim = animate(x, to, a.reduced ? INSTANT : ({ ...CROSSFADE, velocity } as never))
    }

    const bounce = (dir: number) => {
      const to = -a.index * a.step
      desired = to
      anim?.stop()
      anim = animate(x, to, a.reduced ? INSTANT : ({ ...WALL, velocity: -dir * WALL_IMPULSE } as never))
    }

    const pick = (velocity: number) => {
      if (a.step === 0) return a.index
      const at = -x.get() / a.step
      const anchor = clamp(Math.round(at), 0, a.total - 1)
      const projected = at - (velocity * a.momentum) / a.step
      return clamp(
        clamp(Math.round(projected), anchor - a.maxFlick, anchor + a.maxFlick),
        0,
        a.total - 1
      )
    }

    const sync = () => {
      if (a.step === 0) return
      const to = -a.index * a.step
      if (lastStep !== a.step) {
        lastStep = a.step
        desired = to
        anim?.stop()
        x.set(to)
        return
      }
      if (dragging || desired === to) return
      glide(to)
    }

    const controller = dragController(node, x, () => ({
      axis: "x",
      directionLock: true,
      momentum: false,
      elastic: 0.14,
      constraints: () => ({ min: -(a.total - 1) * a.step, max: 0 }),
      canStart: () => !(a.disabled || a.total < 2),
      onStart: () => {
        anim?.stop()
        dragging = true
        lastTarget = a.index
        message(CarouselMessage.DragStarted())
      },
      onDrag: (info) => {
        const to = pick(info.velocity.x)
        if (to !== lastTarget) {
          lastTarget = to
          message(CarouselMessage.Targeted({ target: to }))
        }
      },
      onEnd: (info) => {
        dragging = false
        const to = pick(info.velocity.x)
        lastTarget = to
        glide(-to * a.step, info.velocity.x)
        message(CarouselMessage.Released({ to }))
      },
      onFinish: () => undefined
    }))

    sync()

    return Object.assign(
      () => {
        controller.destroy()
        anim?.stop()
        x.stop()
      },
      {
        update: (next: typeof args) => {
          const previous = a
          a = next
          if (next.bounceSeq !== previous.bounceSeq) bounce(next.bounceDir)
          sync()
        }
      }
    )
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// The viewport: width, keys, and the scroll reset
// -----------------------------------------------------------------------------

const Viewport = behavior(
  "IxSnapCarouselViewport",
  { total: Schema.Number },
  ({ node, args, send }) => {
    const message = (m: Msg) => send(m as never)
    let total = args.total
    let width = 0
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0
      if (Math.abs(width - next) < 0.5) return
      width = next
      message(CarouselMessage.Resized({ width: next }))
    })
    observer.observe(node)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault()
        message(CarouselMessage.Move({ dir: 1 }))
      } else if (event.key === "ArrowLeft") {
        event.preventDefault()
        message(CarouselMessage.Move({ dir: -1 }))
      } else if (event.key === "Home") {
        event.preventDefault()
        message(CarouselMessage.GoTo({ to: 0 }))
      } else if (event.key === "End") {
        event.preventDefault()
        message(CarouselMessage.GoTo({ to: total - 1 }))
      }
    }
    const onScroll = () => {
      node.scrollLeft = 0
      node.scrollTop = 0
    }
    node.addEventListener("keydown", onKeyDown)
    node.addEventListener("scroll", onScroll)

    return Object.assign(
      () => {
        observer.disconnect()
        node.removeEventListener("keydown", onKeyDown)
        node.removeEventListener("scroll", onScroll)
      },
      {
        update: (next: typeof args) => {
          total = next.total
        }
      }
    )
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const CarouselState = Html.component({
  name: "IxSnapCarousel",
  props: Schema.Struct({
    count: Schema.Number,
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.Number,
    gap: Schema.Number,
    momentum: Schema.Number,
    maxFlick: Schema.Number
  }),
  model: Schema.Struct({
    index: Schema.Number,
    target: Schema.Number,
    slideWidth: Schema.Number,
    dragging: Schema.Boolean,
    bounceSeq: Schema.Number,
    bounceDir: Schema.Number
  }),
  message: CarouselMessage,
  events: SnapCarouselEvents
}).make({
  init: ($) => {
    const total = Math.max(1, Math.floor($.props.count))
    const start = clamp($.props.defaultIndex, 0, total - 1)
    const index = clamp($.props.index ?? start, 0, total - 1)
    return { index: start, target: index, slideWidth: 0, dragging: false, bounceSeq: 0, bounceDir: 0 }
  },
  update: {
    Resized: ($, { width }) =>
      Math.abs($.model.slideWidth - width) < 0.5 ? $.model : $.evolve({ slideWidth: width }),
    DragStarted: ($) => {
      const total = Math.max(1, Math.floor($.props.count))
      return $.evolve({ dragging: true, target: clamp($.props.index ?? $.model.index, 0, total - 1) })
    },
    Targeted: ($, { target }) => ($.model.target === target ? $.model : $.evolve({ target })),
    Released: ($, { to }) => goTo($, to, true),
    GoTo: ($, { to }) => goTo($, to, false),
    Move: ($, { dir }) => {
      const total = Math.max(1, Math.floor($.props.count))
      const current = clamp($.props.index ?? $.model.index, 0, total - 1)
      const to = current + dir
      if (to < 0 || to > total - 1) {
        return $.evolve({ bounceSeq: $.model.bounceSeq + 1, bounceDir: dir })
      }
      return goTo($, to, false)
    }
  },
  parts: (p, model) => {
    const total = Math.max(1, Math.floor(p.props.count))
    const index = clamp(p.props.index ?? model.index, 0, total - 1)
    const step = model.slideWidth + p.props.gap
    return {
      index,
      count: total,
      shown: model.dragging ? model.target : index,
      dragging: model.dragging,
      viewport: p.part((b: any) => b.onMount(Viewport({ total }))),
      track: p.part((b: any) =>
        b.onMount(
          Track({
            index,
            step,
            total,
            momentum: p.props.momentum,
            maxFlick: p.props.maxFlick,
            disabled: total < 2,
            reduced: reducedMotion(),
            bounceSeq: model.bounceSeq,
            bounceDir: model.bounceDir
          })
        )
      ),
      dot: p.part("button", (b: any, i: number) => b.on("click", CarouselMessage.GoTo({ to: i }))),
      prev: p.part("button", (b: any) => b.on("click", CarouselMessage.Move({ dir: -1 }))),
      next: p.part("button", (b: any) => b.on("click", CarouselMessage.Move({ dir: 1 })))
    }
  }
})

function goTo($: any, next: number, release: boolean) {
  const total = Math.max(1, Math.floor($.props.count))
  const to = clamp(Math.round(next), 0, total - 1)
  const current = clamp($.props.index ?? $.model.index, 0, total - 1)
  const changed = to !== current
  const patch: Record<string, unknown> = { target: to }
  if (release) patch.dragging = false
  if (changed && $.props.index === undefined) patch.index = to
  const evolved = $.evolve(patch)
  return changed ? evolved.emit(SnapCarouselEvents.IndexChanged({ index: to })) : evolved
}

// -----------------------------------------------------------------------------
// View
// -----------------------------------------------------------------------------

export interface SnapCarouselOptions<M> {
  /** Tells two carousels in one view apart. */
  readonly key?: string | undefined
  readonly label: string
  /** The slides' content, one entry per slide. */
  readonly slides: ReadonlyArray<any>
  /** Controlled index. */
  readonly index?: number | undefined
  readonly defaultIndex?: number | undefined
  readonly onIndexChange?: ((index: number) => M | undefined) | undefined
  readonly gap?: number | undefined
  readonly peek?: number | undefined
  readonly momentum?: number | undefined
  readonly maxFlick?: number | undefined
  readonly prevLabel?: string | undefined
  readonly nextLabel?: string | undefined
  readonly className?: string | undefined
}

const caret = (h: Html.H<any>, points: string) =>
  (h.svg as any)
    .attrs({ width: "14", height: "14", viewBox: "0 0 256 256", fill: "none", "aria-hidden": "true" })
    .children(
      h.polyline.attrs({
        points,
        stroke: "currentColor",
        "stroke-width": "16",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      } as any)
    )

const BUTTON =
  "grid size-7 place-items-center rounded-md border border-border bg-card text-foreground shadow-sm outline-none transition-[background-color,border-color,box-shadow,transform] duration-fast hover:bg-muted active:translate-y-px active:shadow-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"

/**
 * A swipe carousel that snaps to slides: drag with elastic edges, momentum
 * projected a little (`momentum`, `maxFlick`), arrow keys with a wall bounce,
 * and dots.
 */
export const SnapCarousel = <M>(h: Html.H<M>, options: SnapCarouselOptions<M>) => {
  const uid = h.id("snap-carousel", options.key)
  const hintId = `${uid}-hint`
  const gap = options.gap ?? 12
  const peek = options.peek ?? 0
  const reduced = reducedMotion()
  const slides = options.slides
  return CarouselState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      count: slides.length,
      ...(options.index === undefined ? {} : { index: options.index }),
      defaultIndex: options.defaultIndex ?? 0,
      gap,
      momentum: options.momentum ?? 0.14,
      maxFlick: options.maxFlick ?? 1
    },
    onEmit: { IndexChanged: ({ index }: { index: number }) => options.onIndexChange?.(index) },
    view: (car: any) => {
      const masked = peek > 0 ? { maskImage: peekMask(peek), WebkitMaskImage: peekMask(peek) } : {}
      return h.div.attr("class", `w-full ${options.className ?? ""}`).children(
        car.viewport(
          h.div
            .attr("aria-label", options.label)
            .attr("aria-describedby", hintId)
            .attr("tabindex", "0")
            .attr("role", "group")
            .attr("aria-roledescription", "carousel")
            .style({ paddingLeft: `${peek}px`, paddingRight: `${peek}px`, ...masked })
            .attr(
              "class",
              "relative overflow-hidden rounded-xl py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
            )
        ).children(
          car.track(
            h.div
              .attr("draggable", "false")
              .style({ gap: `${gap}px`, userSelect: "none", webkitUserSelect: "none", webkitTouchCallout: "none", touchAction: "pan-y", ...freeze(uid, "track", () => ({ transform: "none" })) } as any)
              .attr("class", `flex items-stretch ${car.dragging ? "cursor-grabbing" : "cursor-grab"}`)
          ).children(
            slides.map((slide, i) => {
              const slideMotion = {
                initial: false as const,
                animate: i === car.shown ? { scale: 1, opacity: 1 } : { scale: 0.96, opacity: 0.55 },
                transition: reduced ? INSTANT : CROSSFADE
              }
              return h.div
                .key(`slide-${i}`)
                .attr("role", "group")
                .attr("aria-roledescription", "slide")
                .attr("aria-label", `${i + 1} of ${slides.length}`)
                .attr("inert", i !== car.index ? "" : undefined)
                .attr("class", "w-full shrink-0 select-none")
                .style(freeze(uid, `slide-${i}`, () => firstStyle(slideMotion)))
                .onMount(motion(slideMotion))
                .children(slide)
            })
          )
        ),
        h.div.attr("class", "mt-3 flex items-center justify-between gap-3").children(
          h.span.attr("class", "flex items-center gap-[0.1875rem]").children(
            slides.map((_, i) => {
              const dotMotion = {
                initial: false as const,
                animate: i === car.shown ? { scaleX: 1, opacity: 1 } : { scaleX: 0.36, opacity: 0.26 },
                transition: reduced ? INSTANT : CELL
              }
              return car.dot(
                h.button
                  .key(`dot-${i}`)
                  .attr("type", "button")
                  .attr("aria-label", `Go to slide ${i + 1}`)
                  .attr("aria-current", i === car.index ? "true" : undefined)
                  .attr(
                    "class",
                    "grid h-[1.125rem] w-[1rem] place-items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                  ),
                i
              ).children(
                h.span
                  .attr("class", "block h-[0.3125rem] w-[0.875rem] rounded-[0.125rem] bg-primary")
                  .style(freeze(uid, `dot-${i}`, () => firstStyle(dotMotion)))
                  .onMount(motion(dotMotion))
              )
            })
          ),
          h.span.attr("class", "flex items-center gap-1.5").children(
            car.prev(
              h.button.key("prev").attr("type", "button").attr("aria-label", options.prevLabel ?? "Previous slide").attr("class", BUTTON)
            ).children(caret(h, "160 208 80 128 160 48")),
            car.next(
              h.button.key("next").attr("type", "button").attr("aria-label", options.nextLabel ?? "Next slide").attr("class", BUTTON)
            ).children(caret(h, "96 48 176 128 96 208"))
          )
        ),
        h.span.attr("id", hintId).attr("class", "sr-only").children(
          `Left and right arrow keys move between ${slides.length} slides.`
        ),
        h.span
          .attr("aria-live", "polite")
          .attr("aria-atomic", "true")
          .attr("class", "sr-only")
          .children(`Slide ${car.index + 1} of ${slides.length}`)
      )
    }
  } as any)
}

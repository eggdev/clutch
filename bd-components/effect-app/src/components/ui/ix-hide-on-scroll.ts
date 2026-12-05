import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, freeze } from "./_motion-small.ts"
import { motion, reducedMotion } from "@/lib/motion"

const DISCLOSE = { type: "spring", stiffness: 150, damping: 27, mass: 1 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const

const HideMessage = UiSchema.TaggedEnum({
  SetHidden: { hidden: Schema.Boolean },
  SetAtTop: { atTop: Schema.Boolean },
  FocusedWithin: {},
  BlurredWithin: {}
})

export const HideOnScrollEvents = UiSchema.TaggedEnum({
  HiddenChanged: { hidden: Schema.Boolean }
})

/**
 * `useHideOnScroll`: watches the scroll region and reports whether the bar
 * should hide (scrolling down past `hideAfter`) or show (scrolling up past
 * `revealAfter`), and whether the region is at its top.
 */
const WatchScroll = behavior(
  "HideOnScrollWatch",
  {
    hideAfter: Schema.Number,
    revealAfter: Schema.Number,
    topGuard: Schema.Number,
    held: Schema.Boolean
  },
  ({ node: el, args, send }) => {
    const message = (m: unknown) => send(m as never)
    let held = args.held
    let frame = 0
    let last = 0
    let accum = 0
    let hidden = false
    let atTop = true
    const down = Math.max(1, args.hideAfter)
    const up = Math.max(1, args.revealAfter)
    const guard = Math.max(0, args.topGuard)

    const setHidden = (next: boolean) => {
      if (hidden === next) return
      hidden = next
      message(HideMessage.SetHidden({ hidden: next }))
    }
    const setAtTop = (next: boolean) => {
      if (atTop === next) return
      atTop = next
      message(HideMessage.SetAtTop({ atTop: next }))
    }

    const readY = () => el.scrollTop
    const readMax = () => el.scrollHeight - el.clientHeight

    const evaluate = () => {
      frame = 0
      const max = readMax()
      const y = readY()
      if (max <= guard) {
        accum = 0
        last = y
        setAtTop(true)
        setHidden(false)
        return
      }
      if (y < 0 || y > max) return
      const dy = y - last
      last = y
      const top = y <= guard
      setAtTop(top)
      if (held || top) {
        accum = 0
        setHidden(false)
        return
      }
      if (dy === 0) return
      if (dy > 0 !== accum > 0) accum = 0
      accum += dy
      if (accum >= down) {
        accum = 0
        setHidden(true)
      } else if (accum <= -up) {
        accum = 0
        setHidden(false)
      }
    }
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(evaluate)
    }

    last = readY()
    evaluate()
    el.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    const observer = new ResizeObserver(schedule)
    observer.observe(el)

    return Object.assign(
      () => {
        el.removeEventListener("scroll", schedule)
        window.removeEventListener("resize", schedule)
        observer.disconnect()
        if (frame) cancelAnimationFrame(frame)
        frame = 0
      },
      {
        update: (next: typeof args) => {
          const wasHeld = held
          held = next.held
          if (!wasHeld && held) {
            accum = 0
            setHidden(false)
          }
        }
      }
    )
  },
  { restart: "update" }
)

const HideState = Html.component({
  name: "HideOnScroll",
  props: Schema.Struct({
    hideAfter: Schema.Number,
    revealAfter: Schema.Number,
    topGuard: Schema.Number,
    pinned: Schema.Boolean
  }),
  model: Schema.Struct({ hidden: Schema.Boolean, atTop: Schema.Boolean, focusWithin: Schema.Boolean }),
  message: HideMessage,
  events: HideOnScrollEvents
}).make({
  init: () => ({ hidden: false, atTop: true, focusWithin: false }),
  update: {
    SetHidden: ($, { hidden }) =>
      $.model.hidden === hidden
        ? $.model
        : $.evolve({ hidden }).emit(HideOnScrollEvents.HiddenChanged({ hidden })),
    SetAtTop: ($, { atTop }) => ($.model.atTop === atTop ? $.model : $.evolve({ atTop })),
    FocusedWithin: ($) => $.evolve({ focusWithin: true }),
    BlurredWithin: ($) => $.evolve({ focusWithin: false })
  },
  parts: (p, model) => ({
    hidden: model.hidden,
    atTop: model.atTop,
    bar: p.part((b: any) => b.on("focusin", () => HideMessage.FocusedWithin()).on("focusout", () => HideMessage.BlurredWithin())),
    region: p.part((b: any) =>
      b.onMount(
        WatchScroll({
          hideAfter: p.props.hideAfter,
          revealAfter: p.props.revealAfter,
          topGuard: p.props.topGuard,
          held: p.props.pinned || model.focusWithin
        })
      )
    )
  })
})

export interface HideOnScrollOptions<M> {
  readonly key?: string | undefined
  /** The bar's content, drawn over the scroll region. */
  readonly bar: any
  /** The scrolling content. */
  readonly children: any
  readonly barHeight?: number | undefined
  readonly hideAfter?: number | undefined
  readonly revealAfter?: number | undefined
  readonly topGuard?: number | undefined
  readonly pinned?: boolean | undefined
  readonly maxHeight?: number | undefined
  readonly label?: string | undefined
  readonly onHiddenChange?: ((hidden: boolean) => M | undefined) | undefined
  readonly className?: string | undefined
}

/**
 * A scroll region with a bar that slides away on scroll down and returns on
 * scroll up. Returns the root element.
 */
export const HideOnScroll = <M>(h: Html.H<M>, options: HideOnScrollOptions<M>) => {
  const uid = h.id("hide-on-scroll", options.key)
  const reduced = reducedMotion()
  const {
    barHeight = 44,
    hideAfter = 14,
    revealAfter = 10,
    topGuard = 24,
    pinned = false,
    maxHeight = 320,
    label = "Scrollable content",
    className = ""
  } = options
  return HideState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { hideAfter, revealAfter, topGuard, pinned },
    onEmit: { HiddenChanged: ({ hidden }) => options.onHiddenChange?.(hidden) },
    view: (scroll: any) => {
      const { hidden, atTop } = scroll
      const slide = reduced ? { duration: 0 } : DISCLOSE
      const fade = reduced ? { duration: 0 } : CROSSFADE
      const barMotion = { initial: false as const, animate: { y: hidden ? -barHeight : 0 }, transition: slide }
      const lineMotion = { initial: false as const, animate: { opacity: atTop ? 0 : 1 }, transition: fade }
      return h.div
        .attr(
          "class",
          `relative w-full min-w-0 overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm ${className}`
        )
        .children(
          scroll.bar(
            h.div
              .attr("data-hidden", hidden ? "true" : "false")
              .attr("class", "absolute inset-x-0 top-0 z-10 flex items-center gap-2 bg-card px-3")
              .style({
                ...freeze(uid, "bar", () => ({ transform: hidden ? `translateY(${-barHeight}px)` : "translateY(0px)" })),
                height: `${barHeight}px`
              })
              .onMount(motion(barMotion))
          ).children(
            options.bar,
            h.span
              .attr("aria-hidden", "true")
              .attr("class", "pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border")
              .style(freeze(uid, "line", () => ({ opacity: atTop ? "0" : "1" })))
              .onMount(motion(lineMotion))
          ),
          scroll.region(
            h.div
              .attr("tabindex", "0")
              .attr("role", "region")
              .attr("aria-label", label)
              .style({ maxHeight: `${maxHeight}px`, scrollPaddingTop: `${barHeight + 8}px` })
              .attr(
                "class",
                "overflow-y-auto overscroll-y-contain outline-none [scrollbar-gutter:stable] focus-visible:bg-[var(--ring)]/[0.06] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              )
          ).children(
            h.div.attr("aria-hidden", "true").style({ height: `${barHeight}px` }),
            h.div
              .attr("aria-hidden", "true")
              .attr("class", "pointer-events-none sticky top-0 -mb-5 h-5 bg-gradient-to-b from-card to-transparent"),
            options.children,
            h.div
              .attr("aria-hidden", "true")
              .attr("class", "pointer-events-none sticky bottom-0 -mt-5 h-5 bg-gradient-to-t from-card to-transparent")
          )
        )
    }
  })
}

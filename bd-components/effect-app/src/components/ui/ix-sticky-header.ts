import { motionValue, springValue } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior } from "./_motion-small.ts"

const SMOOTH = { stiffness: 240, damping: 44, mass: 0.6 } as const

export type UseCondenseOptions = {
  range?: number
}

/** `useCondense`'s `progress`: how far the scroller has gone through `range`, from 0 to 1. */
export const condenseProgress = (scrollTop: number, range = 48) => Math.min(1, Math.max(0, scrollTop / Math.max(1, range)))

/** `useTransform(p, [from, to], [0, 1], { clamp: true })`. */
const ramp = (p: number, from: number, to: number, outFrom: number, outTo: number) => {
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)))
  return outFrom + (outTo - outFrom) * t
}

const StickyMessage = UiSchema.TaggedEnum({
  Condensed: { value: Schema.Boolean }
})

const transformOf = (y: number, scale: number, scaleY = 1) => {
  const parts: Array<string> = []
  if (y !== 0) parts.push(`translateY(${y}px)`)
  if (scale !== 1) parts.push(`scale(${scale})`)
  if (scaleY !== 1) parts.push(`scaleY(${scaleY})`)
  return parts.length === 0 ? "none" : parts.join(" ")
}

/**
 * The scroll-linked motion: the scroller's `scrollTop` becomes `progress`
 * (clamped), a spring follows it (`useSpring`), and every frame the plate,
 * the edge, the big title and the small title are written from it, as
 * `useTransform` drives `motion` styles in the original. Put it on the root.
 */
const Track = behavior(
  "IxStickyHeaderTrack",
  { tall: Schema.Number, travel: Schema.Number, range: Schema.Number, reduced: Schema.Boolean },
  ({ node, args, send }) => {
    const scroller = node.children[0] as HTMLElement | undefined
    const header = node.children[1] as HTMLElement | undefined
    if (!scroller || !header) return
    const { tall, travel, range, reduced } = args
    const plate = header.children[0] as HTMLElement
    const edges = [header.children[1], header.children[2], header.children[3]] as Array<HTMLElement>
    const title = header.querySelector("h2")
    const big = title?.parentElement as HTMLElement | null
    const small = big?.nextElementSibling as HTMLElement | null

    const tracked = motionValue(0)
    const sprung = springValue(tracked, SMOOTH)
    const progress = reduced ? tracked : sprung

    const render = (p: number) => {
      plate.style.transform = transformOf(0, 1, (tall - travel * p) / tall)
      const edgeY = tall - travel * p
      const lifted = ramp(p, 0, 0.12, 0, 1)
      for (const edge of edges) {
        edge.style.opacity = String(lifted)
        edge.style.transform = transformOf(edgeY, 1)
      }
      if (big) {
        big.style.opacity = String(ramp(p, 0, 0.45, 1, 0))
        big.style.transform = transformOf(-travel * p, 1 - 0.05 * p)
      }
      if (small) {
        const o = ramp(p, 0.55, 0.9, 0, 1)
        small.style.opacity = String(o)
        small.style.transform = transformOf((1 - o) * 6, 1)
      }
    }

    let condensed = false
    const onScroll = () => {
      const p = condenseProgress(scroller.scrollTop, range)
      tracked.set(p)
      const done = p >= 1
      if (done !== condensed) {
        condensed = done
        send(StickyMessage.Condensed({ value: done }) as never)
      }
    }
    scroller.addEventListener("scroll", onScroll, { passive: true })
    const stop = progress.on("change", render)
    return () => {
      scroller.removeEventListener("scroll", onScroll)
      stop()
      sprung.destroy()
      tracked.destroy()
    }
  }
)

const StickyState = Html.component({
  name: "IxStickyHeader",
  props: Schema.Struct({
    tall: Schema.Number,
    travel: Schema.Number,
    range: Schema.Number
  }),
  model: Schema.Struct({ condensed: Schema.Boolean }),
  message: StickyMessage
}).make({
  init: () => ({ condensed: false }),
  update: {
    Condensed: ($, { value }) => ($.model.condensed === value ? $.model : $.evolve({ condensed: value }))
  },
  parts: (p, model) => ({
    condensed: model.condensed,
    /** Apply to the root element. */
    root: p.part((b: any) =>
      b.onMount(Track({ tall: p.props.tall, travel: p.props.travel, range: p.props.range, reduced: reducedMotion() }))
    )
  })
})

export interface StickyHeaderOptions {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly title: string
  readonly children: any
  readonly subtitle?: string | undefined
  readonly leading?: any
  readonly actions?: any
  readonly expandedHeight?: number | undefined
  readonly compactHeight?: number | undefined
  readonly maxHeight?: number | undefined
  readonly className?: string | undefined
}

/** A card with a scroller whose title bar shrinks from a big title to a small one as you scroll. */
export const StickyHeader = <M>(h: Html.H<M>, options: StickyHeaderOptions) => {
  const {
    key,
    title,
    children,
    subtitle,
    leading,
    actions,
    expandedHeight = 68,
    compactHeight = 48,
    maxHeight = 320,
    className = ""
  } = options
  const tall = Math.max(expandedHeight, compactHeight)
  const short = Math.min(expandedHeight, compactHeight)
  const travel = Math.max(1, tall - short)
  const range = Math.max(64, travel * 3)

  return StickyState(h, {
    key,
    props: { tall, travel, range },
    view: (s: any) =>
      s
        .root(h.div.attr("class", `relative overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm ${className}`))
        .children(
          h.div
            .key("scroller")
            .attrs({ tabindex: "0", role: "region", "aria-label": title })
            .style({ maxHeight: `${maxHeight}px`, scrollPaddingTop: `${short + 10}px` })
            .attr(
              "class",
              "overflow-y-auto overscroll-y-contain outline-none [scrollbar-gutter:stable] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            )
            .children(
              h.div.key("spacer").attr("aria-hidden", "true").style({ height: `${tall}px` }),
              children,
              h.div
                .key("fade")
                .attr("aria-hidden", "true")
                .attr("class", "pointer-events-none sticky bottom-0 -mt-6 h-6 bg-gradient-to-t from-card to-transparent")
            ),
          h.header
            .key("header")
            .attr("data-condensed", s.condensed ? "true" : "false")
            .style({ height: `${tall}px` })
            .attr("class", "pointer-events-none absolute inset-x-0 top-0")
            .children(
              h.div
                .key("plate")
                .attr("aria-hidden", "true")
                .attr("class", "absolute inset-x-0 top-0 origin-top bg-card")
                .style({ height: `${tall}px`, transform: "none" }),
              h.div
                .key("edge-shadow")
                .attr("aria-hidden", "true")
                .attr("class", "absolute inset-x-0 top-0 h-px shadow-md")
                .style({ opacity: "0", transform: `translateY(${tall}px)` }),
              h.div
                .key("edge-fade")
                .attr("aria-hidden", "true")
                .attr("class", "absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-card to-transparent")
                .style({ opacity: "0", transform: `translateY(${tall}px)` }),
              h.div
                .key("edge-line")
                .attr("aria-hidden", "true")
                .attr("class", "absolute inset-x-0 top-0 h-px bg-border")
                .style({ opacity: "0", transform: `translateY(${tall}px)` }),
              h.div
                .key("row")
                .attr("class", "absolute inset-x-0 top-0 flex items-start gap-2.5 px-4 pt-3")
                .children(
                  leading
                    ? h.div.key("leading").attr("class", "pointer-events-auto flex h-6 shrink-0 items-center").children(leading)
                    : "",
                  h.div.key("titles").attr("class", "relative min-w-0 flex-1").children(
                    h.div
                      .key("big")
                      .style({ transformOrigin: "left top", opacity: "1", transform: "none" })
                      .children(
                        h.h2
                          .attr("class", "truncate text-[1.25rem] font-medium leading-[1.2] tracking-[-0.03em] text-foreground")
                          .children(title),
                        subtitle
                          ? h.p
                            .attr("class", "mt-0.5 truncate text-[0.7188rem] leading-[1.35] text-muted-foreground")
                            .children(subtitle)
                          : ""
                      ),
                    h.span
                      .key("small")
                      .attr("aria-hidden", "true")
                      .attr("class", "absolute inset-x-0 top-[0.1875rem] truncate text-[0.8125rem] font-medium leading-[1.4] text-foreground")
                      .style({ opacity: "0", transform: "translateY(6px)" })
                      .children(title)
                  ),
                  actions
                    ? h.div.key("actions").attr("class", "pointer-events-auto flex h-6 shrink-0 items-center gap-1.5").children(actions)
                    : ""
                )
            )
        )
  } as any)
}

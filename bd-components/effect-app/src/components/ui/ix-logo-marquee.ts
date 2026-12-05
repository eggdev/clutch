import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { afterReact, reducedMotion } from "@/lib/motion"

const RAMP = 0.19
const SETTLE = 0.16
const MAX_COPIES = 14

export type MarqueeDirection = "left" | "right"

const Direction = Schema.Literals(["left", "right"])

const fold = (x: number, loop: number) => {
  const m = x % loop
  return m > 0 ? m - loop : m
}

const clamp = (x: number, min: number, max: number) => (x < min ? min : x > max ? max : x)

const LogoMarqueeMessage = UiSchema.TaggedEnum({
  /** How many copies of the logo group the viewport needs. */
  MeasuredCopies: { copies: Schema.Number },
  Selected: { id: Schema.String }
})

export const LogoMarqueeEvents = UiSchema.TaggedEnum({
  /** `onSelect`. */
  Selected: { id: Schema.String }
})

/**
 * `useLogoMarquee`: the scroll loop. It measures one group of logos, asks for
 * enough copies to fill the viewport, advances a `translate3d` every frame
 * (easing to a stop while the pointer or focus is inside or `paused` is set),
 * pins the viewport's native scroll at 0, and nudges the track so a focused
 * logo stays in view.
 *
 * The element is the `<section>`: its first child is the viewport, whose first
 * child is the track, whose children are the copies (the live one is index 1,
 * or 0 under reduced motion).
 */
const MarqueeLoop = Mount.makeStream(
  "IxLogoMarqueeLoop",
  {
    args: {
      speed: Schema.Number,
      direction: Direction,
      gap: Schema.Number,
      paused: Schema.Boolean,
      reduced: Schema.Boolean
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<typeof LogoMarqueeMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root = node
        let current = args
        let held = false
        let near = false
        let offset = 0
        let nudge = 0
        let rate = 0
        let span = 0
        let copies = 4
        let frame = 0
        let last = 0
        let observed: Element | undefined

        const viewport = () => root.firstElementChild as HTMLElement | null
        const track = () => viewport()?.firstElementChild as HTMLElement | null | undefined
        const group = () => track()?.children[current.reduced ? 0 : 1] as HTMLElement | undefined

        const paint = () => {
          const t = track()
          if (!t) return
          const x = current.reduced ? 0 : offset - span
          t.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
        }

        const measure = () => {
          const v = viewport()
          const g = group()
          if (!v || !g) return
          const width = g.getBoundingClientRect().width
          const loop = width > 0 ? width + current.gap : 0
          const room = v.getBoundingClientRect().width
          span = loop
          offset = loop > 0 ? clamp(offset, -loop, loop) : 0
          paint()
          const next = current.reduced || loop <= 0 ? 4 : clamp(Math.ceil(room / loop) + 3, 4, MAX_COPIES)
          if (next !== copies) {
            copies = next
            Queue.offerUnsafe(queue, LogoMarqueeMessage.MeasuredCopies({ copies: next }))
          }
        }

        const resize = new ResizeObserver(() => {
          const g = group()
          if (g !== undefined && g !== observed) {
            if (observed !== undefined) resize.unobserve(observed)
            resize.observe(g)
            observed = g
          }
          measure()
        })
        const v0 = viewport()
        if (v0) resize.observe(v0)
        measure()
        const g0 = group()
        if (g0) {
          resize.observe(g0)
          observed = g0
        }
        yield* Effect.addFinalizer(() => Effect.sync(() => resize.disconnect()))

        // Whether the marquee is near the viewport.
        const io = new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1]
            if (entry) {
              near = entry.isIntersecting
              // React sets `near` in state; its render re-renders every copy of
              // the marquee (a long task in dev), so a frame lands before the
              // passive effect that starts the loop: the loop's first tick
              // comes one frame after the port would start it directly.
              if (near) afterReact(() => requestAnimationFrame(start))
              else stop()
            }
          },
          { rootMargin: "96px" }
        )
        if (v0) io.observe(v0)
        yield* Effect.addFinalizer(() => Effect.sync(() => io.disconnect()))

        const tick = (now: number) => {
          frame = requestAnimationFrame(tick)
          const dt = last ? Math.min((now - last) / 1000, 0.05) : 0
          last = now

          const loop = span
          if (loop <= 0) return

          const moving = !(held || current.paused) && !current.reduced
          rate += ((moving ? 1 : 0) - rate) * (1 - Math.exp(-dt / RAMP))

          const pull = nudge * (1 - Math.exp(-dt / SETTLE))
          nudge -= pull

          const sign = current.direction === "right" ? 1 : -1
          let x = offset + sign * current.speed * rate * dt + pull
          if (rate > 0.002 && Math.abs(nudge) < 0.25) {
            nudge = 0
            x = fold(x, loop)
          } else {
            x = clamp(x, -loop, loop)
          }
          offset = x
          paint()
        }
        const start = () => {
          if (current.reduced || !near || frame !== 0) return
          last = 0
          frame = requestAnimationFrame(tick)
        }
        const stop = () => {
          if (frame !== 0) cancelAnimationFrame(frame)
          frame = 0
        }
        yield* Effect.addFinalizer(() => Effect.sync(stop))

        // Native scrolling stays pinned at 0 unless reduced motion hands it back.
        const pin = () => {
          if (current.reduced) return
          const v = viewport()
          if (!v) return
          if (v.scrollLeft !== 0) v.scrollLeft = 0
          if (v.scrollTop !== 0) v.scrollTop = 0
        }

        const reveal = (target: HTMLElement) => {
          const v = viewport()
          const loop = span
          if (!v || current.reduced || loop <= 0) return
          if (target === v) return
          const view = v.getBoundingClientRect()
          const box = target.getBoundingClientRect()
          const pad = 12
          let delta = 0
          if (box.left < view.left + pad) delta = view.left + pad - box.left
          else if (box.right > view.right - pad) delta = view.right - pad - box.right
          if (delta === 0) return
          const t = clamp(offset + nudge + delta, -loop, loop)
          nudge = t - offset
        }

        const on = <E extends Event>(target: EventTarget, type: string, handler: (event: E) => void, options?: AddEventListenerOptions) => {
          target.addEventListener(type, handler as EventListener, options)
          return () => target.removeEventListener(type, handler as EventListener, options)
        }
        const cleanups: Array<() => void> = []
        if (v0) cleanups.push(on(v0, "scroll", pin, { passive: true }))
        cleanups.push(
          on<PointerEvent>(root, "pointerenter", (e) => {
            if (e.pointerType !== "touch") held = true
          }),
          on(root, "pointerdown", () => {
            held = true
          }),
          on<PointerEvent>(root, "pointerup", (e) => {
            if (e.pointerType === "touch") held = false
          }),
          on(root, "pointercancel", () => {
            held = false
          }),
          on(root, "pointerleave", () => {
            held = false
          }),
          on<FocusEvent>(root, "focusin", (e) => {
            held = true
            if (e.target instanceof HTMLElement) reveal(e.target)
          }),
          on(root, "focusout", () => {
            held = false
          }),
          on(window, "blur", () => {
            held = false
          })
        )
        yield* Effect.addFinalizer(() => Effect.sync(() => cleanups.forEach((cleanup) => cleanup())))

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const previous = current
            current = next
            if (next.gap !== previous.gap || next.reduced !== previous.reduced) {
              measure()
              if (next.reduced) stop()
              else start()
            }
          })
        ).pipe(Effect.forkScoped)
      })
    )
)

const LogoMarqueeState = Html.component({
  name: "IxLogoMarquee",
  props: Schema.Struct({
    speed: Schema.Number,
    direction: Direction,
    gap: Schema.Number,
    paused: Schema.Boolean,
    reduced: Schema.Boolean
  }),
  model: Schema.Struct({ copies: Schema.Number }),
  message: LogoMarqueeMessage,
  events: LogoMarqueeEvents
}).make({
  init: () => ({ copies: 4 }),
  update: {
    MeasuredCopies: ($, { copies }) => $.evolve({ copies }),
    Selected: ($, { id }) => $.emit(LogoMarqueeEvents.Selected({ id }))
  },
  parts: (p, model) => ({
    copies: model.copies,
    root: p.part("section", (b) =>
      b.onMount(
        MarqueeLoop({
          speed: p.props.speed,
          direction: p.props.direction,
          gap: p.props.gap,
          paused: p.props.paused,
          reduced: p.props.reduced
        })
      )
    ),
    select: p.part("button", (b, id: string) => b.on("click", LogoMarqueeMessage.Selected({ id })))
  })
})

export interface LogoMarqueeItemOption {
  readonly id: string
  readonly label: string
  readonly href?: string | undefined
}

export interface LogoMarqueeOptions<M> {
  /** Tells two marquees in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<LogoMarqueeItemOption>
  /** `item.mark`: draws the logo of an item. Items without a mark show their label. */
  readonly mark?: ((item: LogoMarqueeItemOption) => any) | undefined
  readonly label?: string | undefined
  readonly speed?: number | undefined
  readonly direction?: MarqueeDirection | undefined
  readonly gap?: number | undefined
  readonly paused?: boolean | undefined
  /** `onSelect`: renders items without an `href` as buttons. */
  readonly onSelect?: ((item: LogoMarqueeItemOption) => M | undefined) | undefined
  readonly className?: string | undefined
}

const FACE =
  "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 text-[0.8125rem] font-medium tracking-[-0.01em] text-muted-foreground"

const HIT =
  "outline-none transition-colors duration-fast hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:ring-offset-0"

type Parts = Parameters<Parameters<typeof LogoMarqueeState>[1]["view"]>[0]

/**
 * A looping row of logos that eases to a stop on hover or focus.
 */
export const LogoMarquee = <M>(h: Html.H<M>, options: LogoMarqueeOptions<M>) => {
  const reduced = reducedMotion()
  const label = options.label ?? "Logos"
  const gap = options.gap ?? 40
  const { items, mark, onSelect } = options
  const byId = new Map(items.map((item) => [item.id, item]))

  return LogoMarqueeState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      speed: options.speed ?? 44,
      direction: options.direction ?? "left",
      gap,
      paused: options.paused ?? false,
      reduced
    },
    onEmit: { Selected: ({ id }: { id: string }) => onSelect?.(byId.get(id)!) },
    view: (parts: Parts) => {
      const groups = reduced ? 1 : parts.copies
      const live = reduced ? 0 : 1
      const draw = (item: LogoMarqueeItemOption) => (mark === undefined ? null : mark(item))

      const face = (item: LogoMarqueeItemOption) => {
        const drawn = draw(item)
        if (drawn === null) return item.label
        return [h.span.attr("aria-hidden", "true").children(drawn), h.span.class("sr-only").children(item.label)]
      }

      return parts
        .root(
          h.section.attr(
            "class",
            `relative isolate w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm ${options.className ?? ""}`
          )
        )
        .attr("aria-label", label)
        .children(
          h.div
            .attr("class", "overflow-y-hidden py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:ring-offset-0")
            .attr("tabindex", reduced ? "0" : undefined)
            .style({ overflowX: reduced ? "auto" : "hidden" })
            .children(
              h.div
                .class("flex w-max items-center")
                .style({ gap: `${gap}px`, willChange: "transform" })
                .children(
                  Array.from({ length: groups }, (_, copy) =>
                    h.ul
                      .key(String(copy))
                      .attr("aria-hidden", copy === live ? undefined : "true")
                      .class("flex w-max items-center")
                      .style({ gap: `${gap}px` })
                      .children(
                        items.map((item) =>
                          h.li.key(item.id).class("shrink-0").children(
                            copy !== live
                              ? h.span.attr("class", FACE).children(draw(item) ?? item.label)
                              : item.href !== undefined
                              ? h.a.attr("href", item.href).attr("class", `${FACE} ${HIT}`).children(face(item))
                              : onSelect !== undefined
                              ? parts
                                .select(h.button.attr("type", "button").attr("class", `${FACE} ${HIT}`), item.id)
                                .children(face(item))
                              : h.span.attr("class", FACE).children(face(item))
                          )
                        )
                      )
                  )
                )
            ),
          h.div
            .attr("aria-hidden", "true")
            .class("pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-card to-card/0"),
          h.div
            .attr("aria-hidden", "true")
            .class("pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-card to-card/0")
        )
    }
  } as any)
}


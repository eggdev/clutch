import { Effect, Queue, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { Presence, presence, reducedMotion } from "@/lib/motion"
import { reactTask } from "@/lib/react-task"

const EASE = [0.23, 1, 0.32, 1] as const
const ARRIVE = { type: "spring", stiffness: 540, damping: 34, mass: 0.5 } as const
const INSTANT = { duration: 0 } as const

export type NewItemsAnchor = "top" | "bottom"

const Anchor = Schema.Literals(["top", "bottom"])

const NewItemsMessage = UiSchema.TaggedEnum({
  /** The scroller moved in or out of the pinned zone. */
  Scrolled: { pinned: Schema.Boolean },
  /** Items arrived while the reader was away from the pinned end. */
  Added: { count: Schema.Number },
  PressedPill: {},
  /** `jump()` called from outside (see `NewItemsJump`). */
  JumpRequested: {},
  /** The polite announcement caught up with the count. */
  Announced: { count: Schema.Number }
})

export const NewItemsEvents = UiSchema.TaggedEnum({
  /** `onJump`: the pill was pressed (the scroller has already been sent to its pinned end). */
  Jumped: { caught: Schema.Number }
})

/** The `jump` of each instance, by the key its scroller registers. */
const jumps = new Map<string, () => void>()

/**
 * `useNewItems`'s `jump()` for a caller that is not the pill: a Command that
 * scrolls the instance with that key to its pinned end (smoothly, unless the
 * user prefers reduced motion), focuses it and clears its unread count, as
 * `jump()` does. The instance reports `onJump` with the count it caught.
 *
 * ```ts
 * ClickedJump: ($) => $.run(NewItemsJump.make({ key: "feed" }))
 * ```
 */
export const NewItemsJump = Command.make(
  "IxNewItemsJump",
  { args: { key: Schema.String } },
  ({ key }: { key: string }) =>
    Effect.sync(() => {
      jumps.get(key)?.()
      return Component.noop
    })
)

/**
 * `useNewItems`'s scroller: tracks whether the reader sits at the pinned end,
 * keeps them there as items arrive (or holds their place when items arrive
 * above the fold and counts them as unread), and scrolls to the pinned end
 * when `jump` changes.
 */
const NewItemsScroll = Mount.makeStream(
  "IxNewItemsScroll",
  {
    args: {
      itemCount: Schema.Number,
      anchor: Anchor,
      threshold: Schema.Number,
      jump: Schema.Number,
      handle: Schema.String
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<typeof NewItemsMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const el = node
        let current = args
        let pinned = true
        let prevCount = args.itemCount
        let bottomGap = 0

        const read = () =>
          current.anchor === "bottom"
            ? el.scrollHeight - el.scrollTop - el.clientHeight <= current.threshold
            : el.scrollTop <= current.threshold

        const onScroll = () => {
          bottomGap = el.scrollHeight - el.scrollTop
          const next = read()
          if (next === pinned) return
          pinned = next
          // `setPinned` in the original's scroll handler: rendered a task later.
          reactTask(() => Queue.offerUnsafe(queue, NewItemsMessage.Scrolled({ pinned: next })))
        }
        onScroll()
        const handle = args.handle
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            jumps.set(handle, () => Queue.offerUnsafe(queue, NewItemsMessage.JumpRequested()))
          }),
          () => Effect.sync(() => void jumps.delete(handle))
        )
        yield* Effect.acquireRelease(
          Effect.sync(() => el.addEventListener("scroll", onScroll, { passive: true })),
          () => Effect.sync(() => el.removeEventListener("scroll", onScroll))
        )

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const previous = current
            current = next
            if (next.itemCount !== previous.itemCount) {
              const added = next.itemCount - prevCount
              prevCount = next.itemCount
              if (added > 0) {
                if (pinned) {
                  el.scrollTop = current.anchor === "bottom" ? el.scrollHeight : 0
                  bottomGap = el.scrollHeight - el.scrollTop
                } else {
                  if (current.anchor === "top") {
                    const target = el.scrollHeight - bottomGap
                    if (target > el.scrollTop) el.scrollTop = target
                  }
                  Queue.offerUnsafe(queue, NewItemsMessage.Added({ count: added }))
                }
              }
            }
            if (next.jump !== previous.jump) {
              pinned = true
              el.focus({ preventScroll: true })
              el.scrollTo({
                top: current.anchor === "bottom" ? el.scrollHeight : 0,
                behavior: reducedMotion() ? "auto" : "smooth"
              })
            }
          })
        ).pipe(Effect.forkScoped)
      })
    )
)

/** The pill's polite announcement: the count, 700ms after it settles. */
const Announce = Mount.makeStream(
  "IxNewItemsAnnounce",
  { args: { count: Schema.Number } },
  (_node: unknown, args, changes) =>
    Stream.callback<typeof NewItemsMessage.Type>((queue) =>
      Effect.gen(function*() {
        let timer: ReturnType<typeof setTimeout> | undefined
        const apply = (count: number) => {
          if (timer !== undefined) clearTimeout(timer)
          timer = undefined
          if (count === 0) {
            Queue.offerUnsafe(queue, NewItemsMessage.Announced({ count: 0 }))
            return
          }
          timer = setTimeout(() => Queue.offerUnsafe(queue, NewItemsMessage.Announced({ count })), 700)
        }
        apply(args.count)
        yield* Effect.addFinalizer(() => Effect.sync(() => timer !== undefined && clearTimeout(timer)))
        yield* Stream.runForEach(changes, ({ count }) => Effect.sync(() => apply(count))).pipe(Effect.forkScoped)
      })
    )
)

const NewItemsState = Html.component({
  name: "IxNewItems",
  props: Schema.Struct({
    itemCount: Schema.Number,
    anchor: Anchor,
    threshold: Schema.Number,
    /** The instance's key, under which `NewItemsJump` finds its scroller. */
    handle: Schema.String
  }),
  model: Schema.Struct({
    unread: Schema.Number,
    /** The last count shown, so the pill keeps its text while it leaves. */
    lastUnread: Schema.Number,
    pinned: Schema.Boolean,
    announced: Schema.Number,
    jump: Schema.Number
  }),
  message: NewItemsMessage,
  events: NewItemsEvents
}).make({
  init: () => ({ unread: 0, lastUnread: 0, pinned: true, announced: 0, jump: 0 }),
  update: {
    Scrolled: ($, { pinned }) => (pinned ? $.evolve({ pinned, unread: 0 }) : $.evolve({ pinned })),
    Added: ($, { count }) => $.evolve({ unread: (n) => n + count, lastUnread: $.model.unread + count }),
    PressedPill: ($) =>
      $.evolve({ pinned: true, unread: 0, jump: (n) => n + 1 }).emit(NewItemsEvents.Jumped({ caught: $.model.unread })),
    JumpRequested: ($) =>
      $.evolve({ pinned: true, unread: 0, jump: (n) => n + 1 }).emit(NewItemsEvents.Jumped({ caught: $.model.unread })),
    Announced: ($, { count }) => $.evolve({ announced: count })
  },
  parts: (p, model) => ({
    unread: model.unread,
    lastUnread: model.lastUnread,
    pinned: model.pinned,
    announced: model.announced,
    /** `scrollProps`: the scroller. */
    scroll: p.part((b) =>
      b
        .attr("tabindex", "0")
        .attr("style", "overflow-anchor:none")
        .onMount(
          NewItemsScroll({
            itemCount: p.props.itemCount,
            anchor: p.props.anchor,
            threshold: p.props.threshold,
            jump: model.jump,
            handle: p.props.handle
          })
        )
    ),
    /** The pill's wrapper. */
    pillRoot: p.part((b) => b.onMount(Announce({ count: model.unread }))),
    /** The pill's button. */
    pillButton: p.part("button", (b) => b.on("click", NewItemsMessage.PressedPill()))
  })
})

const defaultLabel = (n: number) => `${n} new ${n === 1 ? "item" : "items"}`

export interface NewItemsPillOptions {
  readonly label?: ((count: number) => string) | undefined
  readonly max?: number | undefined
  readonly className?: string | undefined
}

type NewItemsParts = Parameters<Parameters<typeof NewItemsState>[1]["view"]>[0]

export interface NewItemsView<M> {
  readonly unread: number
  readonly pinned: boolean
  /** Apply to the scroll container (`scrollProps`): `view.scroll(h.div.class("overflow-y-auto"))`. */
  readonly scroll: (builder: any) => any
  /** `<NewItemsPill>`: place it in a `relative` wrapper beside the scroller. */
  readonly pill: (options?: NewItemsPillOptions) => ReturnType<Html.H<M>["div"]["attr"]>
}

export interface NewItemsOptions<M, C> {
  /** Tells two instances in one view apart. */
  readonly key?: string | undefined
  readonly itemCount: number
  readonly anchor?: NewItemsAnchor | undefined
  readonly threshold?: number | undefined
  /** `onJump`: the pill was pressed. */
  readonly onJump?: ((caught: number) => M | undefined) | undefined
  readonly view: (view: NewItemsView<M>) => C
}

/**
 * `useNewItems` and `NewItemsPill` together: a scroller that counts items
 * that arrive while the reader is away from the pinned end, and the pill that
 * offers to jump back.
 */
export const NewItems = <M, C>(
  h: Html.H<M>,
  options: NewItemsOptions<M, C>
) => {
  const anchor = options.anchor ?? "top"
  return NewItemsState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { itemCount: options.itemCount, anchor, threshold: options.threshold ?? 24, handle: options.key ?? "" },
    onEmit: { Jumped: ({ caught }: { caught: number }) => options.onJump?.(caught) },
    view: (parts: NewItemsParts) =>
      options.view({
        unread: parts.unread,
        pinned: parts.pinned,
        scroll: parts.scroll as any,
        pill: (pillOptions = {}) => pill(h, parts, anchor, pillOptions) as any
      })
  } as any)
}

const pill = <M>(h: Html.H<M>, parts: NewItemsParts, anchor: NewItemsAnchor, options: NewItemsPillOptions) => {
  const reduced = reducedMotion()
  const label = options.label ?? defaultLabel
  const max = options.max ?? 99
  const phrase = (n: number) => (n > max ? `${max}+ new items` : label(n))
  const present = parts.unread > 0
  const text = phrase(present ? parts.unread : parts.lastUnread)
  const off = anchor === "bottom" ? 10 : -10

  const button = Presence(h as any, {
    key: "pill",
    props: presence({
      present,
      initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: off },
      animate: { opacity: 1, scale: 1, y: 0 },
      exit: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: off * 0.5 },
      exitTransition: reduced ? INSTANT : { duration: 0.16, ease: EASE },
      transition: reduced ? INSTANT : { ...ARRIVE, opacity: { duration: 0.16, ease: EASE } }
    }),
    view: (p: any) => (
      p
        .element(
          parts.pillButton(
            h.button
              .attr("type", "button")
              .attr("aria-label", text)
              .attr(
                "class",
                "pointer-events-auto inline-flex h-8 select-none items-center gap-1.5 rounded-md border border-border bg-card pl-2 pr-2.5 text-[0.7813rem] font-medium text-card-foreground shadow-lg outline-none transition-shadow duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
              )
          )
        )
        ?.children(
          (h.svg as any)
            .attrs({
              width: "14",
              height: "14",
              viewBox: "0 0 256 256",
              fill: "none",
              "aria-hidden": "true",
              class: anchor === "bottom" ? "rotate-180" : ""
            })
            .children(
              h.line.attrs({
                x1: "128",
                y1: "216",
                x2: "128",
                y2: "48",
                stroke: "currentColor",
                "stroke-width": "16",
                "stroke-linecap": "round"
              } as any),
              h.polyline.attrs({
                points: "56 120 128 48 200 120",
                stroke: "currentColor",
                "stroke-width": "16",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
              } as any)
            ),
          h.span.class("tabular-nums").attr("aria-hidden", "true").children(text)
        ) ?? View.text(""))
  } as any)

  return parts.pillRoot(
    h.div.attr(
      "class",
      `pointer-events-none absolute inset-x-0 z-10 flex justify-center ${anchor === "bottom" ? "bottom-2" : "top-2"} ${options.className ?? ""}`
    )
  ).children(
    button as any,
    h.span
      .attr("role", "status")
      .attr("aria-live", "polite")
      .class("sr-only")
      .children(parts.announced > 0 ? phrase(parts.announced) : "")
  )
}

import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, reducedMotion } from "@/lib/motion"
import { Timer } from "./_motion-small-b"
import { behavior } from "./_motion-small.ts"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const SETTLE = 420
const RELEASE = 900

export type ScrollSpySection = {
  id: string
  label: string
}

const Section = Schema.Struct({ id: Schema.String, label: Schema.String })

const SpyMessage = UiSchema.TaggedEnum({
  /** The mount is running: the first `onChange` fires with the starting section. */
  Started: {},
  /** The measured (or clicked) section changed. */
  Active: { id: Schema.String },
  /** The settle timer for the screen-reader announcement ran out. */
  Announced: { token: Schema.String }
})

export const ScrollSpyEvents = UiSchema.TaggedEnum({
  Changed: { id: Schema.String }
})

/**
 * `useScrollSpy`'s effects: the scroll, resize and observer listeners that
 * measure which section sits on the reading line, and the link clicks that
 * scroll to a section and hold the choice (`lock`) until the scroll lands or
 * the user takes over.
 */
const Spy = behavior(
  "IxScrollSpy",
  { ids: Schema.String, offset: Schema.Number, rootId: Schema.String, reduced: Schema.Boolean },
  ({ node, args, send: report }) => {
    const send = (message: typeof SpyMessage.Type) => report(message as never)
    const ids = JSON.parse(args.ids) as Array<string>
    const { offset, reduced } = args
    const rootOf = () => (args.rootId === "" ? null : document.getElementById(args.rootId))

    let frame = 0
    let lock: string | null = null
    let lockTimer: ReturnType<typeof setTimeout> | null = null
    let reported = ids[0] ?? ""

    const measure = () => {
      if (ids.length === 0) return ""
      const container = rootOf()

      const viewport = container ? container.clientHeight : window.innerHeight
      const top = container ? container.scrollTop : window.scrollY
      const max = container
        ? container.scrollHeight - container.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight
      const ratio = max > 0 ? Math.min(1, Math.max(0, top / max)) : 1

      const line = (container ? container.getBoundingClientRect().top : 0) +
        offset +
        ratio * Math.max(0, viewport - offset - 1)

      let current = ""
      let last = ""

      for (const id of ids) {
        const target = document.getElementById(id)
        if (!target) continue
        last = id
        if (!current) current = id
        if (target.getBoundingClientRect().top <= line + 1) current = id
      }

      const atEnd = container
        ? container.scrollTop + container.clientHeight >= container.scrollHeight - 2
        : window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2

      return atEnd && last ? last : current
    }

    const release = () => {
      lock = null
      if (lockTimer) {
        clearTimeout(lockTimer)
        lockTimer = null
      }
    }

    const setActive = (id: string) => {
      if (reported === id) return
      reported = id
      send(SpyMessage.Active({ id }))
    }

    const sync = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const next = measure()
        if (!next) return
        if (lock) {
          if (lock === next) release()
          return
        }
        setActive(next)
      })
    }

    const scrollTo = (id: string) => {
      const target = document.getElementById(id)
      if (!target) return

      lock = id
      setActive(id)

      const container = rootOf()
      const behavior: ScrollBehavior = reduced ? "auto" : "smooth"
      const rect = target.getBoundingClientRect()

      const viewport = container ? container.clientHeight : window.innerHeight
      const max = container
        ? Math.max(0, container.scrollHeight - container.clientHeight)
        : Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      const H = container
        ? rect.top - container.getBoundingClientRect().top + container.scrollTop
        : rect.top + window.scrollY
      const usable = Math.max(0, viewport - offset - 1)
      const top = max > 0 ? Math.min(max, Math.max(0, (H - offset) / (1 + usable / max))) : 0

      if (container) container.scrollTo({ top, behavior })
      else window.scrollTo({ top, behavior })

      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1")
      target.focus({ preventScroll: true })

      if (lockTimer) clearTimeout(lockTimer)
      lockTimer = setTimeout(() => {
        lock = null
        lockTimer = null
        sync()
      }, RELEASE)
    }

    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href^='#']") : null
      if (!link || !node.contains(link)) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
      const id = (link.getAttribute("href") ?? "").slice(1)
      if (!ids.includes(id)) return
      event.preventDefault()
      scrollTo(id)
    }

    const container = rootOf()
    const scroller: EventTarget = container ?? window
    const abandon = () => {
      if (lock) release()
    }

    node.addEventListener("click", onClick)
    scroller.addEventListener("scroll", sync, { passive: true })
    window.addEventListener("resize", sync)
    window.addEventListener("wheel", abandon, { passive: true })
    window.addEventListener("touchstart", abandon, { passive: true })

    const observer = new ResizeObserver(sync)
    observer.observe(container ?? document.documentElement)
    for (const id of ids) {
      const target = document.getElementById(id)
      if (target) observer.observe(target)
    }

    send(SpyMessage.Started())
    sync()

    return () => {
      node.removeEventListener("click", onClick)
      scroller.removeEventListener("scroll", sync)
      window.removeEventListener("resize", sync)
      window.removeEventListener("wheel", abandon)
      window.removeEventListener("touchstart", abandon)
      observer.disconnect()
      cancelAnimationFrame(frame)
      frame = 0
      if (lockTimer) clearTimeout(lockTimer)
    }
  }
)

/**
 * Keeps the active chip inside the strip: when the active section changes,
 * scrolls the list sideways just far enough to show its chip.
 */
const KeepChipInView = Mount.make(
  "IxScrollSpyChip",
  { args: { index: Schema.Number, reduced: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const run = (index: number, reduced: boolean) => {
        const chip = node.children[index]
        if (!(chip instanceof HTMLElement)) return
        const listRect = node.getBoundingClientRect()
        const chipRect = chip.getBoundingClientRect()
        const delta = chipRect.left < listRect.left
          ? chipRect.left - listRect.left
          : chipRect.right > listRect.right
          ? chipRect.right - listRect.right
          : 0
        if (Math.abs(delta) < 1) return
        node.scrollTo({ left: node.scrollLeft + delta, behavior: reduced ? "auto" : "smooth" })
      }
      run(args.index, args.reduced)
      let last = args
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.index !== last.index || next.reduced !== last.reduced) run(next.index, next.reduced)
          last = next
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const SpyState = Html.component({
  name: "IxScrollSpy",
  props: Schema.Struct({
    sections: Schema.Array(Section),
    offset: Schema.Number,
    rootId: Schema.String,
    label: Schema.String,
    className: Schema.String
  }),
  model: Schema.Struct({ activeId: Schema.String, announce: Schema.String, seq: Schema.Number }),
  message: SpyMessage,
  events: ScrollSpyEvents
}).make({
  init: ($) => ({ activeId: $.props.sections[0]?.id ?? "", announce: "", seq: 0 }),
  update: {
    Started: ($) => ($.model.activeId ? $.emit(ScrollSpyEvents.Changed({ id: $.model.activeId })) : $.model),
    Active: ($, { id }) =>
      id === $.model.activeId
        ? $.model
        : $.evolve({ activeId: id, seq: (n: number) => n + 1 }).emit(ScrollSpyEvents.Changed({ id })),
    Announced: ($, { token }) => {
      if (token !== String($.model.seq)) return $.model
      const item = $.props.sections.find((s) => s.id === $.model.activeId)
      return $.evolve({ announce: item ? item.label : "" })
    }
  },
  view: (h, model) => {
    const { sections, offset, rootId, label, className } = h.props
    const reduced = reducedMotion()
    const thumbId = h.id("ix-scroll-spy-thumb")
    const activeIndex = sections.findIndex((s) => s.id === model.activeId)
    const thumb = { layoutId: thumbId, transition: CELL }

    return h.nav
      .attr("aria-label", label)
      .attr("class", `w-full ${className}`)
      .onMount(
        Spy({
          ids: JSON.stringify(sections.map((s) => s.id)),
          offset,
          rootId,
          reduced
        })
      )
      .children(
        h.div
          .attr("class", "rounded-lg bg-muted p-1 shadow-inner")
          .onMount(
            // The first active section is not announced, as in the original: its
            // effect returns before the timer on the first run. `seq` counts changes.
            Timer({ token: String(model.seq), ms: model.seq === 0 ? -1 : SETTLE }).pipe(
              Mount.map(({ token }) => SpyMessage.Announced({ token }))
            )
          )
          .children(
            h.ol
              .attr("class", "flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden")
              .onMount(KeepChipInView({ index: activeIndex, reduced }))
              .children(
                sections.map((section) => {
                  const active = section.id === model.activeId
                  return h.li
                    .key(section.id)
                    .attr("class", "relative flex-[1_0_auto]")
                    .children(
                      active
                        ? (reduced
                          ? h.span.key("thumb")
                          : h.span.key("thumb").onMount(motion(thumb)))
                          .attr("aria-hidden", "true")
                          .attr("class", "absolute inset-0 rounded-md bg-primary")
                        : "",
                      h.a
                        .key("link")
                        .attr("href", `#${section.id}`)
                        .attr("aria-current", active ? "location" : undefined)
                        .attr(
                          "class",
                          "group relative flex h-7 w-full items-center justify-center rounded-md px-2.5 text-[0.7813rem] outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                        )
                        .children(
                          h.span
                            .attr("class", "relative grid")
                            .children(
                              h.span
                                .key("widest")
                                .attr("aria-hidden", "true")
                                .attr("class", "invisible col-start-1 row-start-1 whitespace-nowrap font-medium")
                                .children(section.label),
                              h.span
                                .key("label")
                                .attr(
                                  "class",
                                  `col-start-1 row-start-1 whitespace-nowrap transition-colors duration-fast ${
                                    active
                                      ? "font-medium text-primary-foreground"
                                      : "text-muted-foreground group-hover:text-foreground"
                                  }`
                                )
                                .children(section.label)
                            )
                        )
                    )
                })
              )
          ),
        h.p.attr("aria-live", "polite").attr("class", "sr-only").children(model.announce)
      )
  }
})

export interface ScrollSpyOptions<M> {
  /** Tells two spies in one view apart. */
  readonly key?: string | undefined
  readonly sections: ReadonlyArray<ScrollSpySection>
  readonly offset?: number | undefined
  /** `root`: the id of the scroll container, instead of the window. */
  readonly rootId?: string | undefined
  readonly onChange?: ((id: string) => M | undefined) | undefined
  readonly label?: string | undefined
  readonly className?: string | undefined
}

/**
 * A strip of section links that follows the page as it scrolls, with a thumb
 * that glides to the active link.
 */
export const ScrollSpy = <M>(h: Html.H<M>, options: ScrollSpyOptions<M>) =>
  SpyState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      sections: options.sections.map((s) => ({ id: s.id, label: s.label })),
      offset: options.offset ?? 96,
      rootId: options.rootId ?? "",
      label: options.label ?? "On this page",
      className: options.className ?? ""
    },
    onEmit: { Changed: ({ id }: { id: string }) => options.onChange?.(id) }
  } as any)

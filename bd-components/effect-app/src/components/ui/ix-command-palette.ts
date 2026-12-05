import { animate, motionValue, type AnimationPlaybackControls, type MotionValue } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, firstStyle, reducedMotion } from "@/lib/motion"
import { reactTask } from "@/lib/react-task"
import { behavior, freeze, lockScroll, topLayerStyle } from "./_motion-overlay"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const BOUNDARY = /[\s\-_/.:]/
const ROW = 36
const GAP = 2
const PAD = 5

const LAYER_EASE = [0.23, 1, 0.32, 1] as const
const LAYER_OUT = [0.4, 0, 1, 1] as const
const PANEL = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 } as const

export interface CommandItem {
  readonly id: string
  readonly label: string
  readonly hint?: string | undefined
  readonly keywords?: string | undefined
  readonly shortcut?: ReadonlyArray<string> | undefined
}

const ItemData = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  hint: Schema.optional(Schema.String),
  keywords: Schema.optional(Schema.String),
  shortcut: Schema.optional(Schema.Array(Schema.String))
})

const scoreOne = (text: string, query: string): number => {
  const t = text.toLowerCase()
  let cursor = 0
  let total = 0
  let streak = 0
  for (let i = 0; i < query.length; i++) {
    const at = t.indexOf(query[i], cursor)
    if (at < 0) return -1
    streak = at === cursor && i > 0 ? streak + 1 : 0
    total += 2 + streak * 4
    if (at === 0) total += 12
    else if (BOUNDARY.test(t[at - 1])) total += 8
    cursor = at + 1
  }
  return total
}

const rank = <T extends { readonly label: string; readonly keywords?: string | undefined }>(
  items: ReadonlyArray<T>,
  query: string
): ReadonlyArray<T> => {
  const q = query.trim().toLowerCase()
  if (!q) return items
  const scored: Array<{ item: T; score: number; order: number }> = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const direct = scoreOne(item.label, q)
    const aliased = item.keywords ? scoreOne(item.keywords, q) - 3 : -1
    const best = Math.max(direct, item.keywords ? aliased : -1)
    if (best < 0) continue
    scored.push({ item, score: best - item.label.length * 0.05, order: i })
  }
  scored.sort((a, b) => b.score - a.score || a.order - b.order)
  return scored.map((s) => s.item)
}

const PaletteMessage = UiSchema.TaggedEnum({
  Query: { value: Schema.String },
  Pin: { id: Schema.String },
  Reset: {},
  Select: { id: Schema.String },
  Dismiss: {},
  Shown: {},
  Exited: {}
})

export const CommandPaletteEvents = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
  Dismissed: {}
})

interface Row {
  node: HTMLElement
  /** Where the row sat in the viewport when it was last measured, and the list's scroll then. */
  top: number
  scroll: number
  y: MotionValue<number>
  controls: AnimationPlaybackControls | undefined
  stop: () => void
}

/**
 * The surface: `useCommandPalette`'s handlers, the list's `layout="position"`
 * animation, and the live region. On the surface root, whose input and list
 * are found by role. Keys on the input move the active row (and scroll it
 * into view), Enter runs it and Escape dismisses. Pointer moves activate the
 * row under a moving pointer; a click runs a row. Each re-render measures the
 * rows again: a row whose place changed springs from where it was seen to
 * where it is.
 */
const SurfaceEffects = behavior(
  "IxPaletteSurface",
  {
    ids: Schema.String,
    activeId: Schema.String,
    query: Schema.String,
    count: Schema.Number,
    emptyLabel: Schema.String,
    reduced: Schema.Boolean,
    autoFocus: Schema.Boolean,
    overlaid: Schema.Boolean
  },
  ({ node: surface, args, send }) => {
    const input = () => surface.querySelector<HTMLInputElement>("input[role=combobox]")
    const list = () => surface.querySelector<HTMLElement>("ul[role=listbox]")
    const live = () => surface.querySelector<HTMLElement>("[role=status]")
    let current = args
    let last: typeof args | undefined
    let ids: ReadonlyArray<string> = JSON.parse(args.ids)
    let pointer = { x: -1, y: -1 }
    const rows = new Map<string, Row>()

    const activeIndex = () => ids.indexOf(current.activeId)
    const reveal = (index: number) => {
      const ul = list()
      const row = ul?.children[index]
      if (!ul || !(row instanceof HTMLElement)) return
      const top = row.offsetTop - PAD
      const bottom = row.offsetTop + row.offsetHeight + PAD
      if (top < ul.scrollTop) ul.scrollTop = top
      else if (bottom > ul.scrollTop + ul.clientHeight) ul.scrollTop = bottom - ul.clientHeight
    }
    const jump = (index: number) => {
      if (ids.length === 0) return
      const next = Math.max(0, Math.min(ids.length - 1, index))
      send(PaletteMessage.Pin({ id: ids[next] }))
      reveal(next)
    }
    const move = (delta: number) => {
      if (ids.length === 0) return
      const at = activeIndex()
      const from = at < 0 ? 0 : at
      jump((from + delta + ids.length) % ids.length)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target !== input()) return
      if (event.key === "ArrowDown") {
        event.preventDefault()
        move(1)
      } else if (event.key === "ArrowUp") {
        event.preventDefault()
        move(-1)
      } else if (event.key === "Home") {
        event.preventDefault()
        jump(0)
      } else if (event.key === "End") {
        event.preventDefault()
        jump(ids.length - 1)
      } else if (event.key === "Enter") {
        event.preventDefault()
        const id = ids[activeIndex()]
        if (id !== undefined) send(PaletteMessage.Select({ id }))
      } else if (event.key === "Escape") {
        event.preventDefault()
        send(PaletteMessage.Dismiss())
      }
    }
    const onInput = (event: Event) => {
      if (event.target !== input()) return
      send(PaletteMessage.Query({ value: (event.target as HTMLInputElement).value }))
    }
    const rowIndex = (event: Event): number => {
      const ul = list()
      const target = event.target
      if (ul === null || !(target instanceof Element)) return -1
      const row = target.closest("[role=option]")
      if (row === null || row.parentElement !== ul) return -1
      return Array.from(ul.children).indexOf(row)
    }
    const onPointerMove = (event: PointerEvent) => {
      const index = rowIndex(event)
      if (index < 0) return
      if (event.clientX === pointer.x && event.clientY === pointer.y) return
      pointer = { x: event.clientX, y: event.clientY }
      const id = ids[index]
      // `setPinned` in the original's pointer handler: rendered a task later.
      if (id !== undefined && id !== current.activeId) reactTask(() => send(PaletteMessage.Pin({ id })))
    }
    const onClick = (event: MouseEvent) => {
      const index = rowIndex(event)
      if (index < 0) return
      const id = ids[index]
      if (id !== undefined) send(PaletteMessage.Select({ id }))
    }
    const onMouseDown = (event: MouseEvent) => {
      const ul = list()
      if (ul !== null && event.target instanceof Node && ul.contains(event.target)) event.preventDefault()
    }
    surface.addEventListener("keydown", onKeyDown)
    surface.addEventListener("input", onInput)
    surface.addEventListener("pointermove", onPointerMove)
    surface.addEventListener("click", onClick)
    surface.addEventListener("mousedown", onMouseDown)

    // --- `layout="position"`: a row that moved springs from where it was ---
    // motion measures in viewport coordinates and the list is not a
    // `layoutScroll` container, so the scroll of the list counts as movement
    // when it differs between the last measure and this one.
    const layout = (animated: boolean, scrollBefore: number) => {
      const ul = list()
      if (ul === null) return
      const origin = ul.getBoundingClientRect().top
      const seen = new Set<Element>()
      for (const child of Array.from(ul.children)) {
        if (!(child instanceof HTMLElement)) continue
        seen.add(child)
        const key = child.id
        const top = origin + child.offsetTop - ul.scrollTop
        const row = rows.get(key)
        if (row === undefined || row.node !== child) {
          row?.stop()
          const y = motionValue(0)
          const stop = y.on("change", (value: number) => {
            child.style.transform = value === 0 ? "" : `translateY(${value}px)`
          })
          rows.set(key, { node: child, top, scroll: ul.scrollTop, y, controls: undefined, stop })
          continue
        }
        const seenAt = row.top - (scrollBefore - row.scroll)
        if (animated && Math.abs(seenAt - top) > 0.01) {
          const visual = seenAt + row.y.get()
          row.controls?.stop()
          row.y.set(visual - top)
          row.controls = animate(row.y, 0, CELL as never)
        }
        row.top = top
        row.scroll = ul.scrollTop
      }
      for (const [key, row] of rows) {
        if (!seen.has(row.node)) {
          row.controls?.stop()
          row.stop()
          rows.delete(key)
        }
      }
    }

    // --- the live region, 400ms after the count or the empty label changes ---
    let liveTimer: ReturnType<typeof setTimeout> | null = null
    const announce = () => {
      if (liveTimer !== null) clearTimeout(liveTimer)
      const { count, emptyLabel } = current
      liveTimer = setTimeout(() => {
        const node = live()
        if (!node) return
        node.textContent = count === 0 ? emptyLabel : `${count} ${count === 1 ? "command" : "commands"} available`
      }, 400)
    }

    const run = (prev: typeof args | undefined, next: typeof args) => {
      current = next
      const scrollBefore = list()?.scrollTop ?? 0
      if (prev === undefined || prev.ids !== next.ids) ids = JSON.parse(next.ids)
      if (prev === undefined) {
        if (next.autoFocus && !next.overlaid) input()?.focus({ preventScroll: true })
        if (!next.overlaid) announce()
      } else if (prev.count !== next.count || prev.emptyLabel !== next.emptyLabel) {
        announce()
      }
      if (prev !== undefined && prev.query !== next.query) {
        const ul = list()
        if (ul) ul.scrollTop = 0
      }
      layout(!next.reduced && prev !== undefined, scrollBefore)
    }
    run(undefined, args)
    last = args

    const cleanup = (() => {
      if (liveTimer !== null) clearTimeout(liveTimer)
      for (const row of rows.values()) {
        row.controls?.stop()
        row.stop()
      }
      rows.clear()
      surface.removeEventListener("keydown", onKeyDown)
      surface.removeEventListener("input", onInput)
      surface.removeEventListener("pointermove", onPointerMove)
      surface.removeEventListener("click", onClick)
      surface.removeEventListener("mousedown", onMouseDown)
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      const previous = last
      last = next
      run(previous, next)
    }
    return cleanup
  },
  { restart: "update" }
)

const variants = (reduced: boolean) =>
  reduced
    ? {
      backdrop: {
        closed: { opacity: 0 },
        open: { target: { opacity: 1 }, transition: { duration: 0 } },
        gone: { target: { opacity: 0 }, transition: { duration: 0 } }
      },
      panel: {
        closed: { opacity: 0 },
        open: { target: { opacity: 1 }, transition: { duration: 0 } },
        gone: { target: { opacity: 0 }, transition: { duration: 0 } }
      }
    }
    : {
      backdrop: {
        closed: { opacity: 0 },
        open: { target: { opacity: 1 }, transition: { duration: 0.2, ease: LAYER_EASE } },
        gone: { target: { opacity: 0 }, transition: { duration: 0.15, ease: LAYER_OUT } }
      },
      panel: {
        closed: { opacity: 0, scale: 0.96, y: 12 },
        open: {
          target: { opacity: 1, scale: 1, y: 0 },
          transition: { ...PANEL, opacity: { duration: 0.16, ease: LAYER_EASE } }
        },
        gone: {
          target: { opacity: 0, scale: 0.98, y: 6 },
          transition: { duration: 0.15, ease: LAYER_OUT }
        }
      }
    }

const closedStyle = (reduced: boolean) => ({
  backdrop: { opacity: "0" },
  panel: reduced ? { opacity: "0" } : { opacity: "0", transform: "translateY(12px) scale(0.96)" }
})

/**
 * `PaletteLayer`: on the layer, whose children are the scrim and the panel
 * wrapper. While open: Escape (capture, so it wins over the input's own),
 * and the page's scroll locked. A press on the layer itself dismisses (the
 * scrim covers the layer, so only the original's own gaps reach it). The
 * enter and exit animations are the layer's variants, and an exit reports
 * once the scrim and the panel have both finished.
 */
const LayerEffects = behavior(
  "IxPaletteLayer",
  { present: Schema.Boolean, reduced: Schema.Boolean },
  ({ node: layer, args, send }) => {
    const backdrop = layer.children[0] as HTMLElement
    const panel = layer.children[1] as HTMLElement
    let current = args
    let last: typeof args | undefined
    const dismiss = () => send(PaletteMessage.Dismiss())

    const onPointerDown = (event: PointerEvent) => {
      if (event.target !== layer) return
      dismiss()
    }
    layer.addEventListener("pointerdown", onPointerDown)

    let undoKeys: (() => void) | undefined
    let undoLock: (() => void) | undefined
    let running: Array<AnimationPlaybackControls> = []
    let generation = 0
    const play = (to: "open" | "gone", from?: "closed") => {
      const id = ++generation
      for (const controls of running) controls.stop()
      const v = variants(current.reduced)
      if (from === "closed") {
        animate(backdrop, v.backdrop.closed as never, { duration: 0 } as never)
        animate(panel, v.panel.closed as never, { duration: 0 } as never)
      }
      running = [
        animate(backdrop, v.backdrop[to].target as never, v.backdrop[to].transition as never),
        animate(panel, v.panel[to].target as never, v.panel[to].transition as never)
      ]
      if (to === "gone") {
        Promise.all(running.map((controls) => controls.finished)).then(
          () => {
            if (id === generation) send(PaletteMessage.Exited())
          },
          () => undefined
        )
      }
    }

    const run = (prev: typeof args | undefined, next: typeof args) => {
      const openChanged = prev === undefined || prev.present !== next.present
      if (openChanged) {
        undoKeys?.()
        undoLock?.()
        undoKeys = undoLock = undefined
      }
      current = next
      if (openChanged && next.present) {
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return
          event.preventDefault()
          event.stopPropagation()
          dismiss()
        }
        document.addEventListener("keydown", onKeyDown, true)
        undoKeys = () => document.removeEventListener("keydown", onKeyDown, true)
        undoLock = lockScroll()
        send(PaletteMessage.Reset())
      }
      if (prev === undefined) {
        send(PaletteMessage.Shown())
        play("open", "closed")
      } else if (openChanged) {
        play(next.present ? "open" : "gone")
      }
    }
    run(undefined, args)
    last = args

    const cleanup = (() => {
      generation++
      for (const controls of running) controls.stop()
      layer.removeEventListener("pointerdown", onPointerDown)
      undoKeys?.()
      undoLock?.()
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      const previous = last
      last = next
      run(previous, next)
    }
    void panel
    return cleanup
  },
  { restart: "update" }
)

const PaletteState = Html.component({
  name: "IxCommandPalette",
  props: Schema.Struct({
    items: Schema.Array(ItemData),
    overlaid: Schema.Boolean,
    open: Schema.Boolean,
    emptyLabel: Schema.String,
    autoFocus: Schema.Boolean
  }),
  model: Schema.Struct({
    query: Schema.String,
    pinned: Schema.NullOr(Schema.String),
    shown: Schema.Boolean
  }),
  message: PaletteMessage,
  events: CommandPaletteEvents
}).make({
  init: () => ({ query: "", pinned: null, shown: false }),
  update: {
    Query: ($, { value }) => $.evolve({ query: value }),
    Pin: ($, { id }) => $.evolve({ pinned: id }),
    Reset: ($) => ($.model.query === "" ? $.model : $.evolve({ query: "" })),
    Select: ($, { id }) => $.emit(CommandPaletteEvents.Selected({ id })),
    Dismiss: ($) => $.emit(CommandPaletteEvents.Dismissed()),
    Shown: ($) => $.evolve({ shown: true }),
    Exited: ($) => $.evolve({ shown: false })
  },
  parts: (p, model) => {
    const results = rank(p.props.items, model.query)
    const activeId = results.some((r) => r.id === model.pinned) ? model.pinned : (results[0]?.id ?? null)
    const reduced = reducedMotion()
    return {
      results,
      activeId,
      query: model.query,
      rendered: p.props.overlaid ? p.props.open || model.shown : true,
      surface: p.part((b: any) =>
        b.onMount(
          SurfaceEffects({
            ids: JSON.stringify(results.map((r) => r.id)),
            activeId: activeId ?? "",
            query: model.query,
            count: results.length,
            emptyLabel: p.props.emptyLabel,
            reduced,
            autoFocus: p.props.autoFocus,
            overlaid: p.props.overlaid
          }).pipe(Mount.map((message: unknown) => message))
        )
      ),
      layer: p.part((b: any) =>
        b.onMount(
          LayerEffects({ present: p.props.open, reduced }).pipe(Mount.map((message: unknown) => message))
        )
      )
    }
  }
})

export interface CommandPaletteOptions<M> {
  /** Tells two palettes in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<CommandItem>
  readonly onSelect: (item: CommandItem) => M | undefined
  readonly onDismiss?: (() => M | undefined) | undefined
  /** Set (true or false) to float the palette over a scrim; leave out to render it in place. */
  readonly open?: boolean | undefined
  readonly placeholder?: string | undefined
  readonly emptyLabel?: string | undefined
  readonly label?: string | undefined
  readonly maxRows?: number | undefined
  readonly autoFocus?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A command palette: a filter input over a ranked list, with arrow-key
 * movement, pointer activation and springing rows, in place or floating over
 * a scrim.
 */
export const CommandPalette = <M>(h: Html.H<M>, options: CommandPaletteOptions<M>) => {
  const uid = h.id("ix-command-palette", options.key)
  const reduced = reducedMotion()
  const placeholder = options.placeholder ?? "Search commands"
  const emptyLabel = options.emptyLabel ?? "No command matches"
  const label = options.label ?? "Command palette"
  const maxRows = options.maxRows ?? 6
  const className = options.className ?? ""
  const overlaid = options.open !== undefined
  const rows = Math.max(1, Math.min(maxRows, options.items.length))
  const height = PAD * 2 + rows * ROW + (rows - 1) * GAP
  const first = closedStyle(reduced)
  const emptyMotion = {
    initial: reduced ? (false as const) : { opacity: 0 },
    animate: { opacity: 1 },
    transition: reduced ? { duration: 0 } : CROSSFADE
  }
  return PaletteState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      items: options.items.map((item) => ({
        id: item.id,
        label: item.label,
        ...(item.hint === undefined ? {} : { hint: item.hint }),
        ...(item.keywords === undefined ? {} : { keywords: item.keywords }),
        ...(item.shortcut === undefined ? {} : { shortcut: [...item.shortcut] })
      })),
      overlaid,
      open: options.open ?? false,
      emptyLabel,
      autoFocus: options.autoFocus ?? false
    },
    onEmit: {
      Selected: ({ id }: { id: string }) => {
        const item = options.items.find((candidate) => candidate.id === id)
        return item === undefined ? undefined : options.onSelect(item)
      },
      Dismissed: () => options.onDismiss?.()
    },
    view: (parts: any) => {
      const results = parts.results as ReadonlyArray<typeof ItemData.Type>
      const activeId = parts.activeId as string | null
      const query = parts.query as string
      const count = results.length
      const surface = parts.surface(
        h.div.attr(
          "class",
          `overflow-hidden rounded-xl border border-border bg-card text-card-foreground ${
            overlaid ? "w-full max-w-[32.5rem] shadow-lg" : ""
          } ${className}`
        )
      ).children(
        h.div.attr("class", "flex h-11 items-center gap-2.5 border-b border-border px-3").children(
          h.svg
            .attrs({
              viewBox: "0 0 16 16",
              class: "size-[0.875rem] shrink-0 text-muted-foreground",
              fill: "none",
              stroke: "currentColor",
              "stroke-width": "1.4",
              "stroke-linecap": "round",
              "aria-hidden": "true"
            })
            .children(
              h.circle.attrs({ cx: "7", cy: "7", r: "4.25" }),
              h.path.attrs({ d: "M10.2 10.2 13.5 13.5" })
            ),
          h.input
            .attr("type", "text")
            .attr("role", "combobox")
            .attr("aria-label", label)
            .attr("aria-expanded", "true")
            .attr("aria-controls", `${uid}-list`)
            .attr("aria-autocomplete", "list")
            .attr("aria-activedescendant", activeId ? `${uid}-${activeId}` : undefined)
            .attr("autocomplete", "off")
            .attr("spellcheck", "false")
            .attr("placeholder", placeholder)
            .value(query)
            .attr(
              "class",
              "h-full min-w-0 flex-1 bg-transparent text-[0.8438rem] text-foreground outline-none placeholder:text-muted-foreground/70"
            ),
          h.span
            .attr("class", "min-w-[3ch] shrink-0 text-right font-mono text-[0.5938rem] tabular-nums text-muted-foreground")
            .children(`${count}`)
        ),
        h.div.attr("class", "relative").style({ height: `${height}px` }).children(
          h.ul
            .attr("id", `${uid}-list`)
            .attr("role", "listbox")
            .attr("aria-label", label)
            .attr(
              "class",
              "absolute inset-0 flex flex-col gap-[0.125rem] overflow-y-auto overscroll-contain p-[0.3125rem] [scrollbar-gutter:stable]"
            )
            .children(
              results.map((item) => {
                const active = item.id === activeId
                const fade = {
                  initial: false as const,
                  animate: { opacity: active ? 1 : 0 },
                  transition: reduced ? { duration: 0 } : CROSSFADE
                }
                return h.li
                  .key(item.id)
                  .attr("id", `${uid}-${item.id}`)
                  .attr("role", "option")
                  .attr("aria-selected", `${active}`)
                  .attr("class", "relative flex h-9 shrink-0 cursor-default items-center rounded-md px-2.5")
                  .children(
                    h.span
                      .attr("aria-hidden", "true")
                      .attr("class", "absolute inset-0 rounded-md bg-muted")
                      .style(freeze(`${uid}-${item.id}`, "fade", () => firstStyle(fade)))
                      .onMount(motion(fade)),
                    h.span.attr("class", "relative flex min-w-0 flex-1 items-center gap-2.5").children(
                      h.span.attr("class", "truncate text-[0.8125rem] font-medium text-foreground").children(item.label),
                      item.hint
                        ? h.span
                          .attr("class", "hidden shrink-0 text-[0.7188rem] text-muted-foreground sm:inline")
                          .children(item.hint)
                        : null,
                      item.shortcut
                        ? h.span.attr("class", "ml-auto flex shrink-0 items-center gap-1").children(
                          item.shortcut.map((key) =>
                            h.span
                              .key(key)
                              .attr(
                                "class",
                                "flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-sm border border-border px-1 font-mono text-[0.5938rem] tabular-nums text-muted-foreground"
                              )
                              .children(key)
                          )
                        )
                        : null
                    )
                  )
              })
            ),
          count === 0
            ? h.p
              .attr(
                "class",
                "pointer-events-none absolute inset-0 flex items-center justify-center px-3 text-center text-[0.7813rem] text-muted-foreground"
              )
              .style(firstStyle(emptyMotion))
              .onMount(motion(emptyMotion))
              .children(emptyLabel)
            : null
        ),
        h.span.attr("role", "status").attr("aria-live", "polite").attr("class", "sr-only")
      )
      if (!overlaid) return surface
      return h.div.attr("class", "contents").children(
        parts.rendered
          ? parts.layer(
            h.div
              .key("palette-layer")
              .attr("class", "fixed inset-0 z-50 flex items-center justify-center p-4")
              .popover("manual", true)
              .style(topLayerStyle({ padding: false }))
          ).children(
            h.div.attr("aria-hidden", "true").attr("class", "absolute inset-0 bg-black/40").style(first.backdrop),
            h.div.attr("class", "relative flex w-full justify-center").style(first.panel).children(surface)
          )
          : null
      )
    }
  } as any)
}

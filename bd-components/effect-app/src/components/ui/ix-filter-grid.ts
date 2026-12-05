import { animate, type DOMKeyframesDefinition } from "motion"
import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, freeze } from "./_motion-small.ts"
import { lagged, motion, Presence, presence, reducedMotion } from "@/lib/motion"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const MOVE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const EASE = [0.23, 1, 0.32, 1] as const
const LEAVE = { duration: 0.14, ease: [0.4, 0, 1, 1] } as const
const INSTANT = { duration: 0 } as const

export type FilterDefinition<T> = {
  id: string
  label: string
  match: (item: T) => boolean
}

const FilterGridMessage = UiSchema.TaggedEnum({
  Chose: { index: Schema.Number },
  Entered: { keys: Schema.Array(Schema.String) },
  Left: { key: Schema.String }
})

export const FilterGridEvents = UiSchema.TaggedEnum({
  ValueChanged: { id: Schema.String }
})

interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** A list item's layout box inside the grid's scrolling content, ignoring its transform. */
const measure = (grid: HTMLElement, node: HTMLElement): Box => {
  const saved = node.style.transform
  node.style.transform = "none"
  const rect = node.getBoundingClientRect()
  node.style.transform = saved
  const parent = grid.getBoundingClientRect()
  return {
    left: rect.left - parent.left - grid.clientLeft + grid.scrollLeft,
    top: rect.top - parent.top - grid.clientTop + grid.scrollTop,
    width: rect.width,
    height: rect.height
  }
}

const sameBox = (a: Box, b: Box) => Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5

const translation = (node: HTMLElement) => {
  const transform = getComputedStyle(node).transform
  if (transform === "none" || transform === "") return { x: 0, y: 0 }
  const matrix = new DOMMatrix(transform)
  return { x: matrix.m41, y: matrix.m42 }
}

/**
 * The DOM side of `FilterGrid`: arrow-key movement between the chips, the
 * list items' enter, exit (`AnimatePresence mode="popLayout"`) and position
 * layout animations, and returning focus to the grid when the item that had
 * it has left.
 */
const Wire = behavior(
  "FilterGridWire",
  {
    keys: Schema.Array(Schema.String),
    present: Schema.Array(Schema.String),
    reduced: Schema.Boolean
  },
  ({ node, args, send }) => {
    const message = (m: unknown) => send(m as never)
    const grid = node.querySelector<HTMLElement>(":scope > div > ul")
    const group = node.querySelector<HTMLElement>("[role=radiogroup]")
    if (grid === null || group === null) return

    let heldFocus = false
    const known = new Set<string>()
    const boxes = new Map<string, Box>()
    const leaving = new Map<string, () => void>()
    let current = args
    let previousPresent = new Set(args.present)

    const items = () => Array.from(grid.children) as Array<HTMLElement>

    const settle = () => {
      if (!heldFocus) return
      heldFocus = false
      if (!grid.contains(document.activeElement)) grid.focus()
    }

    const record = () => {
      const lis = items()
      current.keys.forEach((key, index) => {
        const li = lis[index]
        if (li !== undefined && !leaving.has(key)) boxes.set(key, measure(grid, li))
      })
    }

    const begin = (next: typeof args) => {
      current = next
      const lis = items()
      const nextPresent = new Set(next.present)
      // React's layout and exit animations start after its commit.
      const step = next.reduced ? INSTANT : lagged({ duration: 0.2, ease: EASE })
      const move = next.reduced ? INSTANT : lagged(MOVE)
      const nodes = new Map<string, HTMLElement>()
      next.keys.forEach((key, index) => {
        const li = lis[index]
        if (li !== undefined) nodes.set(key, li)
      })

      // Items that came back before their exit finished.
      for (const [key, cancel] of leaving) {
        const li = nodes.get(key)
        if (li !== undefined && nextPresent.has(key)) {
          cancel()
          leaving.delete(key)
          li.style.position = ""
          li.style.top = ""
          li.style.left = ""
          li.style.width = ""
          li.style.height = ""
          li.style.margin = ""
          li.style.pointerEvents = ""
          animate(li, { opacity: 1, scale: 1 } as DOMKeyframesDefinition, step as never)
        }
      }

      // Items that left: out of the flow first, so the rest can move.
      for (const key of previousPresent) {
        const li = nodes.get(key)
        if (li === undefined || nextPresent.has(key) || leaving.has(key)) continue
        const box = boxes.get(key) ?? measure(grid, li)
        const offset = translation(li)
        li.style.position = "absolute"
        li.style.top = `${box.top + offset.y}px`
        li.style.left = `${box.left + offset.x}px`
        li.style.width = `${box.width}px`
        li.style.height = `${box.height}px`
        li.style.margin = "0"
        li.style.pointerEvents = "none"
        li.style.transform = "none"
        const controls = animate(
          li,
          { opacity: 0, scale: 0.98 } as DOMKeyframesDefinition,
          (next.reduced ? INSTANT : lagged(LEAVE)) as never
        )
        let cancelled = false
        leaving.set(key, () => {
          cancelled = true
          controls.stop()
        })
        controls.finished.then(
          () => {
            if (cancelled) return
            leaving.delete(key)
            known.delete(key)
            boxes.delete(key)
            message(FilterGridMessage.Left({ key }))
            if (leaving.size === 0) requestAnimationFrame(settle)
          },
          () => undefined
        )
      }

      // The rest: new items fade in, the others slide to their new cells.
      next.keys.forEach((key) => {
        const li = nodes.get(key)
        if (li === undefined || leaving.has(key)) return
        const after = measure(grid, li)
        const before = boxes.get(key)
        if (!known.has(key)) {
          known.add(key)
          boxes.set(key, after)
          animate(li, { opacity: 1, scale: 1 } as DOMKeyframesDefinition, step as never)
          return
        }
        boxes.set(key, after)
        if (before === undefined || sameBox(before, after) || next.reduced) return
        const offset = translation(li)
        animate(
          li,
          {
            x: [before.left + offset.x - after.left, 0],
            y: [before.top + offset.y - after.top, 0]
          } as DOMKeyframesDefinition,
          move as never
        )
      })
      previousPresent = nextPresent
      message(FilterGridMessage.Entered({ keys: next.present }))
    }

    // First paint: every item is already where it is.
    items().forEach((li, index) => {
      const key = args.keys[index]
      if (key === undefined) return
      known.add(key)
      boxes.set(key, measure(grid, li))
    })

    const onClickCapture = () => {
      heldFocus = grid.contains(document.activeElement) && grid !== document.activeElement
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const chip = (event.target as Element | null)?.closest<HTMLElement>("[role=radio]")
      if (chip === null || chip === undefined || !group.contains(chip)) return
      const chips = Array.from(group.querySelectorAll<HTMLElement>("[role=radio]"))
      const i = chips.indexOf(chip)
      const go = (to: number) => {
        const target = chips[(to + chips.length) % chips.length]
        if (target === undefined) return
        target.focus()
        target.click()
      }
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault()
        go(i + 1)
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault()
        go(i - 1)
      } else if (event.key === "Home") {
        event.preventDefault()
        go(0)
      } else if (event.key === "End") {
        event.preventDefault()
        go(chips.length - 1)
      }
    }
    group.addEventListener("click", onClickCapture, true)
    group.addEventListener("keydown", onKeyDown)
    const observer = new ResizeObserver(() => record())
    observer.observe(grid)

    return Object.assign(
      () => {
        group.removeEventListener("click", onClickCapture, true)
        group.removeEventListener("keydown", onKeyDown)
        observer.disconnect()
        for (const cancel of leaving.values()) cancel()
      },
      {
        update: (next: typeof args) => {
          const same =
            next.keys.length === current.keys.length &&
            next.keys.every((key, index) => key === current.keys[index]) &&
            next.present.length === current.present.length &&
            next.present.every((key, index) => key === current.present[index])
          if (same) {
            current = next
            return
          }
          begin(next)
        }
      }
    )
  },
  { restart: "update" }
)

const FilterGridState = Html.component({
  name: "FilterGrid",
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    ids: Schema.Array(Schema.String),
    allKeys: Schema.Array(Schema.String),
    visibleByFilter: Schema.Record(Schema.String, Schema.Array(Schema.String))
  }),
  model: Schema.Struct({ active: Schema.String, rendered: Schema.Array(Schema.String) }),
  message: FilterGridMessage,
  events: FilterGridEvents
}).make({
  init: ($) => {
    const active = $.props.defaultValue ?? $.props.ids[0] ?? ""
    const valid = $.props.ids.includes(active) ? active : ($.props.ids[0] ?? "")
    return { active, rendered: $.props.visibleByFilter[valid] ?? [] }
  },
  update: {
    Chose: ($, { index }) => {
      const id = $.props.ids[index]
      if (id === undefined) return $.model
      const requested = $.props.value ?? $.model.active
      const current = $.props.ids.includes(requested) ? requested : ($.props.ids[0] ?? "")
      const step = $.props.value === undefined ? $.evolve({ active: id }) : $.set($.model)
      return id === current ? step : step.emit(FilterGridEvents.ValueChanged({ id }))
    },
    Entered: ($, { keys }) => {
      
      const merged = $.props.allKeys.filter((key) => $.model.rendered.includes(key) || keys.includes(key))
      return merged.length === $.model.rendered.length ? $.model : $.evolve({ rendered: merged })
    },
    Left: ($, { key }) =>
      $.model.rendered.includes(key) ? $.evolve({ rendered: $.model.rendered.filter((k) => k !== key) }) : $.model
  },
  parts: (p, model) => {
    const requested = p.props.value ?? model.active
    const active = p.props.ids.includes(requested) ? requested : (p.props.ids[0] ?? "")
    const visible = p.props.visibleByFilter[active] ?? []
    const shown = p.props.allKeys.filter((key) => visible.includes(key) || model.rendered.includes(key))
    return {
      active,
      visible,
      shown,
      rendered: model.rendered,
      root: p.part((b: any, wire: { keys: ReadonlyArray<string>; present: ReadonlyArray<string>; reduced: boolean }) => b.onMount(Wire(wire))),
      chip: p.part((b: any, index: number) => b.on("click", FilterGridMessage.Chose({ index })))
    }
  }
})

export interface FilterGridOptions<M, T> {
  readonly __m?: M | undefined
  readonly key?: string | undefined
  readonly items: ReadonlyArray<T>
  readonly filters: ReadonlyArray<FilterDefinition<T>>
  readonly getKey: (item: T) => string
  readonly renderItem: (item: T) => any
  readonly label: string
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onValueChange?: ((id: string) => M | undefined) | undefined
  readonly columns?: number | undefined
  readonly rowHeight?: number | undefined
  readonly maxRows?: number | undefined
  readonly gap?: number | undefined
  readonly emptyLabel?: string | undefined
  readonly className?: string | undefined
}

/**
 * Filter chips over a grid of items that animate in, out and into new cells.
 */
export const FilterGrid = <M, T>(h: Html.H<M>, options: FilterGridOptions<M, T>) => {
  const uid = h.id("filter-grid", options.key)
  const gridId = `${uid}-grid`
  const reduced = reducedMotion()
  const {
    items,
    filters,
    getKey,
    renderItem,
    label,
    columns = 3,
    rowHeight = 72,
    maxRows = 4,
    gap = 8,
    emptyLabel = "Nothing matches this filter",
    className = ""
  } = options

  const counts: Record<string, number> = {}
  const visibleByFilter: Record<string, Array<string>> = {}
  for (const filter of filters) {
    let n = 0
    const keys: Array<string> = []
    for (const item of items) {
      if (filter.match(item)) {
        n += 1
        keys.push(getKey(item))
      }
    }
    counts[filter.id] = n
    visibleByFilter[filter.id] = keys
  }
  const total = items.length
  const byKey = new Map(items.map((item) => [getKey(item), item]))

  return FilterGridState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ids: filters.map((f) => f.id),
      allKeys: items.map(getKey),
      visibleByFilter
    },
    onEmit: { ValueChanged: ({ id }) => options.onValueChange?.(id) },
    view: (grid: any) => {
      const active: string = grid.active
      const visible: ReadonlyArray<string> = grid.visible
      const shown: ReadonlyArray<string> = grid.shown
      const rendered: ReadonlyArray<string> = grid.rendered
      const current = filters.find((f) => f.id === active) ?? filters[0]
      const activeLabel = current?.label ?? ""
      const index = Math.max(0, filters.findIndex((f) => f.id === active))

      const cols = Math.max(1, Math.floor(columns))
      const rows = Math.min(Math.max(1, Math.ceil(total / cols)), Math.max(1, maxRows))
      const box = rows * rowHeight + (rows - 1) * gap
      const capped = Math.ceil(total / cols) > Math.max(1, maxRows)

      const thumb = { layoutId: `${uid}-thumb`, transition: CELL }
      const swap = reduced ? INSTANT : CELL
      const leave = reduced ? INSTANT : LEAVE

      return grid.root(
        h.div.attr("class", `w-full ${className}`),
        { keys: shown, present: visible, reduced }
      ).children(
        h.div
          .attr("role", "radiogroup")
          .attr("aria-label", label)
          .attr("aria-controls", gridId)
          .attr("class", "flex flex-wrap items-center gap-1.5")
          .children(
            filters.map((filter, i) => {
              const on = i === index
              return grid.chip(
                h.button
                .key(filter.id)
                .attr("type", "button")
                .attr("role", "radio")
                .attr("aria-checked", on ? "true" : "false")
                .attr("tabindex", on ? "0" : "-1")
                .attr(
                  "class",
                  "group relative inline-grid h-8 select-none place-items-center rounded-md px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                )
                .style({ touchAction: "manipulation" })
                .children(
                  on
                    ? h.span
                      .attr("aria-hidden", "true")
                      .attr("class", "absolute inset-0 rounded-md bg-primary")
                      .onMount(motion(reduced ? { transition: CELL } : thumb))
                    : null,
                  h.span
                    .attr("aria-hidden", "true")
                    .attr(
                      "class",
                      `pointer-events-none absolute inset-0 rounded-md border group-focus-visible:border-ring ${
                        on ? "border-transparent" : "border-border"
                      }`
                    ),
                  h.span.attr("class", "relative col-start-1 row-start-1 inline-grid").children(
                    (() => {
                      const off = { initial: false as const, animate: { opacity: on ? 0 : 1 }, transition: swap }
                      return h.span
                        .attr("aria-hidden", "true")
                        .attr(
                          "class",
                          "col-start-1 row-start-1 inline-flex items-center gap-1.5 whitespace-nowrap text-[0.7813rem] font-medium text-foreground"
                        )
                        .style(freeze(uid, `off-${filter.id}`, () => ({ opacity: on ? "0" : "1" })))
                        .onMount(motion(off))
                        .children(
                          filter.label,
                          h.span
                            .attr("class", "text-[0.6563rem] tabular-nums text-muted-foreground")
                            .children(String(counts[filter.id]))
                        )
                    })(),
                    (() => {
                      const onMotion = { initial: false as const, animate: { opacity: on ? 1 : 0 }, transition: swap }
                      return h.span
                        .attr("aria-hidden", "true")
                        .attr(
                          "class",
                          "col-start-1 row-start-1 inline-flex items-center gap-1.5 whitespace-nowrap text-[0.7813rem] font-medium text-primary-foreground"
                        )
                        .style(freeze(uid, `on-${filter.id}`, () => ({ opacity: on ? "1" : "0" })))
                        .onMount(motion(onMotion))
                        .children(
                          filter.label,
                          h.span
                            .attr("class", "text-[0.6563rem] tabular-nums opacity-70")
                            .children(String(counts[filter.id]))
                        )
                    })(),
                    h.span
                      .attr("class", "sr-only")
                      .children(`${filter.label}, ${counts[filter.id]} of ${total}`)
                  )
                ),
                i
              )
            })
          ),
        h.div.attr("class", "relative mt-2.5").children(
          h.ul
            .attr("id", gridId)
            .attr("tabindex", "-1")
            .attr(
              "class",
              `relative overflow-y-auto overscroll-contain outline-none ${capped ? "[scrollbar-gutter:stable]" : ""}`
            )
            .style({
              display: "grid",
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gridAutoRows: `${rowHeight}px`,
              gap: `${gap}px`,
              height: `${box}px`
            })
            .children(
              shown.map((itemKey) => {
                const item = byKey.get(itemKey)
                if (item === undefined) return null
                const isNew = !rendered.includes(itemKey)
                return h.li
                  .key(itemKey)
                  .attr(
                    "class",
                    "min-w-0 overflow-hidden rounded-lg border border-border bg-card p-2.5 text-card-foreground"
                  )
                  .style(isNew ? { opacity: "0", transform: "scale(0.97)" } : {})
                  .children(renderItem(item))
              })
            ),
          Presence(h, {
            key: "empty",
            props: presence({
              present: visible.length === 0,
              initial: { opacity: 0 },
              animate: { opacity: 1 },
              exit: { opacity: 0 },
              exitTransition: leave,
              transition: reduced ? INSTANT : { duration: 0.2, ease: EASE },
              initialOnMount: false
            }),
            view: (p: any) =>
              p.element(h.div.attr("class", "pointer-events-none absolute inset-0 grid place-items-center"))?.children(
                h.span.attr("class", "text-[0.7813rem] text-muted-foreground").children(emptyLabel)
              )
          })
        ),
        h.p
          .attr("aria-live", "polite")
          .attr("class", "sr-only")
          .children(`${activeLabel}: ${visible.length} of ${total} shown`)
      )
    }
  })
}

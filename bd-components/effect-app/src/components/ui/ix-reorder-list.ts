import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { animate } from "motion"

import { reducedMotion } from "@/lib/motion"
import { dragController, layoutBox, motionValue, transformString, type DragController, type MotionValue } from "./_motion-gesture.ts"
import { behavior } from "./_motion-small.ts"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const INSTANT = { duration: 0 } as const

const moveItem = <T>(list: ReadonlyArray<T>, from: number, to: number): Array<T> => {
  const next = [...list]
  const [taken] = next.splice(from, 1)
  next.splice(to, 0, taken as T)
  return next
}

const ReorderMessage = UiSchema.TaggedEnum({
  Grab: { id: Schema.String },
  Drop: { id: Schema.String },
  Cancel: {},
  Step: { id: Schema.String, delta: Schema.Number },
  DragStarted: { id: Schema.String },
  DragEnded: { id: Schema.String },
  Swapped: { ids: Schema.Array(Schema.String) }
})

export const ReorderListEvents = UiSchema.TaggedEnum({
  /** `onReorder`: the order changed (live, while dragging or stepping). */
  Reordered: { ids: Schema.Array(Schema.String) },
  /** `onCommit`: the order settled (a drop, or a step outside a grab). */
  Committed: { ids: Schema.Array(Schema.String) }
})

type Msg = typeof ReorderMessage.Type

// -----------------------------------------------------------------------------
// The group: drag, the sibling shuffle (layout animation) and the keyboard
// -----------------------------------------------------------------------------

interface Row {
  readonly y: MotionValue<number>
  readonly flip: MotionValue<number>
  readonly scale: MotionValue<number>
  readonly controller: DragController
  top: number
}

const Group = behavior(
  "IxReorderGroup",
  {
    order: Schema.String,
    grabbed: Schema.String,
    disabled: Schema.Boolean,
    reduced: Schema.Boolean
  },
  ({ node, args, send }) => {
    const message = (m: Msg) => send(m as never)
    let a = args
    let ids = JSON.parse(a.order) as Array<string>
    const rows = new Map<Element, Row>()
    let reordering = false
    // What this mount last asked for: the arguments catch up a render later,
    // and a key pressed in between must still see the grab.
    let held = a.grabbed

    const items = () => [...node.children].filter((el): el is HTMLElement => el instanceof HTMLElement)
    const idOf = (el: Element) => ids[items().indexOf(el as HTMLElement)]

    const render = (el: HTMLElement, row: Row) => {
      const y = row.y.get() + row.flip.get()
      el.style.transform = transformString({
        y: y === 0 ? undefined : y,
        scale: row.scale.get() === 1 ? undefined : row.scale.get()
      })
      el.style.zIndex = row.y.get() !== 0 ? "1" : "unset"
    }

    const rowOf = (el: HTMLElement): Row => {
      const known = rows.get(el)
      if (known !== undefined) return known
      const y = motionValue(0)
      const flip = motionValue(0)
      const scale = motionValue(1)
      const row: Row = {
        y,
        flip,
        scale,
        top: layoutBox(el, node).top,
        controller: dragController(el, y, () => ({
          axis: "y",
          snapToOrigin: true,
          canStart: () => !a.disabled,
          onStart: () => {
            if (!a.reduced) animate(scale, 1.02, CELL as never)
            message(ReorderMessage.DragStarted({ id: idOf(el) ?? "" }))
          },
          onDrag: (info) => updateOrder(el, y.get(), info.velocity.y),
          onEnd: () => message(ReorderMessage.DragEnded({ id: idOf(el) ?? "" })),
          onFinish: () => {
            if (scale.get() !== 1) animate(scale, 1, (a.reduced ? INSTANT : CELL) as never)
          }
        }))
      }
      for (const mv of [y, flip, scale]) mv.on("change", () => render(el, row))
      rows.set(el, row)
      return row
    }

    const sync = () => {
      const live = new Set(items())
      for (const [el, row] of rows) {
        if (!live.has(el as HTMLElement)) {
          row.controller.destroy()
          rows.delete(el)
        }
      }
      for (const el of live) rowOf(el)
    }

    const measure = () => {
      for (const el of items()) rowOf(el).top = layoutBox(el, node).top
    }

    // `checkReorder`: swap with the neighbour once the dragged row's edge
    // crosses that neighbour's centre, in the direction of the drag.
    const updateOrder = (el: HTMLElement, offset: number, velocity: number) => {
      if (reordering || !velocity) return
      const list = items()
      const boxes = list
        .map((item) => ({ item, ...layoutBox(item, node) }))
        .sort((p, q) => p.top - q.top)
      const index = boxes.findIndex((box) => box.item === el)
      if (index === -1) return
      const step = velocity > 0 ? 1 : -1
      const neighbour = boxes[index + step]
      if (neighbour === undefined) return
      const own = boxes[index]!
      const centre = (neighbour.top + neighbour.bottom) / 2
      if ((step === 1 && own.bottom + offset > centre) || (step === -1 && own.top + offset < centre)) {
        reordering = true
        const next = [...ids]
        const from = list.indexOf(el)
        const to = list.indexOf(neighbour.item)
        const swap = next[from]!
        next[from] = next[to]!
        next[to] = swap
        message(ReorderMessage.Swapped({ ids: next }))
      }
    }

    const reflow = () => {
      sync()
      for (const el of items()) {
        const row = rowOf(el)
        const now = layoutBox(el, node).top
        const delta = row.top - now
        row.top = now
        if (Math.abs(delta) < 0.5) continue
        if (row.controller.dragging()) {
          row.controller.shift(delta)
        } else if (a.reduced) {
          row.flip.set(0)
        } else {
          row.flip.set(delta + row.flip.get())
          animate(row.flip, 0, CELL as never)
        }
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const el = event.target
      if (a.disabled || !(el instanceof HTMLElement) || el.parentElement !== node) return
      const id = idOf(el)
      if (id === undefined) return
      const isHeld = held === id
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault()
        held = isHeld ? "" : id
        message(isHeld ? ReorderMessage.Drop({ id }) : ReorderMessage.Grab({ id }))
      } else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && isHeld) {
        event.preventDefault()
        message(ReorderMessage.Step({ id, delta: event.key === "ArrowUp" ? -1 : 1 }))
      } else if (event.key === "Escape" && isHeld) {
        event.preventDefault()
        held = ""
        message(ReorderMessage.Cancel())
      }
    }

    const onFocusOut = (event: FocusEvent) => {
      const el = event.target
      if (!(el instanceof HTMLElement) || el.parentElement !== node) return
      if (held !== "" && held === idOf(el)) {
        held = ""
        message(ReorderMessage.Cancel())
      }
    }

    const onPointerDown = () => {
      if (!reordering) measure()
    }

    sync()
    measure()
    node.addEventListener("keydown", onKeyDown)
    node.addEventListener("focusout", onFocusOut)
    node.addEventListener("pointerdown", onPointerDown, true)
    const observer = new ResizeObserver(() => {
      if (![...rows.values()].some((row) => row.controller.dragging())) measure()
    })
    observer.observe(node)

    return Object.assign(
      () => {
        node.removeEventListener("keydown", onKeyDown)
        node.removeEventListener("focusout", onFocusOut)
        node.removeEventListener("pointerdown", onPointerDown, true)
        observer.disconnect()
        for (const row of rows.values()) {
          row.controller.destroy()
          row.y.stop()
          row.flip.stop()
          row.scale.stop()
        }
        rows.clear()
      },
      {
        update: (next: typeof args) => {
          const previous = a
          a = next
          if (next.grabbed !== previous.grabbed) held = next.grabbed
          if (next.order !== previous.order) {
            ids = JSON.parse(next.order) as Array<string>
            reordering = false
            reflow()
          }
        }
      }
    )
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// State: `useReorderList`
// -----------------------------------------------------------------------------

const ListState = Html.component({
  name: "IxReorderList",
  props: Schema.Struct({
    ids: Schema.Array(Schema.String),
    labels: Schema.Array(Schema.String),
    disabled: Schema.Boolean
  }),
  model: Schema.Struct({
    grabbed: Schema.NullOr(Schema.String),
    dragging: Schema.NullOr(Schema.String),
    snapshot: Schema.NullOr(Schema.Array(Schema.String)),
    spoken: Schema.String
  }),
  message: ReorderMessage,
  events: ReorderListEvents
}).make({
  init: () => ({ grabbed: null, dragging: null, snapshot: null, spoken: "" }),
  update: {
    Grab: ($, { id }) => {
      const at = $.props.ids.indexOf(id)
      const label = $.props.labels[at] ?? ""
      return $.evolve({
        snapshot: $.props.ids,
        grabbed: id,
        spoken: `${label} grabbed, position ${at + 1} of ${$.props.ids.length}.`
      })
    },
    Drop: ($, { id }) => {
      const at = $.props.ids.indexOf(id)
      const label = $.props.labels[at] ?? ""
      return $.evolve({ snapshot: null, grabbed: null, spoken: `${label} dropped at position ${at + 1}.` }).emit(
        ReorderListEvents.Committed({ ids: $.props.ids })
      )
    },
    Cancel: ($) => {
      const evolved = $.evolve({
        snapshot: null,
        grabbed: null,
        spoken: "Reorder cancelled, original order restored."
      })
      return $.model.snapshot === null ? evolved : evolved.emit(ReorderListEvents.Reordered({ ids: $.model.snapshot }))
    },
    Step: ($, { id, delta }) => {
      const from = $.props.ids.indexOf(id)
      const to = from + delta
      if (from < 0 || to < 0 || to >= $.props.ids.length) return $.model
      const next = moveItem($.props.ids, from, to)
      const moved = $.props.ids.indexOf(next[to] as string)
      const label = $.props.labels[moved] ?? ""
      const evolved = $.evolve({ spoken: `${label}, position ${to + 1} of ${next.length}.` })
      return $.model.snapshot === null
        ? evolved.emit(ReorderListEvents.Reordered({ ids: next }), ReorderListEvents.Committed({ ids: next }))
        : evolved.emit(ReorderListEvents.Reordered({ ids: next }))
    },
    DragStarted: ($, { id }) => $.evolve({ snapshot: $.props.ids, dragging: id }),
    DragEnded: ($, { id }) => {
      const at = $.props.ids.indexOf(id)
      const label = $.props.labels[at] ?? ""
      return $.evolve({ snapshot: null, dragging: null, spoken: `${label} dropped at position ${at + 1}.` }).emit(
        ReorderListEvents.Committed({ ids: $.props.ids })
      )
    },
    Swapped: ($, { ids }) => $.emit(ReorderListEvents.Reordered({ ids }))
  },
  parts: (p, model) => ({
    grabbed: model.grabbed,
    dragging: model.dragging,
    spoken: model.spoken,
    group: p.part((b: any) =>
      b.onMount(
        Group({
          order: JSON.stringify(p.props.ids),
          grabbed: model.grabbed ?? "",
          disabled: p.props.disabled,
          reduced: reducedMotion()
        })
      )
    )
  })
})

// -----------------------------------------------------------------------------
// View
// -----------------------------------------------------------------------------

const grip = (h: Html.H<any>) =>
  (h.svg as any)
    .attrs({ width: "10", height: "14", viewBox: "0 0 10 14", fill: "currentColor", "aria-hidden": "true" })
    .children(
      [
        [2.5, 2.5],
        [7.5, 2.5],
        [2.5, 7],
        [7.5, 7],
        [2.5, 11.5],
        [7.5, 11.5]
      ].map(([cx, cy]) => h.circle.attrs({ cx: String(cx), cy: String(cy), r: "1.2" } as any))
    )

export interface ReorderListOptions<M, T> {
  /** Tells two lists in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<T>
  readonly getId: (item: T) => string
  readonly getLabel: (item: T) => string
  /** A row's visible content. */
  readonly children: (item: T) => any
  readonly onReorder: (next: Array<T>) => M | undefined
  readonly onCommit?: ((next: Array<T>) => M | undefined) | undefined
  readonly label: string
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A list whose rows can be dragged into a new order, or moved with the
 * keyboard (Space grabs, the arrows move, Space drops, Escape restores).
 */
export const ReorderList = <M, T>(h: Html.H<M>, options: ReorderListOptions<M, T>) => {
  const uid = h.id("reorder-list", options.key)
  const hintId = `${uid}-hint`
  const items = options.items
  const disabled = options.disabled ?? false
  const byId = new Map(items.map((item) => [options.getId(item), item] as const))
  const resolve = (ids: ReadonlyArray<string>) => ids.map((id) => byId.get(id) as T)
  return ListState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ids: items.map(options.getId),
      labels: items.map(options.getLabel),
      disabled
    },
    onEmit: {
      Reordered: ({ ids }: { ids: ReadonlyArray<string> }) => options.onReorder(resolve(ids)),
      Committed: ({ ids }: { ids: ReadonlyArray<string> }) => options.onCommit?.(resolve(ids))
    },
    view: (list: any) =>
      h.div.attr("class", `w-full ${options.className ?? ""}`).children(
        list
          .group(
            h.ul
              .attr("aria-label", options.label)
              .attr("class", "m-0 list-none space-y-1.5 p-0")
              .style({ overflowAnchor: "none" })
          )
          .children(
            items.map((item) => {
              const id = options.getId(item)
              const held = list.grabbed === id
              const lifted = held || list.dragging === id
              return h.li
                .key(id)
                .attr("tabindex", disabled ? "-1" : "0")
                .attr("aria-describedby", hintId)
                .attr("aria-pressed", held ? "true" : "false")
                .attr("role", "button")
                .attr("draggable", disabled ? undefined : "false")
                .style({
                  zIndex: "unset",
                  ...(disabled ? {} : { userSelect: "none", webkitUserSelect: "none", webkitTouchCallout: "none", touchAction: "pan-x" })
                } as any)
                .attr(
                  "class",
                  `relative flex items-center gap-2.5 rounded-md border bg-card px-3 py-2.5 outline-none transition-[border-color,box-shadow,background-color] duration-fast focus-visible:outline-none ${
                    lifted ? "z-10 cursor-grabbing border-border shadow-lg" : "cursor-grab border-border shadow-sm"
                  } ${held ? "border-ring bg-[var(--ring)]/10" : "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"}`
                )
                .children(
                  h.span
                    .attr("aria-hidden", "true")
                    .attr(
                      "class",
                      `shrink-0 transition-colors duration-fast ${lifted ? "text-muted-foreground" : "text-muted-foreground/70"}`
                    )
                    .children(grip(h)),
                  h.span.attr("class", "sr-only").children(options.getLabel(item)),
                  h.div.attr("aria-hidden", "true").attr("class", "min-w-0 flex-1").children(options.children(item))
                )
            })
          ),
        h.span
          .attr("id", hintId)
          .attr("class", "sr-only")
          .children(
            "Drag to reorder. With the keyboard, Space grabs the row, the arrow keys move it, Space drops it, and Escape puts everything back."
          ),
        h.span.attr("role", "status").attr("aria-live", "polite").attr("class", "sr-only").children(list.spoken)
      )
  } as any)
}

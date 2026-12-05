import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior } from "./_motion-small"
import { createEngine, type CommitInfo, type EngineOptions, type Layout, type MoveInfo } from "./_kanban-dnd"

// -----------------------------------------------------------------------------
// State
//
// The original is a thin layer over @dnd-kit: `Kanban` is a `DndContext`
// with a MouseSensor (distance 10), a TouchSensor (delay 250, tolerance 5)
// and a KeyboardSensor (`sortableKeyboardCoordinates`), `KanbanBoard` and
// `KanbanColumnContent` are `SortableContext`s, `KanbanColumn` and
// `KanbanItem` are `useSortable`, and `KanbanOverlay` is a `DragOverlay`.
// `_kanban-dnd.ts` does all of that on the DOM; this component owns what the
// view needs from it: which card is dragged, the overlay, and the live
// region's announcement.
// -----------------------------------------------------------------------------

const Variant = Schema.Literals(["column", "item"])

const KanbanMessage = UiSchema.TaggedEnum({
  DragBegan: { id: Schema.String, variant: Variant, style: Schema.String },
  DragStopped: {},
  OverlayGone: {},
  Announced: { text: Schema.String },
  ValueMoved: { layout: Schema.String },
  ItemMoved: { info: Schema.String },
  ValueSettled: { layout: Schema.String, info: Schema.String },
  Started: { id: Schema.String },
  Dropped: { id: Schema.String, over: Schema.NullOr(Schema.String) },
  Cancelled: { id: Schema.String }
})

export const KanbanEvents = UiSchema.TaggedEnum({
  ValueChanged: { layout: Schema.String },
  Moved: { info: Schema.String },
  ValueCommitted: { layout: Schema.String, info: Schema.String },
  DragStarted: { id: Schema.String },
  DragEnded: { id: Schema.String, over: Schema.NullOr(Schema.String) },
  DragCancelled: { id: Schema.String }
})

const Overlay = Schema.Struct({ id: Schema.String, variant: Variant, style: Schema.String })

const DndEngine = behavior(
  "IxKanbanDnd",
  {
    layout: Schema.String,
    restoreOnCancel: Schema.Boolean,
    hasMove: Schema.Boolean,
    hasCommit: Schema.Boolean
  },
  ({ node, args, send }) => {
    const options = (a: typeof args): EngineOptions => ({
      restoreOnCancel: a.restoreOnCancel,
      hasMove: a.hasMove,
      hasCommit: a.hasCommit
    })
    const engine = createEngine(node, JSON.parse(args.layout) as Layout, options(args), {
      started: ({ id, variant, style }) => send(KanbanMessage.DragBegan({ id, variant, style }) as never),
      ended: () => send(KanbanMessage.DragStopped() as never),
      overlayGone: () => send(KanbanMessage.OverlayGone() as never),
      announce: (text) => send(KanbanMessage.Announced({ text }) as never),
      valueChange: (layout) => send(KanbanMessage.ValueMoved({ layout: JSON.stringify(layout) }) as never),
      move: (info: MoveInfo) => send(KanbanMessage.ItemMoved({ info: JSON.stringify(info) }) as never),
      commit: (layout, info: CommitInfo) =>
        send(KanbanMessage.ValueSettled({ layout: JSON.stringify(layout), info: JSON.stringify(info) }) as never),
      dragStart: (id) => send(KanbanMessage.Started({ id }) as never),
      dragEnd: (id, over) => send(KanbanMessage.Dropped({ id, over }) as never),
      dragCancel: (id) => send(KanbanMessage.Cancelled({ id }) as never)
    })
    const cleanup = () => engine.destroy()
    return Object.assign(cleanup, {
      update: (next: typeof args) => engine.update(JSON.parse(next.layout) as Layout, options(next))
    })
  },
  { restart: "update" }
)

const KanbanState = Html.component({
  name: "IxKanban",
  props: Schema.Struct({
    layout: Schema.String,
    restoreOnCancel: Schema.Boolean,
    hasMove: Schema.Boolean,
    hasCommit: Schema.Boolean
  }),
  model: Schema.Struct({
    activeId: Schema.NullOr(Schema.String),
    overlay: Schema.NullOr(Overlay),
    announcement: Schema.String
  }),
  message: KanbanMessage,
  events: KanbanEvents
}).make({
  init: () => ({ activeId: null, overlay: null, announcement: "" }),
  update: {
    DragBegan: ($, { id, variant, style }) => $.evolve({ activeId: id, overlay: { id, variant, style } }),
    DragStopped: ($) => $.evolve({ activeId: null }),
    OverlayGone: ($) => $.evolve({ overlay: null }),
    Announced: ($, { text }) => $.evolve({ announcement: text }),
    ValueMoved: ($, { layout }) => $.emit(KanbanEvents.ValueChanged({ layout })),
    ItemMoved: ($, { info }) => $.emit(KanbanEvents.Moved({ info })),
    ValueSettled: ($, { layout, info }) => $.emit(KanbanEvents.ValueCommitted({ layout, info })),
    Started: ($, { id }) => $.emit(KanbanEvents.DragStarted({ id })),
    Dropped: ($, { id, over }) => $.emit(KanbanEvents.DragEnded({ id, over })),
    Cancelled: ($, { id }) => $.emit(KanbanEvents.DragCancelled({ id }))
  },
  parts: (p, model) => ({
    activeId: model.activeId,
    overlay: model.overlay,
    announcement: model.announcement,
    root: p.part((b) =>
      b.onMount(
        DndEngine({
          layout: p.props.layout,
          restoreOnCancel: p.props.restoreOnCancel,
          hasMove: p.props.hasMove,
          hasCommit: p.props.hasCommit
        })
      )
    )
  })
})

type KanbanParts = Parameters<Parameters<typeof KanbanState>[1]["view"]>[0]

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

/** Any element builder: the `render` prop of the original. */
type AnyBuilder = { readonly attr: (name: string, value: string | undefined) => any }

interface PartOptions {
  readonly className?: string | undefined
  /** `render`: put the part's classes and state on this element instead of a `<div>`. */
  readonly element?: AnyBuilder | undefined
}

export interface KanbanItemOptions extends PartOptions {
  /** The id `getItemValue` returns for the card. */
  readonly value: string
  readonly disabled?: boolean | undefined
  /**
   * `render={<KanbanItemHandle />}`: the card is its own handle, so the whole
   * card drags and a keyboard user can pick it up when it has focus.
   * `cursor` turns the grab cursor off, as on `KanbanItemHandle`.
   */
  readonly handle?: boolean | { readonly cursor?: boolean | undefined } | undefined
}

export interface KanbanHandleOptions extends PartOptions {
  readonly cursor?: boolean | undefined
  readonly disabled?: boolean | undefined
}

export interface KanbanColumnHandleOptions extends KanbanHandleOptions {
  /** The column this handle belongs to (the original reads it from context). */
  readonly value: string
}

export interface KanbanColumnOptions extends PartOptions {
  readonly value: string
  readonly disabled?: boolean | undefined
}

export interface KanbanColumnContentOptions extends PartOptions {
  readonly value: string
}

type Builder<M> = ReturnType<Html.H<M>["div"]["attr"]>

/** The parts a `KanbanOverlay`'s children use: the same parts, as the drag overlay draws them. */
export interface KanbanOverlayParts<M> {
  readonly column: (options: KanbanColumnOptions) => Builder<M>
  readonly columnHandle: (options: KanbanHandleOptions) => Builder<M>
  readonly columnContent: (options: KanbanColumnContentOptions) => Builder<M>
  readonly item: (options: KanbanItemOptions) => Builder<M>
  readonly itemHandle: (options: KanbanHandleOptions) => Builder<M>
}

export interface KanbanParts_<M> extends Omit<KanbanOverlayParts<M>, "columnHandle"> {
  /** The id of the card or column being dragged, or `null`. */
  readonly activeId: string | null
  /** `<Kanban className render>`: the root. */
  readonly root: (options?: PartOptions) => Builder<M>
  /** `<KanbanBoard>`. */
  readonly board: (options?: PartOptions) => Builder<M>
  readonly column: (options: KanbanColumnOptions) => Builder<M>
  readonly columnHandle: (options: KanbanColumnHandleOptions) => Builder<M>
  /**
   * `<KanbanOverlay>`: the copy that follows the pointer. `render` draws it
   * for the dragged id, with `parts` set to the overlay's flavour of each part.
   * Place it inside the root. Returns `""` while nothing is dragged.
   */
  readonly overlay: <C>(
    render: (drag: { readonly value: string; readonly variant: "column" | "item"; readonly parts: KanbanOverlayParts<M> }) => C,
    options?: { readonly className?: string | undefined }
  ) => any
}

export type { KanbanParts_ as KanbanView }

export interface KanbanOptions<M, T, C> {
  /** Tells two boards in one view apart. */
  readonly key?: string | undefined
  /** Column id to its cards, in column order. */
  readonly value: Readonly<Record<string, ReadonlyArray<T>>>
  /** `onValueChange`: every live reorder. */
  readonly onValueChange: (value: Record<string, Array<T>>) => M | undefined
  readonly getItemValue: (item: T) => string
  /** `onMove`: a card dropped; the handler applies the move itself (no live preview). */
  readonly onMove?: ((move: MoveInfo) => M | undefined) | undefined
  /** `onValueCommit`: a finished drag, with what moved and the value before. */
  readonly onValueCommit?:
    | ((value: Record<string, Array<T>>, meta: Omit<CommitInfo, "previous"> & { readonly previousValue: Record<string, Array<T>> }) => M | undefined)
    | undefined
  readonly restoreOnCancel?: boolean | undefined
  readonly onDragStart?: ((id: string) => M | undefined) | undefined
  readonly onDragEnd?: ((id: string, over: string | null) => M | undefined) | undefined
  readonly onDragCancel?: ((id: string) => M | undefined) | undefined
  readonly view: (kanban: KanbanParts_<M>) => C
}

const counters = new Map<string, number>()
const instances = new Map<string, number>()

/** `useUniqueId(prefix)`: `DndDescribedBy-0`, `DndLiveRegion-0`, ... per instance. */
const dndId = (prefix: string, instance: string): string => {
  const key = `${prefix}\u0000${instance}`
  let n = instances.get(key)
  if (n === undefined) {
    n = counters.get(prefix) ?? 0
    counters.set(prefix, n + 1)
    instances.set(key, n)
  }
  return `${prefix}-${n}`
}

const INSTRUCTIONS =
  "\n    To pick up a draggable item, press the space bar.\n    While dragging, use the arrow keys to move the item.\n    Press space again to drop the item in its new position, or press escape to cancel.\n  "

const VISUALLY_HIDDEN = {
  position: "fixed",
  top: "0px",
  left: "0px",
  width: "1px",
  height: "1px",
  margin: "-1px",
  border: "0px",
  padding: "0px",
  overflow: "hidden",
  clip: "rect(0px, 0px, 0px, 0px)",
  "clip-path": "inset(100%)",
  "white-space": "nowrap"
}

/**
 * A drag-and-drop board of sortable columns and cards, over a value of
 * `{ columnId: cards[] }`: the sortable board of the original, with dnd-kit's
 * sensors, collisions, sortable transforms, drag overlay, drop animation and
 * announcements reproduced.
 *
 * ```ts
 * Kanban(h, {
 *   value: model.columns,
 *   onValueChange: (columns) => Msg.Changed({ columns }),
 *   getItemValue: (task) => task.id,
 *   view: (k) =>
 *     k.root({ className: "..." }).children(
 *       k.board().children(
 *         Object.entries(model.columns).map(([id, tasks]) =>
 *           k.column({ value: id }).key(id).children(
 *             k.columnContent({ value: id }).children(tasks.map((task) => k.item({ value: task.id, handle: true }).key(task.id).children(task.title)))
 *           )
 *         )
 *       ),
 *       k.overlay(({ value, variant, parts }) => ...)
 *     )
 * })
 * ```
 */
export const Kanban = <M, T, C>(h: Html.H<M>, options: KanbanOptions<M, T, C>) => {
  const columnKeys = Object.keys(options.value)
  const layout: Layout = columnKeys.map((id) => [id, (options.value[id] ?? []).map(options.getItemValue)] as const)
  const byId = new Map<string, T>()
  for (const id of columnKeys) for (const item of options.value[id] ?? []) byId.set(options.getItemValue(item), item)
  const isColumn = (id: string) => columnKeys.includes(id)

  const rebuild = (l: Layout): Record<string, Array<T>> => {
    const out: Record<string, Array<T>> = {}
    for (const [id, ids] of l) out[id] = ids.map((i) => byId.get(i) as T)
    return out
  }
  const instance = options.key ?? "kanban"
  const describedBy = dndId("DndDescribedBy", instance)
  const liveRegion = dndId("DndLiveRegion", instance)

  const content = KanbanState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      layout: JSON.stringify(layout),
      restoreOnCancel: options.restoreOnCancel ?? false,
      hasMove: options.onMove !== undefined,
      hasCommit: options.onValueCommit !== undefined
    },
    onEmit: {
      ValueChanged: ({ layout: l }: { layout: string }) => options.onValueChange(rebuild(JSON.parse(l) as Layout)),
      Moved: ({ info }: { info: string }) => options.onMove?.(JSON.parse(info) as MoveInfo),
      ValueCommitted: ({ layout: l, info }: { layout: string; info: string }) => {
        const { previous, ...rest } = JSON.parse(info) as CommitInfo
        return options.onValueCommit?.(rebuild(JSON.parse(l) as Layout), { ...rest, previousValue: rebuild(previous) })
      },
      DragStarted: ({ id }: { id: string }) => options.onDragStart?.(id),
      DragEnded: ({ id, over }: { id: string; over: string | null }) => options.onDragEnd?.(id, over),
      DragCancelled: ({ id }: { id: string }) => options.onDragCancel?.(id)
    },
    view: (parts: KanbanParts) =>
      h.div.class("contents").children(
        options.view(styledParts(h, parts, describedBy, isColumn)) as any,
        h.div.key("kanban-instructions").attr("id", describedBy).style({ display: "none" }).children(INSTRUCTIONS),
        h.div
          .key("kanban-live-region")
          .attr("id", liveRegion)
          .attr("role", "status")
          .attr("aria-live", "assertive")
          .attr("aria-atomic", "true")
          .style(VISUALLY_HIDDEN)
          .children(parts.announcement)
      ) as any
  } as any)
  return content as any
}

const el = <M>(h: Html.H<M>, element: AnyBuilder | undefined): any => (element ?? h.div) as any

const styledParts = <M>(
  h: Html.H<M>,
  parts: KanbanParts,
  describedBy: string,
  isColumn: (id: string) => boolean
): KanbanParts_<M> => {
  const activeId = parts.activeId
  const dragging = activeId !== null
  const columnDragging = activeId !== null && isColumn(activeId)
  const itemDragging = activeId !== null && !isColumn(activeId)

  const flag = (value: boolean | undefined) => (value === undefined ? undefined : String(value))

  const make = (overlay: boolean): KanbanOverlayParts<M> => {
    const column = (o: KanbanColumnOptions) => {
      const sortableDragging = !overlay && activeId === o.value
      return el(h, o.element)
        .attr("data-slot", "kanban-column")
        .attr("data-value", o.value)
        .attr("data-dragging", String(overlay ? true : sortableDragging))
        .attr("data-disabled", overlay ? undefined : flag(o.disabled))
        .attr(
          "class",
          overlay
            ? cn("group/kanban-column flex flex-col", o.className)
            : cn("group/kanban-column flex flex-col", sortableDragging && "opacity-50 z-50", o.disabled && "opacity-50", o.className)
        )
    }
    const columnHandle = (o: KanbanHandleOptions & { readonly value?: string }) => {
      const isDragging = overlay ? true : columnDragging
      const sortableDragging = !overlay && o.value !== undefined && activeId === o.value
      let b = el(h, o.element)
        .attr("data-slot", "kanban-column-handle")
        .attr("data-dragging", String(isDragging))
        .attr("data-disabled", overlay ? "false" : flag(o.disabled))
      if (!overlay) {
        b = b
          .attr("data-dnd-handle", "column")
          .attr("role", "button")
          .attr("tabindex", "0")
          .attr("aria-disabled", String(o.disabled === true))
          .attr("aria-pressed", sortableDragging ? "true" : undefined)
          .attr("aria-roledescription", "sortable")
          .attr("aria-describedby", describedBy)
      }
      return b.attr(
        "class",
        cn(
          "opacity-0 transition-opacity group-hover/kanban-column:opacity-100",
          (o.cursor ?? true) && (isDragging ? "cursor-grabbing!" : "cursor-grab!"),
          o.className
        )
      )
    }
    const columnContent = (o: KanbanColumnContentOptions) =>
      el(h, o.element).attr("data-slot", "kanban-column-content").attr("class", cn("flex flex-col gap-2", o.className))
    const item = (o: KanbanItemOptions) => {
      const sortableDragging = !overlay && activeId === o.value
      const merged = o.handle !== undefined && o.handle !== false
      const cursor = typeof o.handle === "object" ? (o.handle.cursor ?? true) : true
      const base = overlay ? cn(o.className) : cn(sortableDragging && "opacity-50 z-50", o.disabled && "opacity-50", o.className)
      let b = el(h, o.element)
        .attr("data-slot", "kanban-item")
        .attr("data-value", o.value)
        .attr("data-dragging", String(overlay ? true : sortableDragging))
        .attr("data-disabled", overlay ? undefined : flag(o.disabled))
      if (!overlay) {
        b = b
          .attr("role", "button")
          .attr("tabindex", "0")
          .attr("aria-disabled", String(o.disabled === true))
          .attr("aria-pressed", sortableDragging ? "true" : undefined)
          .attr("aria-roledescription", "sortable")
          .attr("aria-describedby", describedBy)
        if (merged) b = b.attr("data-dnd-handle", "item")
      }
      return b.attr(
        "class",
        merged ? cn(cursor && (overlay || itemDragging ? "cursor-grabbing!" : "cursor-grab!"), base) : base
      )
    }
    const itemHandle = (o: KanbanHandleOptions) => {
      const isDragging = overlay ? true : itemDragging
      let b = el(h, o.element)
        .attr("data-slot", "kanban-item-handle")
        .attr("data-dragging", String(isDragging))
        .attr("data-disabled", overlay ? "false" : flag(o.disabled))
      if (!overlay) b = b.attr("data-dnd-handle", "item")
      return b.attr("class", cn((o.cursor ?? true) && (isDragging ? "cursor-grabbing!" : "cursor-grab!"), o.className))
    }
    return { column, columnHandle, columnContent, item, itemHandle } as KanbanOverlayParts<M>
  }

  const live = make(false)
  const ghost = make(true)

  return {
    activeId,
    ...live,
    columnHandle: live.columnHandle as KanbanParts_<M>["columnHandle"],
    root: (o: PartOptions = {}) =>
      parts.root(
        el(h, o.element)
          .attr("data-slot", "kanban")
          .attr("data-dragging", String(dragging))
          .attr("class", cn(dragging && "cursor-grabbing!", o.className))
      ) as any,
    board: (o: PartOptions = {}) =>
      el(h, o.element)
        .attr("data-slot", "kanban-board")
        .attr("class", cn("grid auto-rows-fr gap-4 sm:grid-cols-3", o.className)),
    overlay: (render, o = {}) => {
      const overlay = parts.overlay
      if (overlay === null) return ""
      return h.div
        .key("kanban-overlay")
        .attr("data-dnd-overlay", "")
        .attr("class", cn("z-50", "cursor-grabbing", o.className))
        .attr("style", overlay.style)
        .children(render({ value: overlay.id, variant: overlay.variant, parts: ghost }) as any)
    }
  } as KanbanParts_<M>
}


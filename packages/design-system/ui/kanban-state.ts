import type { KanbanColumn, KanbanLabels, KanbanMove } from '@repo/design-system/ui/kanban-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const kanbanLayoutColumnSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  itemIds: Schema.Array(Schema.String),
  disabled: Schema.Boolean,
});

export type KanbanLayoutColumn = typeof kanbanLayoutColumnSchema.Type;

export const kanbanMoveSchema = Schema.Struct({
  itemId: Schema.String,
  fromColumnId: Schema.String,
  toColumnId: Schema.String,
  fromIndex: Schema.Number,
  toIndex: Schema.Number,
});

export const kanbanMessage = UiSchema.TaggedEnum({
  Grab: { itemId: Schema.String },
  Drop: {},
  Cancel: {},
  DragStart: { itemId: Schema.String },
  DragOver: { columnId: Schema.NullOr(Schema.String) },
  DragEnd: {},
  MoveCard: {
    itemId: Schema.String,
    toColumnId: Schema.String,
    toIndex: Schema.optional(Schema.Number),
    keepGrabbed: Schema.optional(Schema.Boolean),
  },
  StepCard: {
    itemId: Schema.String,
    direction: Schema.Literals(['up', 'down', 'left', 'right']),
    keepGrabbed: Schema.optional(Schema.Boolean),
  },
});

export type KanbanMessage = typeof kanbanMessage.Type;

export const kanbanEvents = UiSchema.TaggedEnum({
  Moved: { columns: Schema.Array(kanbanLayoutColumnSchema), move: kanbanMoveSchema },
});

/** What the live region last said, as data; the view words it with the labels. */
const announcementSchema = Schema.NullOr(
  Schema.Struct({
    kind: Schema.Literals(['grabbed', 'dropped', 'moved', 'cancelled']),
    itemId: Schema.String,
    columnId: Schema.String,
    position: Schema.Number,
  }),
);

export type KanbanAnnouncement = typeof announcementSchema.Type;

export const kanbanSpec = {
  name: 'Kanban',
  props: Schema.Struct({
    columns: Schema.Array(kanbanLayoutColumnSchema),
    disabled: Schema.Boolean,
    /** Cards with a write in flight, which cannot move. */
    pending: Schema.Array(Schema.String),
  }),
  model: Schema.Struct({
    grabbedId: Schema.NullOr(Schema.String),
    draggingId: Schema.NullOr(Schema.String),
    overColumnId: Schema.NullOr(Schema.String),
    snapshot: Schema.NullOr(Schema.Array(kanbanLayoutColumnSchema)),
    announcement: announcementSchema,
  }),
  message: kanbanMessage,
  events: kanbanEvents,
} as const;

export type KanbanLayout = ReadonlyArray<KanbanLayoutColumn>;

export function findKanbanItem(layout: KanbanLayout, itemId: string) {
  for (let colIndex = 0; colIndex < layout.length; colIndex++) {
    const col = layout[colIndex];
    if (!col) {
      continue;
    }
    const itemIndex = col.itemIds.indexOf(itemId);
    if (itemIndex !== -1) {
      return { colIndex, column: col, itemIndex };
    }
  }
  return null;
}

export function moveKanbanItemTo(
  layout: KanbanLayout,
  itemId: string,
  toColumnId: string,
  toIndex?: number,
): { readonly layout: KanbanLayout; readonly info: KanbanMove } | null {
  const source = findKanbanItem(layout, itemId);
  if (!source || source.column.disabled) {
    return null;
  }
  const targetColIndex = layout.findIndex((col) => col.id === toColumnId);
  const targetCol = layout[targetColIndex];
  if (!targetCol || targetCol.disabled) {
    return null;
  }

  const next = layout.map((col) => ({ ...col, itemIds: [...col.itemIds] }));
  const fromIds = next[source.colIndex]?.itemIds;
  const toIds = next[targetColIndex]?.itemIds;
  if (!fromIds || !toIds) {
    return null;
  }

  fromIds.splice(source.itemIndex, 1);
  const clampedIndex =
    toIndex === undefined ? toIds.length : Math.max(0, Math.min(toIds.length, toIndex));

  if (source.column.id === toColumnId && clampedIndex === source.itemIndex) {
    return null;
  }

  toIds.splice(clampedIndex, 0, itemId);
  return {
    layout: next,
    info: {
      itemId,
      fromColumnId: source.column.id,
      toColumnId,
      fromIndex: source.itemIndex,
      toIndex: clampedIndex,
    },
  };
}

export function stepKanbanItem(
  layout: KanbanLayout,
  itemId: string,
  direction: 'up' | 'down' | 'left' | 'right',
): { readonly layout: KanbanLayout; readonly info: KanbanMove } | null {
  const source = findKanbanItem(layout, itemId);
  if (!source || source.column.disabled) {
    return null;
  }
  if (direction === 'up' || direction === 'down') {
    const delta = direction === 'up' ? -1 : 1;
    const nextIndex = source.itemIndex + delta;
    if (nextIndex < 0 || nextIndex >= source.column.itemIds.length) {
      return null;
    }
    return moveKanbanItemTo(layout, itemId, source.column.id, nextIndex);
  }
  const colDelta = direction === 'left' ? -1 : 1;
  let nextColIndex = source.colIndex + colDelta;
  while (nextColIndex >= 0 && nextColIndex < layout.length) {
    const candidate = layout[nextColIndex];
    if (candidate && !candidate.disabled) {
      const targetIndex = Math.min(source.itemIndex, candidate.itemIds.length);
      return moveKanbanItemTo(layout, itemId, candidate.id, targetIndex);
    }
    nextColIndex += colDelta;
  }
  return null;
}

export function applyKanbanLayout<T>(
  columns: ReadonlyArray<KanbanColumn<T>>,
  layout: KanbanLayout,
  getItemId: (item: T) => string,
): ReadonlyArray<KanbanColumn<T>> {
  const byId = new Map<string, T>();
  for (const col of columns) {
    for (const item of col.items) {
      byId.set(getItemId(item), item);
    }
  }
  const colById = new Map(columns.map((col) => [col.id, col] as const));
  return layout.map((entry) => {
    const original = colById.get(entry.id);
    const items: Array<T> = [];
    for (const id of entry.itemIds) {
      const found = byId.get(id);
      if (found !== undefined) {
        items.push(found);
      }
    }
    return {
      id: entry.id,
      title: original?.title ?? entry.title,
      disabled: original?.disabled ?? entry.disabled,
      items,
    };
  });
}

export function adjacentKanbanColumn(
  layout: KanbanLayout,
  columnId: string,
  delta: -1 | 1,
): KanbanLayoutColumn | null {
  const index = layout.findIndex((col) => col.id === columnId);
  if (index === -1) {
    return null;
  }
  let cursor = index + delta;
  while (cursor >= 0 && cursor < layout.length) {
    const col = layout[cursor];
    if (col && !col.disabled) {
      return col;
    }
    cursor += delta;
  }
  return null;
}

type Model = typeof kanbanSpec.model.Type;
type Props = typeof kanbanSpec.props.Type;
type Update = Component.Update<Model, KanbanMessage, typeof kanbanEvents.Type, Props>;

const movable = (props: Props, itemId: string) =>
  !props.disabled && !props.pending.includes(itemId);

const moved = (
  $: Update,
  result: { readonly layout: KanbanLayout; readonly info: KanbanMove } | null,
  grabbedId: string | null,
  kind: 'moved' | 'cancelled' = 'moved',
) =>
  result === null
    ? $.model
    : $.evolve({
        grabbedId,
        ...(kind === 'cancelled' ? { snapshot: null } : {}),
        announcement: {
          kind,
          itemId: result.info.itemId,
          columnId: result.info.toColumnId,
          position: result.info.toIndex + 1,
        },
      }).emit(kanbanEvents.Moved({ columns: result.layout, move: result.info }));

type Payload<Tag extends KanbanMessage['_tag']> = Omit<
  Extract<KanbanMessage, { _tag: Tag }>,
  '_tag'
>;

/** The board's state, shared by the web and native hosts. */
export const kanbanState = {
  init: (): Model => ({
    grabbedId: null,
    draggingId: null,
    overColumnId: null,
    snapshot: null,
    announcement: null,
  }),
  update: {
    Grab: ($: Update, { itemId }: Payload<'Grab'>) => {
      const found = findKanbanItem($.props.columns, itemId);
      return !movable($.props, itemId) || found === null
        ? $.model
        : $.evolve({
            grabbedId: itemId,
            snapshot: $.props.columns,
            announcement: {
              kind: 'grabbed',
              itemId,
              columnId: found.column.id,
              position: found.itemIndex + 1,
            },
          });
    },
    Drop: ($: Update) => {
      const { grabbedId } = $.model;
      const found = grabbedId === null ? null : findKanbanItem($.props.columns, grabbedId);
      return $.evolve({
        grabbedId: null,
        snapshot: null,
        announcement:
          found === null || grabbedId === null
            ? null
            : {
                kind: 'dropped',
                itemId: grabbedId,
                columnId: found.column.id,
                position: found.itemIndex + 1,
              },
      });
    },
    Cancel: ($: Update) => {
      // Keyboard moves are live, so a cancel moves the card back where it was picked up,
      // unless its move is already being saved: then it only lets go.
      const { grabbedId, snapshot } = $.model;
      const origin =
        grabbedId === null || snapshot === null || $.props.pending.includes(grabbedId)
          ? null
          : findKanbanItem(snapshot, grabbedId);
      const back =
        grabbedId === null || origin === null
          ? null
          : moveKanbanItemTo($.props.columns, grabbedId, origin.column.id, origin.itemIndex);
      if (back !== null) {
        return moved($, back, null, 'cancelled');
      }
      const here = grabbedId === null ? null : findKanbanItem($.props.columns, grabbedId);
      return $.evolve({
        grabbedId: null,
        snapshot: null,
        announcement:
          grabbedId === null || here === null
            ? null
            : {
                kind: 'cancelled',
                itemId: grabbedId,
                columnId: here.column.id,
                position: here.itemIndex + 1,
              },
      });
    },
    DragStart: ($: Update, { itemId }: Payload<'DragStart'>) =>
      movable($.props, itemId) ? $.evolve({ draggingId: itemId }) : $.model,
    DragOver: ($: Update, { columnId }: Payload<'DragOver'>) =>
      $.evolve({ overColumnId: columnId }),
    DragEnd: ($: Update) => $.evolve({ draggingId: null, overColumnId: null }),
    MoveCard: ($: Update, { itemId, toColumnId, toIndex, keepGrabbed }: Payload<'MoveCard'>) =>
      movable($.props, itemId)
        ? moved(
            $,
            moveKanbanItemTo($.props.columns, itemId, toColumnId, toIndex),
            keepGrabbed === true ? $.model.grabbedId : null,
          )
        : $.model,
    StepCard: ($: Update, { itemId, direction, keepGrabbed }: Payload<'StepCard'>) =>
      movable($.props, itemId)
        ? moved(
            $,
            stepKanbanItem($.props.columns, itemId, direction),
            keepGrabbed === true ? $.model.grabbedId : null,
          )
        : $.model,
  },
};

/** The board's order as ids, which the component compares and moves. */
export const kanbanLayout = <T>(
  columns: ReadonlyArray<KanbanColumn<T>>,
  getItemId: (item: T) => string,
): KanbanLayout =>
  columns.map((column) => ({
    id: column.id,
    title: column.title,
    itemIds: column.items.map(getItemId),
    disabled: column.disabled === true,
  }));

/**
 * What the live region says about the last grab, drop, move or cancel. A move
 * is only said once the caller's columns show it, so a declined move says nothing.
 */
export function kanbanAnnouncementText(
  announcement: NonNullable<KanbanAnnouncement>,
  labels: KanbanLabels,
  layout: KanbanLayout,
  nameOf: (id: string) => string,
) {
  const at = findKanbanItem(layout, announcement.itemId);
  if (
    at === null ||
    at.column.id !== announcement.columnId ||
    at.itemIndex + 1 !== announcement.position
  ) {
    return '';
  }
  const column = layout.find((c) => c.id === announcement.columnId)?.title ?? announcement.columnId;
  return fillLabel(labels[announcement.kind], {
    item: nameOf(announcement.itemId),
    column,
    position: announcement.position,
  });
}

import type { KanbanColumn, KanbanMoveInfo } from '@repo/design-system/ui/kanban-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const kanbanLayoutColumnSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  itemIds: Schema.Array(Schema.String),
  disabled: Schema.Boolean,
});

export type KanbanLayoutColumn = typeof kanbanLayoutColumnSchema.Type;

export const kanbanMoveInfoSchema = Schema.Struct({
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
  LayoutChanged: {
    columns: Schema.Array(kanbanLayoutColumnSchema),
    info: Schema.optional(kanbanMoveInfoSchema),
  },
});

export const kanbanSpec = {
  name: 'Kanban',
  props: Schema.Struct({
    columns: Schema.Array(kanbanLayoutColumnSchema),
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    grabbedId: Schema.NullOr(Schema.String),
    draggingId: Schema.NullOr(Schema.String),
    overColumnId: Schema.NullOr(Schema.String),
    snapshot: Schema.NullOr(Schema.Array(kanbanLayoutColumnSchema)),
    announcement: Schema.String,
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
): { readonly layout: KanbanLayout; readonly info: KanbanMoveInfo } | null {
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
): { readonly layout: KanbanLayout; readonly info: KanbanMoveInfo } | null {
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

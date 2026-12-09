import { expect, test } from 'bun:test';

import { kanbanLabels } from '@repo/design-system/ui/kanban-options';
import {
  kanbanAnnouncementText,
  moveKanbanItemTo,
  stepKanbanItem,
} from '@repo/design-system/ui/kanban-state';

const layout = [
  { id: 'todo', title: 'To do', itemIds: ['a', 'b'], disabled: false },
  { id: 'done', title: 'Done', itemIds: ['c'], disabled: false },
];
const nameOf = (id: string) => id.toUpperCase();
const moved = (columnId: string, position: number) =>
  ({ kind: 'moved', itemId: 'a', columnId, position }) as const;

test('a move is announced only once the columns show it', () => {
  const step = stepKanbanItem(layout, 'a', 'down');
  expect(step?.info).toEqual({
    itemId: 'a',
    fromColumnId: 'todo',
    toColumnId: 'todo',
    fromIndex: 0,
    toIndex: 1,
  });
  // The caller declined the step inside the column: the card is still first.
  expect(kanbanAnnouncementText(moved('todo', 2), kanbanLabels, layout, nameOf)).toBe('');
  // The caller stored it.
  expect(kanbanAnnouncementText(moved('todo', 2), kanbanLabels, step?.layout ?? [], nameOf)).toBe(
    'A moved to To do, position 2.',
  );
  // A declined move to another column says nothing either.
  expect(kanbanAnnouncementText(moved('done', 2), kanbanLabels, layout, nameOf)).toBe('');
  const across = moveKanbanItemTo(layout, 'a', 'done');
  expect(kanbanAnnouncementText(moved('done', 2), kanbanLabels, across?.layout ?? [], nameOf)).toBe(
    'A moved to Done, position 2.',
  );
});

test('a disabled column takes no card', () => {
  const locked = layout.map((c) => (c.id === 'done' ? { ...c, disabled: true } : c));
  expect(moveKanbanItemTo(locked, 'a', 'done')).toBeNull();
  expect(stepKanbanItem(locked, 'a', 'right')).toBeNull();
});

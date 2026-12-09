import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const kanbanMeta = {
  component: 'Kanban',
  whenNotToUse: [],
  aliases: ['board', 'task board', 'columns of cards'],
  example:
    "Kanban(h, { key: 'gallery-kanban', label: 'Sprint tasks', columns: model.columns, getItemId: (task) => task.id, getItemLabel: (task) => task.title, renderItem: (task) => taskRow(h, task), onColumnsChange: (next) => KanbanDemoMessage.ColumnsChanged({ columns: next }) })",
} satisfies ComponentMeta;

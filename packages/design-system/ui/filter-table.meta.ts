import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const filterTableMeta = {
  component: 'FilterTable',
  whenNotToUse: [],
  aliases: ['status table', 'faceted table', 'task table'],
  example:
    "FilterTable(h, { key: 'tasks', label: 'Tasks', columns: taskColumns, rows: taskRows, statuses: taskStatuses })",
} satisfies ComponentMeta;

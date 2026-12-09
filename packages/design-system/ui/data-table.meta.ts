import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const dataTableMeta = {
  component: 'DataTable',
  whenNotToUse: [],
  aliases: ['sortable table', 'searchable table'],
  example:
    "DataTable(h, { key: 'properties', label: 'Properties', data: rows, pageSize: 3, searchable: true, selectable: true, columns: [{ key: 'name', header: 'Name', sortable: true }] })",
} satisfies ComponentMeta;

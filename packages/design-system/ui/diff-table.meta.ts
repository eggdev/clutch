import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const diffTableMeta = {
  component: 'DiffTable',
  whenNotToUse: [],
  aliases: ['proposed changes', 'table diff', 'row diff'],
  example: "DiffTable(h, { title: 'Proposed menu cleanup', columns: diffColumns, rows: diffRows })",
} satisfies ComponentMeta;

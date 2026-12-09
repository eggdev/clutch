import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const recordsTableMeta = {
  component: 'RecordsTable',
  whenNotToUse: [],
  aliases: ['CRM table', 'company list'],
  example: "RecordsTable(h, { label: 'Companies', records: sampleRecords, selected: ['kumo'] })",
} satisfies ComponentMeta;

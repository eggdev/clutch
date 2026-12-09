import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tableMeta = {
  component: 'Table',
  whenNotToUse: [],
  aliases: ['html table', 'grid of rows'],
  example:
    "Table(h).children(TableCaption(h).children('A list of recent invoices.'), TableHeader(h).children(headRow), TableBody(h).children(rows))",
} satisfies ComponentMeta;

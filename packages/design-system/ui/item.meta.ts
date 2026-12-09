import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const itemMeta = {
  component: 'Item',
  whenNotToUse: [],
  aliases: ['row', 'list row'],
  example: "Item(h, { title: 'Search history', leading: Icon(h, { icon: Search, size: 16 }) })",
} satisfies ComponentMeta;

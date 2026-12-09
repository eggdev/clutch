import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const cardMeta = {
  component: 'Card',
  whenNotToUse: [],
  aliases: ['panel', 'tile', 'surface'],
  example: "Card(h, { layout: 'row', size: 'sm' }).children(Text(h).children(note.title))",
} satisfies ComponentMeta;

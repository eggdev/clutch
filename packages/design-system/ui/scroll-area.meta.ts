import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const scrollAreaMeta = {
  component: 'ScrollArea',
  whenNotToUse: [],
  aliases: ['scroll container'],
  example: 'ScrollArea(h, {}).children(tags.map((tag) => Text(h).children(tag)))',
} satisfies ComponentMeta;

import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockPriorityBadgesMeta = {
  component: 'BlockPriorityBadges',
  whenNotToUse: [],
  aliases: ['priority tag', 'priority label', 'urgency badge'],
  example: "BlockPriorityBadges(h, { key: 'priority-badges' })",
} satisfies ComponentMeta;

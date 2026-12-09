import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const timelineMeta = {
  component: 'Timeline',
  whenNotToUse: [],
  aliases: ['activity history', 'event list'],
  example: "Timeline(h, { label: 'Order history', items })",
} satisfies ComponentMeta;

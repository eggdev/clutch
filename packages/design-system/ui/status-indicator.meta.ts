import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const statusIndicatorMeta = {
  component: 'StatusIndicator',
  whenNotToUse: [],
  aliases: ['presence dot', 'online status'],
  example: "StatusIndicator(h, { status: 'online', size: 'sm' })",
} satisfies ComponentMeta;

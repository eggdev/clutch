import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const spinnerMeta = {
  component: 'Spinner',
  whenNotToUse: [],
  aliases: ['loader', 'activity indicator'],
  example: "Spinner(h, { label: 'Syncing', size: 'sm' })",
} satisfies ComponentMeta;

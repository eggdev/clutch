import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const spinnerMeta = {
  component: 'Spinner',
  whenNotToUse: [],
  aliases: ['loader', 'activity indicator'],
  example: "Spinner(h, { label: 'Saving', size: 'sm' })",
} satisfies ComponentMeta;

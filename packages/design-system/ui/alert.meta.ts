import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const alertMeta = {
  component: 'Alert',
  whenNotToUse: [],
  aliases: ['callout', 'banner', 'inline message'],
  example: "Alert(h, { variant: 'destructive', size: 'sm', description: model.error })",
} satisfies ComponentMeta;

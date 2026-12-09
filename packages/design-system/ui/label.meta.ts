import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const labelMeta = {
  component: 'Label',
  whenNotToUse: [],
  aliases: ['form label'],
  replaces: ['label'],
  example: "Label(h, { htmlFor: 'label-demo-email' }).children('Email')",
} satisfies ComponentMeta;

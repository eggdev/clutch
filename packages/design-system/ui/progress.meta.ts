import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const progressMeta = {
  component: 'Progress',
  whenNotToUse: [],
  aliases: ['progress bar', 'meter'],
  replaces: ['progress'],
  example: "Progress(h, { value: model.progress, label: 'Upload progress' })",
} satisfies ComponentMeta;

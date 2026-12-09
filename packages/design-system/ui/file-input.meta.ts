import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const fileInputMeta = {
  component: 'FileInput',
  whenNotToUse: [],
  aliases: ['file picker', 'upload input'],
  example:
    "FileInput(h, { key: 'avatar', attrs: { 'aria-label': 'Profile photo', accept: 'image/*' } })",
} satisfies ComponentMeta;

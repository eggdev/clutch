import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const fileInputMeta = {
  component: 'FileInput',
  whenNotToUse: [],
  aliases: ['file picker', 'upload input'],
  example:
    "Field(h, { label: 'Profile photo', children: FileInput(h, { key: 'avatar', attrs: { accept: 'image/*' } }) })",
} satisfies ComponentMeta;

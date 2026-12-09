import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const aspectRatioMeta = {
  component: 'AspectRatio',
  whenNotToUse: [],
  aliases: ['ratio box'],
  example: 'AspectRatio(h, { ratio: 16 / 9 }).children(image)',
} satisfies ComponentMeta;

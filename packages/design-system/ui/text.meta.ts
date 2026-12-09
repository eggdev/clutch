import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const textMeta = {
  component: 'Text',
  whenNotToUse: [],
  aliases: ['paragraph', 'body text'],
  replaces: ['p'],
  example: 'Text(h).children(model.signedInEmail)',
} satisfies ComponentMeta;

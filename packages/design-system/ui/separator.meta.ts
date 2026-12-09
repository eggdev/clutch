import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const separatorMeta = {
  component: 'Separator',
  whenNotToUse: [],
  aliases: ['divider', 'rule', 'hr'],
  replaces: ['hr'],
  example: "Separator(h, { orientation: 'vertical' })",
} satisfies ComponentMeta;

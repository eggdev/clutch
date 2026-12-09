import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const megaMenuMeta = {
  component: 'MegaMenu',
  whenNotToUse: [],
  aliases: ['site menu', 'flyout navigation'],
  example: "MegaMenu(h, { key: 'products', items: megaMenuItems })",
} satisfies ComponentMeta;

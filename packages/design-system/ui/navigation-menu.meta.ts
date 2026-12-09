import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const navigationMenuMeta = {
  component: 'NavigationMenu',
  whenNotToUse: [],
  aliases: ['top navigation', 'nav bar'],
  example: "NavigationMenu(h, { key: 'site', items: navigationItems })",
} satisfies ComponentMeta;

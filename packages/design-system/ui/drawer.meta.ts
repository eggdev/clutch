import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const drawerMeta = {
  component: 'Drawer',
  whenNotToUse: [],
  aliases: ['bottom sheet', 'swipe panel'],
  example:
    "Drawer(h, { key: 'activity', direction: 'right', view: (d) => h.div.children(d.trigger().children('Open activity'), d.content()?.children(DrawerHeader(h).children(d.title().children('Activity'), d.description().children('Everything from this week.')), DrawerFooter(h).children(d.close().children('Close')))) })",
} satisfies ComponentMeta;

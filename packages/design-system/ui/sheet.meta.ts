import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sheetMeta = {
  component: 'Sheet',
  whenNotToUse: [],
  aliases: ['side panel', 'drawer', 'slide-over'],
  example:
    "Sheet(h, { key: 'filters', container: 'parent', dismissible: false, view: (d) => h.div.children(d.trigger().children('Open in pane'), d.content({ side: 'right', size: 'sm' })?.children(SheetHeader(h).children(d.title().children('Filters')), SheetFooter(h).children(d.close().children('Apply filters')))) })",
} satisfies ComponentMeta;

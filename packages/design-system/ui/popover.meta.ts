import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const popoverMeta = {
  component: 'Popover',
  whenNotToUse: [],
  aliases: ['popup', 'flyout'],
  example:
    "Popover(h, { key: 'arrow', sideOffset: 8, collisionPadding: 8, view: (p) => h.div.children(p.trigger(Button(h, { variant: 'outline' })).children('With arrow'), p.content({ width: 224, arrow: true })?.children(Text(h).children('Points at its trigger.'))) })",
} satisfies ComponentMeta;

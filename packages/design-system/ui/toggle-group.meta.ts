import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const toggleGroupMeta = {
  component: 'ToggleGroup',
  whenNotToUse: [],
  aliases: ['segmented control'],
  example:
    "ToggleGroup(h, { key: 'align', type: 'single', defaultValue: ['left'], view: (g) => g.root().children(g.item('left').attr('aria-label', 'Align left').children(Icon(h, { icon: AlignLeft, size: 16 })), g.item('center').attr('aria-label', 'Align center').children(Icon(h, { icon: AlignCenter, size: 16 }))) })",
} satisfies ComponentMeta;

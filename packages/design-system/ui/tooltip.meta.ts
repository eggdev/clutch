import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tooltipMeta = {
  component: 'Tooltip',
  whenNotToUse: [],
  aliases: ['hint', 'title tip'],
  example:
    "Tooltip(h, { key: 'add', view: (t) => h.div.children(t.trigger(Button(h, { variant: 'outline', label: 'Add' })), t.content().children('Add to library')) })",
} satisfies ComponentMeta;

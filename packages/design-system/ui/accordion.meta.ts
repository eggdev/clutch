import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const accordionMeta = {
  component: 'Accordion',
  whenNotToUse: [],
  aliases: ['disclosure group', 'expandable sections', 'FAQ'],
  example:
    "Accordion(h, { key: 'files', type: 'multiple', headingLevel: 2, view: (a) => a.root().children(files.map(([value, title, meta, body]) => a.item({ value, view: (i) => h.div.children(i.trigger({ meta }).children(title), i.content().children(body)) }))) })",
} satisfies ComponentMeta;

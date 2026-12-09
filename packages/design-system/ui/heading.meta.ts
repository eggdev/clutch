import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const headingMeta = {
  component: 'Heading',
  whenNotToUse: [
    {
      when: 'Raw h1 to h4 elements in product code',
      why: 'a raw heading skips the type scale and the outline rules that the system holds',
      instead: 'H1 for the page title, Heading below it',
    },
  ],
  aliases: ['title', 'section title', 'h2'],
  replaces: ['h2', 'h3', 'h4'],
  example: "Heading(h, 2).children(space?.name ?? 'General')",
} satisfies ComponentMeta;

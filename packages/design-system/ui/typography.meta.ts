import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const typographyMeta = {
  component: 'H1',
  whenNotToUse: [
    {
      when: 'Raw h1 to h4 elements in product code',
      why: 'a raw heading skips the type scale and the outline rules that the system holds',
      instead: 'H1 for the page title, Heading below it',
    },
  ],
  aliases: ['page title', 'prose'],
  replaces: ['h1'],
  example: "Typography.H1(h).children('Settings')",
} satisfies ComponentMeta;

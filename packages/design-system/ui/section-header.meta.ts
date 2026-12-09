import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sectionHeaderMeta = {
  component: 'SectionHeader',
  whenNotToUse: [],
  aliases: ['section title', 'page header'],
  example: "SectionHeader(h, { title: 'Recent activity', size: 'sm' })",
} satisfies ComponentMeta;

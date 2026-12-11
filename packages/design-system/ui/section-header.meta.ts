import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sectionHeaderMeta = {
  component: 'sectionHeader',
  whenNotToUse: [],
  aliases: ['section title', 'page header'],
  example: "sectionHeader(h, { title: 'Recent activity', size: 'sm' })",
} satisfies ComponentMeta;

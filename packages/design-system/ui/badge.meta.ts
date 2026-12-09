import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const badgeMeta = {
  component: 'Badge',
  whenNotToUse: [],
  aliases: ['chip', 'tag', 'pill', 'status label'],
  example: "Badge(h, { label: 'Works offline', variant: 'secondary', size: 'sm', dot: true })",
} satisfies ComponentMeta;

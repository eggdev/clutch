import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const statCardMeta = {
  component: 'StatCard',
  whenNotToUse: [],
  aliases: ['metric card', 'KPI', 'stat'],
  example:
    "StatCard(h, { label: 'Total revenue', value: '$45,231.89', change: { value: '+20.1%', trend: 'up' }, description: 'from last month' })",
} satisfies ComponentMeta;

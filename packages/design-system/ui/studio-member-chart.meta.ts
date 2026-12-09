import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const studioMemberChartMeta = {
  component: 'StudioMemberChart',
  whenNotToUse: [],
  aliases: ['member growth chart'],
  example: "StudioMemberChart(h, { key: 'members', daily: memberDaily, endDate: '2025-07-14' })",
} satisfies ComponentMeta;

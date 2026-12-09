import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sunburstChartMeta = {
  component: 'SunburstChart',
  whenNotToUse: [],
  aliases: ['hierarchy donut', 'nested pie'],
  example: "SunburstChart(h, { ...shared, size: 420, ariaLabel: 'Revenue breakdown' })",
} satisfies ComponentMeta;

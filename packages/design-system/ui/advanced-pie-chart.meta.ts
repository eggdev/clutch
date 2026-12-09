import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const advancedPieChartMeta = {
  component: 'AdvancedPieChart',
  whenNotToUse: [],
  aliases: ['donut chart', 'pie chart with center'],
  example:
    "AdvancedPieChart(h, { ...donut, size: 240, ariaLabel: 'Revenue by category', center: { variant: 'stacked', label: 'Total', value: '$4,200' } })",
} satisfies ComponentMeta;

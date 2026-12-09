import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const areaChartMeta = {
  component: 'AreaChart',
  whenNotToUse: [],
  aliases: ['area graph', 'stacked area', 'filled line chart'],
  example:
    "AreaChart(h, { key: 'visitors', title: 'Visitors', data: monthlyVisitors, xKey: 'month', series: [{ key: 'mobile', label: 'Mobile', token: 'data-2' }, { key: 'desktop', label: 'Desktop', token: 'data-1' }], gradient: true, emptyMessage: 'No visitors in these months' })",
} satisfies ComponentMeta;

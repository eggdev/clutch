import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const lineChartMeta = {
  component: 'LineChart',
  whenNotToUse: [],
  aliases: ['line graph', 'trend chart', 'time series'],
  example:
    "LineChart(h, { key: 'visitors', title: 'Visitors', data: monthlyVisitors, xKey: 'month', series: [{ key: 'desktop', label: 'Desktop', token: 'data-1' }], dots: true, emptyMessage: 'No visitors in these months' })",
} satisfies ComponentMeta;

import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const barChartMeta = {
  component: 'BarChart',
  whenNotToUse: [],
  aliases: ['bar graph', 'column chart', 'histogram', 'stacked bars'],
  example:
    "BarChart(h, { key: 'visitors', title: 'Visitors', data: model.visits, xKey: 'month', series: [{ key: 'desktop', label: 'Desktop', token: 'data-1' }], emptyMessage: 'No visitors in these months', emptyAction: { label: 'Show all months', onPress: VisitsMessage.ShowedAllMonths() } })",
} satisfies ComponentMeta;

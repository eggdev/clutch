import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const advancedSeriesChartMeta = {
  component: 'AdvancedSeriesChart',
  whenNotToUse: [],
  aliases: ['series chart', 'multi-series line chart'],
  example:
    'AdvancedSeriesChart(h, { kind: demo.kind, title: demo.title, data: demo.data, series: demo.series, legendHoveredIndex: model.hovered })',
} satisfies ComponentMeta;

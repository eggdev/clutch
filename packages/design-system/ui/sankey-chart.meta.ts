import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const sankeyChartMeta = {
  component: 'SankeyChart',
  whenNotToUse: [],
  aliases: ['flow diagram', 'alluvial chart'],
  example:
    "SankeyChart(h, { data: sankeyData, highlight: model.highlight, onHighlightChange: (highlight) => SankeyMessage.Highlighted({ highlight }), ariaLabel: 'Visitor flow from sources to outcomes' })",
} satisfies ComponentMeta;

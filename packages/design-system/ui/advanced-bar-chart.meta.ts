import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const advancedBarChartMeta = {
  component: 'AdvancedBarChart',
  whenNotToUse: [],
  aliases: ['animated bar chart'],
  example: "AdvancedBarChart(h, barBasicOptions('base', model.replay, model.hovered))",
} satisfies ComponentMeta;

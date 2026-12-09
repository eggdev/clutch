import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const advancedPieLegendMeta = {
  component: 'AdvancedPieLegend',
  whenNotToUse: [],
  aliases: ['pie legend', 'donut legend'],
  example:
    'AdvancedPieLegend(h, { items: data.map((item) => ({ label: item.label, value: item.value, color: item.color })), hoveredIndex: model.hovered, onHoverChange: (index) => PieMessage.Hovered({ index }) })',
} satisfies ComponentMeta;

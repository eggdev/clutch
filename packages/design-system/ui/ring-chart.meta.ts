import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const ringChartMeta = {
  component: 'RingChart',
  whenNotToUse: [],
  aliases: ['activity rings', 'radial progress'],
  example:
    "RingChart(h, { data, hoveredIndex: model.hovered, onHoverChange: hoverRing, size: 260, baseInnerRadius: 60, ariaLabel: 'Daily activity rings' })",
} satisfies ComponentMeta;

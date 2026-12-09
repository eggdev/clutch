import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockHorizonChartMeta = {
  component: 'BlockHorizonChart',
  whenNotToUse: [],
  aliases: ['horizon chart', 'banded sparklines', 'many series against average'],
  example:
    "BlockHorizonChart(h, { key: 'horizon-chart', title: 'Bookings by appointment type', series: horizonSeries, start: horizonStart, unit: 'bookings', seriesLabel: 'Type', gridLabel: 'Daily bookings for twelve appointment types', empty: { title: 'No bookings yet' } })",
} satisfies ComponentMeta;

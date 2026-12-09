import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockSmallMultiplesMeta = {
  component: 'BlockSmallMultiples',
  whenNotToUse: [],
  aliases: ['small multiples', 'chart grid', 'trellis chart'],
  example:
    "BlockSmallMultiples(h, { key: 'small-multiples', title: 'Bookings by clinic', series: clinicSeries, periods: clinicWeeks, gridLabel: 'Weekly bookings at eight clinics', seriesLabel: 'Clinic', totalLabel: 'All clinics, scaled to fit', empty: { title: 'No bookings yet' } })",
} satisfies ComponentMeta;

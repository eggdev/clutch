import { ComparisonTable } from '@repo/design-system/ui/web/comparison-table';
import { RecordsTable } from '@repo/design-system/ui/web/records-table';
import type { Html } from 'effect/ui/html';

export const galleryRecordsComparison = <M>(h: Html.H<M>) => ({
  'records-table': () => RecordsTable(h),
  'comparison-table': () =>
    ComparisonTable(h, {
      label: 'Plan features',
      tiers: ['Personal', 'Enterprise'],
      features: [
        { label: 'Unlimited projects', values: [true, true] },
        { label: 'All components', values: [true, true] },
        { label: 'Team-wide usage', values: [false, true] },
        { label: 'Priority support', values: [false, true] },
      ],
    }),
});

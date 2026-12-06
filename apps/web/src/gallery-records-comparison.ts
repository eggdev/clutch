import { ComparisonTable } from '@repo/design-system/ui/web/comparison-table';
import { RecordsTable } from '@repo/design-system/ui/web/records-table';
import type { Html } from 'effect/ui/html';

export const galleryRecordsComparison = <M>(h: Html.H<M>) => ({
  'records-table': () => RecordsTable(h),
  'comparison-table': () => ComparisonTable(h),
});

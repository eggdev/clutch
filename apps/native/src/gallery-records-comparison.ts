import { ComparisonTable } from '@repo/design-system/ui/native/comparison-table';
import { RecordsTable } from '@repo/design-system/ui/native/records-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const galleryRecordsComparison = <M>(h: ThemedH<M>) => ({
  'records-table': () => RecordsTable(h),
  'comparison-table': () => ComparisonTable(h),
});

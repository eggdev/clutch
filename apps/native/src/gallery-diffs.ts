import { DiffTable } from '@repo/design-system/ui/native/diff-table';
import { FileDiff } from '@repo/design-system/ui/native/file-diff';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryDiffs<M>(h: ThemedH<M>) {
  return {
    'diff-table': () => DiffTable(h),
    'file-diff': () => FileDiff(h),
  };
}

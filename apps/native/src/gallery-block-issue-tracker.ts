import { BlockIssueTracker } from '@repo/design-system/ui/native/block-issue-tracker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockIssueTracker<M>(h: ThemedH<M>) {
  return {
    'block-issue-tracker': () => BlockIssueTracker(h, { key: 'issue-tracker' }),
  };
}

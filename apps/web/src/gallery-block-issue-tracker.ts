import { BlockIssueTracker } from '@repo/design-system/ui/web/block-issue-tracker';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockIssueTracker<M>(h: Html.H<M>) {
  return {
    'block-issue-tracker': () =>
      blockFrame(h).children(BlockIssueTracker(h, { key: 'issue-tracker' })),
  };
}

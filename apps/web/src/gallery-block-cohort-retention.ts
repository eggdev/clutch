import { BlockCohortRetention } from '@repo/design-system/ui/web/block-cohort-retention';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCohortRetention<M>(h: Html.H<M>) {
  return {
    'block-cohort-retention': () =>
      blockFrame(h).children(BlockCohortRetention(h, { key: 'cohort-retention' })),
  };
}

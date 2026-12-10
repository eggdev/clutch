import { BlockLeadScoring } from '@repo/design-system/ui/web/block-lead-scoring';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockLeadScoring<M>(h: Html.H<M>) {
  return {
    'block-lead-scoring': () =>
      blockFrame(h).children(BlockLeadScoring(h, { key: 'lead-scoring' })),
  };
}

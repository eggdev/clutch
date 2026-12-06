import { BlockCycleProgress } from '@repo/design-system/ui/web/block-cycle-progress';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCycleProgress<M>(h: Html.H<M>) {
  return {
    'block-cycle-progress': () =>
      blockFrame(h).children(BlockCycleProgress(h, { key: 'cycle-progress' })),
  };
}

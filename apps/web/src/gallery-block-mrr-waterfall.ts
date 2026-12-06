import { BlockMrrWaterfall } from '@repo/design-system/ui/web/block-mrr-waterfall';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMrrWaterfall<M>(h: Html.H<M>) {
  return {
    'block-mrr-waterfall': () =>
      blockFrame(h).children(BlockMrrWaterfall(h, { key: 'mrr-waterfall' })),
  };
}

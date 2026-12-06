import { BlockSmallMultiples } from '@repo/design-system/ui/web/block-small-multiples';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSmallMultiples<M>(h: Html.H<M>) {
  return {
    'block-small-multiples': () =>
      blockFrame(h).children(BlockSmallMultiples(h, { key: 'small-multiples' })),
  };
}

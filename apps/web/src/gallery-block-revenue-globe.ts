import { BlockRevenueGlobe } from '@repo/design-system/ui/web/block-revenue-globe';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockRevenueGlobe<M>(h: Html.H<M>) {
  return {
    'block-revenue-globe': () =>
      blockFrame(h).children(BlockRevenueGlobe(h, { key: 'revenue-globe' })),
  };
}

import { BlockRevenueExplorer } from '@repo/design-system/ui/web/block-revenue-explorer';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockRevenueExplorer<M>(h: Html.H<M>) {
  return {
    'block-revenue-explorer': () =>
      blockFrame(h).children(BlockRevenueExplorer(h, { key: 'revenue-explorer' })),
  };
}

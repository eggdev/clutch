import { BlockChoroplethExplorer } from '@repo/design-system/ui/web/block-choropleth-explorer';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockChoroplethExplorer<M>(h: Html.H<M>) {
  return {
    'block-choropleth-explorer': () =>
      blockFrame(h).children(BlockChoroplethExplorer(h, { key: 'choropleth-explorer' })),
  };
}

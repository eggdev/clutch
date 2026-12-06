import { BlockExplodedView } from '@repo/design-system/ui/web/block-exploded-view';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockExplodedView<M>(h: Html.H<M>) {
  return {
    'block-exploded-view': () =>
      blockFrame(h).children(BlockExplodedView(h, { key: 'exploded-view' })),
  };
}

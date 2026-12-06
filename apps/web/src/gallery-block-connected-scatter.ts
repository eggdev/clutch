import { BlockConnectedScatter } from '@repo/design-system/ui/web/block-connected-scatter';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockConnectedScatter<M>(h: Html.H<M>) {
  return {
    'block-connected-scatter': () =>
      blockFrame(h).children(BlockConnectedScatter(h, { key: 'connected-scatter' })),
  };
}

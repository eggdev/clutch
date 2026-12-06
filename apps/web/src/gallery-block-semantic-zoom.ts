import { BlockSemanticZoom } from '@repo/design-system/ui/web/block-semantic-zoom';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSemanticZoom<M>(h: Html.H<M>) {
  return {
    'block-semantic-zoom': () =>
      blockFrame(h).children(BlockSemanticZoom(h, { key: 'semantic-zoom' })),
  };
}

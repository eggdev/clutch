import { BlockModelArena } from '@repo/design-system/ui/web/block-model-arena';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockModelArena<M>(h: Html.H<M>) {
  return {
    'block-model-arena': () => blockFrame(h).children(BlockModelArena(h, { key: 'model-arena' })),
  };
}

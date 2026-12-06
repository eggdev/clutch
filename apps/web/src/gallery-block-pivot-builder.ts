import { BlockPivotBuilder } from '@repo/design-system/ui/web/block-pivot-builder';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockPivotBuilder<M>(h: Html.H<M>) {
  return {
    'block-pivot-builder': () =>
      blockFrame(h).children(BlockPivotBuilder(h, { key: 'pivot-builder' })),
  };
}

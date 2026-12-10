import { BlockModelPicker } from '@repo/design-system/ui/web/block-model-picker';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockModelPicker<M>(h: Html.H<M>) {
  return {
    'block-model-picker': () =>
      blockFrame(h).children(BlockModelPicker(h, { key: 'model-picker' })),
  };
}

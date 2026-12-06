import { BlockSelectionToolbar } from '@repo/design-system/ui/web/block-selection-toolbar';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockSelectionToolbar<M>(h: Html.H<M>) {
  return {
    'block-selection-toolbar': () =>
      blockFrame(h).children(BlockSelectionToolbar(h, { key: 'selection-toolbar' })),
  };
}

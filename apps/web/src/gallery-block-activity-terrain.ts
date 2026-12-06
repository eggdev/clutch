import { BlockActivityTerrain } from '@repo/design-system/ui/web/block-activity-terrain';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockActivityTerrain<M>(h: Html.H<M>) {
  return {
    'block-activity-terrain': () =>
      blockFrame(h).children(BlockActivityTerrain(h, { key: 'activity-terrain' })),
  };
}

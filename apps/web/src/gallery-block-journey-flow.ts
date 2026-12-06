import { BlockJourneyFlow } from '@repo/design-system/ui/web/block-journey-flow';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockJourneyFlow<M>(h: Html.H<M>) {
  return {
    'block-journey-flow': () =>
      blockFrame(h).children(BlockJourneyFlow(h, { key: 'journey-flow' })),
  };
}

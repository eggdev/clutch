import { BlockActivityFeed } from '@repo/design-system/ui/web/block-activity-feed';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockActivityFeed<M>(h: Html.H<M>) {
  return {
    'block-activity-feed': () =>
      blockFrame(h).children(BlockActivityFeed(h, { key: 'activity-feed' })),
  };
}

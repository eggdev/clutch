import { BlockAccountHealth } from '@repo/design-system/ui/web/block-account-health';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockAccountHealth<M>(h: Html.H<M>) {
  return {
    'block-account-health': () =>
      blockFrame(h).children(BlockAccountHealth(h, { key: 'account-health' })),
  };
}

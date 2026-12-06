import { BlockLineReplay } from '@repo/design-system/ui/web/block-line-replay';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockLineReplay<M>(h: Html.H<M>) {
  return {
    'block-line-replay': () => blockFrame(h).children(BlockLineReplay(h, { key: 'line-replay' })),
  };
}

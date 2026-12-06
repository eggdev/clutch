import { BlockMagicLink } from '@repo/design-system/ui/web/block-magic-link';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMagicLink<M>(h: Html.H<M>) {
  return {
    'block-magic-link': () => blockFrame(h).children(BlockMagicLink(h, { key: 'magic-link' })),
  };
}

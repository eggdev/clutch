import { BlockHelpCenter } from '@repo/design-system/ui/web/block-help-center';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockHelpCenter<M>(h: Html.H<M>) {
  return {
    'block-help-center': () => blockFrame(h).children(BlockHelpCenter(h, { key: 'help-center' })),
  };
}

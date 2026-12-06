import { BlockLogin } from '@repo/design-system/ui/web/block-login';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockLogin<M>(h: Html.H<M>) {
  return {
    'block-login': () => blockFrame(h).children(BlockLogin(h, { key: 'login' })),
  };
}

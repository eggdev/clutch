import { BlockTwoFactorSetup } from '@repo/design-system/ui/web/block-two-factor-setup';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockTwoFactorSetup<M>(h: Html.H<M>) {
  return {
    'block-two-factor-setup': () =>
      blockFrame(h).children(BlockTwoFactorSetup(h, { key: 'two-factor-setup' })),
  };
}

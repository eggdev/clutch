import { BlockCheckoutSummary } from '@repo/design-system/ui/web/block-checkout-summary';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCheckoutSummary<M>(h: Html.H<M>) {
  return {
    'block-checkout-summary': () =>
      blockFrame(h).children(BlockCheckoutSummary(h, { key: 'checkout-summary' })),
  };
}

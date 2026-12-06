import { BlockCustomerGalaxy } from '@repo/design-system/ui/web/block-customer-galaxy';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockCustomerGalaxy<M>(h: Html.H<M>) {
  return {
    'block-customer-galaxy': () =>
      blockFrame(h).children(BlockCustomerGalaxy(h, { key: 'customer-galaxy' })),
  };
}

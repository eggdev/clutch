import { BlockProductListing } from '@repo/design-system/ui/web/block-product-listing';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockProductListing<M>(h: Html.H<M>) {
  return {
    'block-product-listing': () =>
      blockFrame(h).children(BlockProductListing(h, { key: 'product-listing' })),
  };
}

import { BlockProductListing } from '@repo/design-system/ui/native/block-product-listing';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockProductListing<M>(h: ThemedH<M>) {
  return {
    'block-product-listing': () => BlockProductListing(h, { key: 'product-listing' }),
  };
}

import { BlockDeliveryTracker } from '@repo/design-system/ui/native/block-delivery-tracker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockDeliveryTracker<M>(h: ThemedH<M>) {
  return {
    'block-delivery-tracker': () => BlockDeliveryTracker(h, { key: 'delivery-tracker' }),
  };
}

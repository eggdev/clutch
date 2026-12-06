import { BlockAvailabilityPicker } from '@repo/design-system/ui/native/block-availability-picker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAvailabilityPicker<M>(h: ThemedH<M>) {
  return {
    'block-availability-picker': () => BlockAvailabilityPicker(h, { key: 'availability-picker' }),
  };
}

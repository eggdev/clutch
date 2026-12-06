import { BlockAvailabilityPicker } from '@repo/design-system/ui/web/block-availability-picker';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockAvailabilityPicker<M>(h: Html.H<M>) {
  return {
    'block-availability-picker': () =>
      blockFrame(h).children(BlockAvailabilityPicker(h, { key: 'availability-picker' })),
  };
}

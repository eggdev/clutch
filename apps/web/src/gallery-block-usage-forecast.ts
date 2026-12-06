import { BlockUsageForecast } from '@repo/design-system/ui/web/block-usage-forecast';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockUsageForecast<M>(h: Html.H<M>) {
  return {
    'block-usage-forecast': () =>
      blockFrame(h).children(BlockUsageForecast(h, { key: 'usage-forecast' })),
  };
}

import { BlockHorizonChart } from '@repo/design-system/ui/web/block-horizon-chart';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockHorizonChart<M>(h: Html.H<M>) {
  return {
    'block-horizon-chart': () =>
      blockFrame(h).children(BlockHorizonChart(h, { key: 'horizon-chart' })),
  };
}

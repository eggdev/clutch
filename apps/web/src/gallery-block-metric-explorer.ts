import { BlockMetricExplorer } from '@repo/design-system/ui/web/block-metric-explorer';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMetricExplorer<M>(h: Html.H<M>) {
  return {
    'block-metric-explorer': () =>
      blockFrame(h).children(BlockMetricExplorer(h, { key: 'metric-explorer' })),
  };
}

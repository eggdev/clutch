import { BlockMetricsDashboard } from '@repo/design-system/ui/web/block-metrics-dashboard';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMetricsDashboard<M>(h: Html.H<M>) {
  return {
    'block-metrics-dashboard': () =>
      blockFrame(h).children(BlockMetricsDashboard(h, { key: 'metrics-dashboard' })),
  };
}

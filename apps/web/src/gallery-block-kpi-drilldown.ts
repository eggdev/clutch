import { BlockKpiDrilldown } from '@repo/design-system/ui/web/block-kpi-drilldown';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockKpiDrilldown<M>(h: Html.H<M>) {
  return {
    'block-kpi-drilldown': () =>
      blockFrame(h).children(BlockKpiDrilldown(h, { key: 'kpi-drilldown' })),
  };
}

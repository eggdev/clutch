import { BlockTaskBreakdown } from '@repo/design-system/ui/web/block-task-breakdown';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockTaskBreakdown<M>(h: Html.H<M>) {
  return {
    'block-task-breakdown': () =>
      blockFrame(h).children(BlockTaskBreakdown(h, { key: 'task-breakdown' })),
  };
}

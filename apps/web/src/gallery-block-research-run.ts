import { BlockResearchRun } from '@repo/design-system/ui/web/block-research-run';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockResearchRun<M>(h: Html.H<M>) {
  return {
    'block-research-run': () =>
      blockFrame(h).children(BlockResearchRun(h, { key: 'research-run' })),
  };
}

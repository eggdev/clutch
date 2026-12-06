import { BlockMarketTerminal } from '@repo/design-system/ui/web/block-market-terminal';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMarketTerminal<M>(h: Html.H<M>) {
  return {
    'block-market-terminal': () =>
      blockFrame(h).children(BlockMarketTerminal(h, { key: 'market-terminal' })),
  };
}

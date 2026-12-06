import { BlockUptimeStatus } from '@repo/design-system/ui/web/block-uptime-status';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockUptimeStatus<M>(h: Html.H<M>) {
  return {
    'block-uptime-status': () =>
      blockFrame(h).children(BlockUptimeStatus(h, { key: 'uptime-status' })),
  };
}

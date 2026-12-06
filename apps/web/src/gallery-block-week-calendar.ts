import { BlockWeekCalendar } from '@repo/design-system/ui/web/block-week-calendar';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockWeekCalendar<M>(h: Html.H<M>) {
  return {
    'block-week-calendar': () =>
      blockFrame(h).children(BlockWeekCalendar(h, { key: 'week-calendar' })),
  };
}

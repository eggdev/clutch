import { BlockGanttTimeline } from '@repo/design-system/ui/native/block-gantt-timeline';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockGanttTimeline<M>(h: ThemedH<M>) {
  return {
    'block-gantt-timeline': () => BlockGanttTimeline(h, { key: 'gantt-timeline' }),
  };
}

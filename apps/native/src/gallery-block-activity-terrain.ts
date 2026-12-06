import { BlockActivityTerrain } from '@repo/design-system/ui/native/block-activity-terrain';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockActivityTerrain<M>(h: ThemedH<M>) {
  return {
    'block-activity-terrain': () => BlockActivityTerrain(h, { key: 'activity-terrain' }),
  };
}

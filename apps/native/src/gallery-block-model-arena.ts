import { BlockModelArena } from '@repo/design-system/ui/native/block-model-arena';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockModelArena<M>(h: ThemedH<M>) {
  return {
    'block-model-arena': () => BlockModelArena(h, { key: 'model-arena' }),
  };
}

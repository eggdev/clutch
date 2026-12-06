import { BlockMrrWaterfall } from '@repo/design-system/ui/native/block-mrr-waterfall';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMrrWaterfall<M>(h: ThemedH<M>) {
  return {
    'block-mrr-waterfall': () => BlockMrrWaterfall(h, { key: 'mrr-waterfall' }),
  };
}

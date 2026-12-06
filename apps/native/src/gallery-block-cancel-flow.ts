import { BlockCancelFlow } from '@repo/design-system/ui/native/block-cancel-flow';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCancelFlow<M>(h: ThemedH<M>) {
  return {
    'block-cancel-flow': () => BlockCancelFlow(h, { key: 'cancel-flow' }),
  };
}

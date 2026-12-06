import { BlockConnectedScatter } from '@repo/design-system/ui/native/block-connected-scatter';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockConnectedScatter<M>(h: ThemedH<M>) {
  return {
    'block-connected-scatter': () => BlockConnectedScatter(h, { key: 'connected-scatter' }),
  };
}

import { BlockSmallMultiples } from '@repo/design-system/ui/native/block-small-multiples';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSmallMultiples<M>(h: ThemedH<M>) {
  return {
    'block-small-multiples': () => BlockSmallMultiples(h, { key: 'small-multiples' }),
  };
}

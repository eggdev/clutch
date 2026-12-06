import { BlockRevenueGlobe } from '@repo/design-system/ui/native/block-revenue-globe';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockRevenueGlobe<M>(h: ThemedH<M>) {
  return {
    'block-revenue-globe': () => BlockRevenueGlobe(h, { key: 'revenue-globe' }),
  };
}

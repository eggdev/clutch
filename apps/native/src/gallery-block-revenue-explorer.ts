import { BlockRevenueExplorer } from '@repo/design-system/ui/native/block-revenue-explorer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockRevenueExplorer<M>(h: ThemedH<M>) {
  return {
    'block-revenue-explorer': () => BlockRevenueExplorer(h, { key: 'revenue-explorer' }),
  };
}

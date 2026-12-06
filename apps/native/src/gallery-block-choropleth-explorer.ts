import { BlockChoroplethExplorer } from '@repo/design-system/ui/native/block-choropleth-explorer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockChoroplethExplorer<M>(h: ThemedH<M>) {
  return {
    'block-choropleth-explorer': () => BlockChoroplethExplorer(h, { key: 'choropleth-explorer' }),
  };
}

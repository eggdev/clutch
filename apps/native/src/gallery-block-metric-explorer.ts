import { BlockMetricExplorer } from '@repo/design-system/ui/native/block-metric-explorer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMetricExplorer<M>(h: ThemedH<M>) {
  return {
    'block-metric-explorer': () => BlockMetricExplorer(h, { key: 'metric-explorer' }),
  };
}

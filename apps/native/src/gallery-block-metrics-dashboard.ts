import { BlockMetricsDashboard } from '@repo/design-system/ui/native/block-metrics-dashboard';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMetricsDashboard<M>(h: ThemedH<M>) {
  return {
    'block-metrics-dashboard': () => BlockMetricsDashboard(h, { key: 'metrics-dashboard' }),
  };
}

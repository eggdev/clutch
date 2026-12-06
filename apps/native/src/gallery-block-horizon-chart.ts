import { BlockHorizonChart } from '@repo/design-system/ui/native/block-horizon-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockHorizonChart<M>(h: ThemedH<M>) {
  return {
    'block-horizon-chart': () => BlockHorizonChart(h, { key: 'horizon-chart' }),
  };
}

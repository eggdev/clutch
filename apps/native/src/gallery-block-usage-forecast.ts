import { BlockUsageForecast } from '@repo/design-system/ui/native/block-usage-forecast';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockUsageForecast<M>(h: ThemedH<M>) {
  return {
    'block-usage-forecast': () => BlockUsageForecast(h, { key: 'usage-forecast' }),
  };
}

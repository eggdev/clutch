import { BlockSmartScheduler } from '@repo/design-system/ui/native/block-smart-scheduler';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSmartScheduler<M>(h: ThemedH<M>) {
  return {
    'block-smart-scheduler': () => BlockSmartScheduler(h, { key: 'smart-scheduler' }),
  };
}

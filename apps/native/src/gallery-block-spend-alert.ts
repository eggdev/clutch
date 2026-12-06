import { BlockSpendAlert } from '@repo/design-system/ui/native/block-spend-alert';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSpendAlert<M>(h: ThemedH<M>) {
  return {
    'block-spend-alert': () => BlockSpendAlert(h, { key: 'spend-alert' }),
  };
}

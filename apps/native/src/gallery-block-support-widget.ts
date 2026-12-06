import { BlockSupportWidget } from '@repo/design-system/ui/native/block-support-widget';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSupportWidget<M>(h: ThemedH<M>) {
  return {
    'block-support-widget': () => BlockSupportWidget(h, { key: 'support-widget' }),
  };
}

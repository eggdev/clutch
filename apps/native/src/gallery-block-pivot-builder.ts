import { BlockPivotBuilder } from '@repo/design-system/ui/native/block-pivot-builder';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockPivotBuilder<M>(h: ThemedH<M>) {
  return {
    'block-pivot-builder': () => BlockPivotBuilder(h, { key: 'pivot-builder' }),
  };
}

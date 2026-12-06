import { BlockModelPicker } from '@repo/design-system/ui/native/block-model-picker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockModelPicker<M>(h: ThemedH<M>) {
  return {
    'block-model-picker': () => BlockModelPicker(h, { key: 'model-picker' }),
  };
}

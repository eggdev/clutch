import { BlockSelectionToolbar } from '@repo/design-system/ui/native/block-selection-toolbar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSelectionToolbar<M>(h: ThemedH<M>) {
  return {
    'block-selection-toolbar': () => BlockSelectionToolbar(h, { key: 'selection-toolbar' }),
  };
}

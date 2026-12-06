import { BlockExplodedView } from '@repo/design-system/ui/native/block-exploded-view';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockExplodedView<M>(h: ThemedH<M>) {
  return {
    'block-exploded-view': () => BlockExplodedView(h, { key: 'exploded-view' }),
  };
}

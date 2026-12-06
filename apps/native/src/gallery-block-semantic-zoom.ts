import { BlockSemanticZoom } from '@repo/design-system/ui/native/block-semantic-zoom';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSemanticZoom<M>(h: ThemedH<M>) {
  return {
    'block-semantic-zoom': () => BlockSemanticZoom(h, { key: 'semantic-zoom' }),
  };
}

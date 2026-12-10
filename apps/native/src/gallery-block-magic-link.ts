import { BlockMagicLink } from '@repo/design-system/ui/native/block-magic-link';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMagicLink<M>(h: ThemedH<M>) {
  return {
    'block-magic-link': () => BlockMagicLink(h, { key: 'magic-link' }),
  };
}

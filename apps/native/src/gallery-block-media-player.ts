import { BlockMediaPlayer } from '@repo/design-system/ui/native/block-media-player';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMediaPlayer<M>(h: ThemedH<M>) {
  return {
    'block-media-player': () => BlockMediaPlayer(h, { key: 'media-player' }),
  };
}

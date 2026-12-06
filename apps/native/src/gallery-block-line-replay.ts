import { BlockLineReplay } from '@repo/design-system/ui/native/block-line-replay';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockLineReplay<M>(h: ThemedH<M>) {
  return {
    'block-line-replay': () => BlockLineReplay(h, { key: 'line-replay' }),
  };
}

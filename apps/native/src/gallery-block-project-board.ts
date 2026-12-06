import { BlockProjectBoard } from '@repo/design-system/ui/native/block-project-board';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockProjectBoard<M>(h: ThemedH<M>) {
  return {
    'block-project-board': () => BlockProjectBoard(h, { key: 'project-board' }),
  };
}

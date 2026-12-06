import { BlockProjectOverview } from '@repo/design-system/ui/native/block-project-overview';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockProjectOverview<M>(h: ThemedH<M>) {
  return {
    'block-project-overview': () => BlockProjectOverview(h, { key: 'project-overview' }),
  };
}

import { BlockCohortRetention } from '@repo/design-system/ui/native/block-cohort-retention';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCohortRetention<M>(h: ThemedH<M>) {
  return {
    'block-cohort-retention': () => BlockCohortRetention(h, { key: 'cohort-retention' }),
  };
}

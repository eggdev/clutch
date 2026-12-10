import { BlockLeadScoring } from '@repo/design-system/ui/native/block-lead-scoring';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockLeadScoring<M>(h: ThemedH<M>) {
  return {
    'block-lead-scoring': () => BlockLeadScoring(h, { key: 'lead-scoring' }),
  };
}

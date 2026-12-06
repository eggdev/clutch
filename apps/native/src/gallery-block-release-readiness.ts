import { BlockReleaseReadiness } from '@repo/design-system/ui/native/block-release-readiness';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockReleaseReadiness<M>(h: ThemedH<M>) {
  return {
    'block-release-readiness': () => BlockReleaseReadiness(h, { key: 'release-readiness' }),
  };
}

import { BlockTwoFactorSetup } from '@repo/design-system/ui/native/block-two-factor-setup';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockTwoFactorSetup<M>(h: ThemedH<M>) {
  return {
    'block-two-factor-setup': () => BlockTwoFactorSetup(h, { key: 'two-factor-setup' }),
  };
}

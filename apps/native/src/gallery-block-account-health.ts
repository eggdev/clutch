import { BlockAccountHealth } from '@repo/design-system/ui/native/block-account-health';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAccountHealth<M>(h: ThemedH<M>) {
  return {
    'block-account-health': () => BlockAccountHealth(h, { key: 'account-health' }),
  };
}

import { BlockSecuritySettings } from '@repo/design-system/ui/native/block-security-settings';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSecuritySettings<M>(h: ThemedH<M>) {
  return {
    'block-security-settings': () => BlockSecuritySettings(h, { key: 'security-settings' }),
  };
}

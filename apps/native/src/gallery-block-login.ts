import { BlockLogin } from '@repo/design-system/ui/native/block-login';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockLogin<M>(h: ThemedH<M>) {
  return {
    'block-login': () => BlockLogin(h, { key: 'login' }),
  };
}

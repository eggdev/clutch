import { BlockEnvVariables } from '@repo/design-system/ui/native/block-env-variables';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockEnvVariables<M>(h: ThemedH<M>) {
  return {
    'block-env-variables': () => BlockEnvVariables(h, { key: 'env-variables' }),
  };
}

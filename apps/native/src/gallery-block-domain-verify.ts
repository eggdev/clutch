import { BlockDomainVerify } from '@repo/design-system/ui/native/block-domain-verify';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockDomainVerify<M>(h: ThemedH<M>) {
  return {
    'block-domain-verify': () => BlockDomainVerify(h, { key: 'domain-verify' }),
  };
}

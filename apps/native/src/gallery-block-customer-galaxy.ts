import { BlockCustomerGalaxy } from '@repo/design-system/ui/native/block-customer-galaxy';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockCustomerGalaxy<M>(h: ThemedH<M>) {
  return {
    'block-customer-galaxy': () => BlockCustomerGalaxy(h, { key: 'customer-galaxy' }),
  };
}

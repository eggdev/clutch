import { BlockInvoiceStudio } from '@repo/design-system/ui/native/block-invoice-studio';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockInvoiceStudio<M>(h: ThemedH<M>) {
  return {
    'block-invoice-studio': () => BlockInvoiceStudio(h, { key: 'invoice-studio' }),
  };
}

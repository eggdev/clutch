import { BlockInvoiceStudio } from '@repo/design-system/ui/web/block-invoice-studio';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockInvoiceStudio<M>(h: Html.H<M>) {
  return {
    'block-invoice-studio': () =>
      blockFrame(h).children(BlockInvoiceStudio(h, { key: 'invoice-studio' })),
  };
}

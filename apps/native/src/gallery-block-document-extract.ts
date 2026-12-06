import { BlockDocumentExtract } from '@repo/design-system/ui/native/block-document-extract';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockDocumentExtract<M>(h: ThemedH<M>) {
  return {
    'block-document-extract': () => BlockDocumentExtract(h, { key: 'document-extract' }),
  };
}

import { BlockSearchResults } from '@repo/design-system/ui/native/block-search-results';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockSearchResults<M>(h: ThemedH<M>) {
  return {
    'block-search-results': () => BlockSearchResults(h, { key: 'search-results' }),
  };
}

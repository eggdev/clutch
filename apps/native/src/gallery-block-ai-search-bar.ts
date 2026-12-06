import { BlockAiSearchBar } from '@repo/design-system/ui/native/block-ai-search-bar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiSearchBar<M>(h: ThemedH<M>) {
  return {
    'block-ai-search-bar': () => BlockAiSearchBar(h, { key: 'ai-search-bar' }),
  };
}

import { BlockKnowledgeBase } from '@repo/design-system/ui/native/block-knowledge-base';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockKnowledgeBase<M>(h: ThemedH<M>) {
  return {
    'block-knowledge-base': () => BlockKnowledgeBase(h, { key: 'knowledge-base' }),
  };
}

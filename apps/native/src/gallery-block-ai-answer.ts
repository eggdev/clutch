import { BlockAiAnswer } from '@repo/design-system/ui/native/block-ai-answer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiAnswer<M>(h: ThemedH<M>) {
  return {
    'block-ai-answer': () => BlockAiAnswer(h, { key: 'ai-answer' }),
  };
}

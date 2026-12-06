import { BlockAiChat } from '@repo/design-system/ui/native/block-ai-chat';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAiChat<M>(h: ThemedH<M>) {
  return {
    'block-ai-chat': () => BlockAiChat(h, { key: 'ai-chat' }),
  };
}

import { AgentChat } from '@repo/design-system/ui/native/agent-chat';
import { ImageGeneration } from '@repo/design-system/ui/native/image-generation';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryAgentChat<M>(h: ThemedH<M>) {
  return {
    'agent-chat': () => AgentChat(h, { key: 'gallery-agent-chat' }),
    'image-generation': () =>
      h.view.children(
        ImageGeneration(h, { key: 'gallery-image-shimmer', initialStage: 'shimmer' }),
        ImageGeneration(h, {
          key: 'gallery-image-progress',
          initialStage: 'progress',
          initialProgress: 64,
          prompt: 'misty cedar pines over still water',
        }),
        ImageGeneration(h, {
          key: 'gallery-image-revealed',
          initialStage: 'revealed',
          prompt: 'warm amber light across a mountain ridge',
        }),
      ),
  };
}

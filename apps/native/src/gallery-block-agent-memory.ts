import { AgentMemory } from '@repo/design-system/ui/native/block-agent-memory';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentMemory<M>(h: ThemedH<M>) {
  return {
    'block-agent-memory': () => AgentMemory(h, { key: 'agent-memory' }),
  };
}

import { AgentOrchestrator } from '@repo/design-system/ui/native/block-agent-orchestrator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentOrchestrator<M>(h: ThemedH<M>) {
  return {
    'block-agent-orchestrator': () => AgentOrchestrator(h, { key: 'agent-orchestrator' }),
  };
}

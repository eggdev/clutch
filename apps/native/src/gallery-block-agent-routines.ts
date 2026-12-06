import { AgentRoutines } from '@repo/design-system/ui/native/block-agent-routines';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentRoutines<M>(h: ThemedH<M>) {
  return {
    'block-agent-routines': () => AgentRoutines(h, { key: 'agent-routines' }),
  };
}

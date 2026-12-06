import { AgentTasks } from '@repo/design-system/ui/native/block-agent-tasks';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentTasks<M>(h: ThemedH<M>) {
  return {
    'block-agent-tasks': () => AgentTasks(h, { key: 'agent-tasks' }),
  };
}

import { BlockAgentApprovals } from '@repo/design-system/ui/native/block-agent-approvals';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockAgentApprovals<M>(h: ThemedH<M>) {
  return {
    'block-agent-approvals': () => BlockAgentApprovals(h, { key: 'agent-approvals' }),
  };
}

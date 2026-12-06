import { BlockTeamMembers } from '@repo/design-system/ui/native/block-team-members';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockTeamMembers<M>(h: ThemedH<M>) {
  return {
    'block-team-members': () => BlockTeamMembers(h, { key: 'team-members' }),
  };
}

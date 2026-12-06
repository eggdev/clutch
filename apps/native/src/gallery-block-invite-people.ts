import { BlockInvitePeople } from '@repo/design-system/ui/native/block-invite-people';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockInvitePeople<M>(h: ThemedH<M>) {
  return {
    'block-invite-people': () => BlockInvitePeople(h, { key: 'invite-people' }),
  };
}

import { BlockTeamDirectory } from '@repo/design-system/ui/native/block-team-directory';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockTeamDirectory<M>(h: ThemedH<M>) {
  return {
    'block-team-directory': () => BlockTeamDirectory(h, { key: 'team-directory' }),
  };
}

import { BlockRolesPermissions } from '@repo/design-system/ui/web/block-roles-permissions';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockRolesPermissions<M>(h: Html.H<M>) {
  return {
    'block-roles-permissions': () =>
      blockFrame(h).children(BlockRolesPermissions(h, { key: 'roles-permissions' })),
  };
}

import { BlockMcpServers } from '@repo/design-system/ui/web/block-mcp-servers';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockMcpServers<M>(h: Html.H<M>) {
  return {
    'block-mcp-servers': () => blockFrame(h).children(BlockMcpServers(h, { key: 'mcp-servers' })),
  };
}

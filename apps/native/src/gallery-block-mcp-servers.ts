import { BlockMcpServers } from '@repo/design-system/ui/native/block-mcp-servers';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMcpServers<M>(h: ThemedH<M>) {
  return {
    'block-mcp-servers': () => BlockMcpServers(h, { key: 'mcp-servers' }),
  };
}

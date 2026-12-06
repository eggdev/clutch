import { BlockMarketTerminal } from '@repo/design-system/ui/native/block-market-terminal';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockMarketTerminal<M>(h: ThemedH<M>) {
  return {
    'block-market-terminal': () => BlockMarketTerminal(h, { key: 'market-terminal' }),
  };
}

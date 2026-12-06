import { BlockJourneyFlow } from '@repo/design-system/ui/native/block-journey-flow';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockJourneyFlow<M>(h: ThemedH<M>) {
  return {
    'block-journey-flow': () => BlockJourneyFlow(h, { key: 'journey-flow' }),
  };
}

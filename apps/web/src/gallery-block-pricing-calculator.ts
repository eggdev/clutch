import { BlockPricingCalculator } from '@repo/design-system/ui/web/block-pricing-calculator';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockPricingCalculator<M>(h: Html.H<M>) {
  return {
    'block-pricing-calculator': () =>
      blockFrame(h).children(BlockPricingCalculator(h, { key: 'pricing-calculator' })),
  };
}

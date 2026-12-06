import { BlockPricingCalculator } from '@repo/design-system/ui/native/block-pricing-calculator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockPricingCalculator<M>(h: ThemedH<M>) {
  return {
    'block-pricing-calculator': () => BlockPricingCalculator(h, { key: 'pricing-calculator' }),
  };
}

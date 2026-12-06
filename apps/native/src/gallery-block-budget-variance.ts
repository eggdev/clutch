import { BlockBudgetVariance } from '@repo/design-system/ui/native/block-budget-variance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockBudgetVariance<M>(h: ThemedH<M>) {
  return {
    'block-budget-variance': () => BlockBudgetVariance(h, { key: 'budget-variance' }),
  };
}

import { BlockBudgetVariance } from '@repo/design-system/ui/web/block-budget-variance';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

export function galleryBlockBudgetVariance<M>(h: Html.H<M>) {
  return {
    'block-budget-variance': () =>
      blockFrame(h).children(BlockBudgetVariance(h, { key: 'budget-variance' })),
  };
}

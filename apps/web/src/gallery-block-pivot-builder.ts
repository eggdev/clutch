import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { pivotOptions } from '@repo/application/ui/gallery-pivot-builder';
import { BlockPivotBuilder } from '@repo/design-system/ui/web/block-pivot-builder';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const bookings = loadSimulator('GalleryBlockPivotBuilder');

/** The bookings failed to load; Retry loads them. */
const Failing = Html.component(bookings.spec).make({
  ...bookings.state,
  view: (h, model) =>
    BlockPivotBuilder(h, {
      key: 'pivot-builder',
      ...pivotOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(LoadIntent.Retried()),
    }),
});

/** The table with sample bookings, then its loading, error and empty states. */
export function galleryBlockPivotBuilder<M>(h: Html.H<M>) {
  return {
    'block-pivot-builder': () =>
      blockStates(
        h,
        BlockPivotBuilder(h, { key: 'pivot-builder', ...pivotOptions() }),
        BlockPivotBuilder(h, { key: 'loading', ...pivotOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: loadInitial('bookings', 'error') }),
        BlockPivotBuilder(h, { key: 'empty', ...pivotOptions(false) }),
      ),
  };
}

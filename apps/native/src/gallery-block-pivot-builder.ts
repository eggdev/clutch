import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { pivotOptions } from '@repo/application/ui/gallery-pivot-builder';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockPivotBuilder } from '@repo/design-system/ui/native/block-pivot-builder';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const bookings = loadSimulator('NativeGalleryBlockPivotBuilder');

/** The bookings failed to load; Retry loads them. */
const Failing = Native.component({ ...bookings.spec, reads: nativeThemeReads }).make({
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
export function galleryBlockPivotBuilder<M>(h: ThemedH<M>) {
  return {
    'block-pivot-builder': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          BlockPivotBuilder(h, { key: 'pivot-builder', ...pivotOptions() }),
          BlockPivotBuilder(h, { key: 'loading', ...pivotOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('bookings', 'error') }),
          BlockPivotBuilder(h, { key: 'empty', ...pivotOptions(false) }),
        ),
  };
}

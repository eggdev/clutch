import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { smallMultiplesOptions } from '@repo/application/ui/gallery-small-multiples';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockSmallMultiples } from '@repo/design-system/ui/native/block-small-multiples';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const bookings = loadSimulator('NativeGalleryBlockSmallMultiples');

/** The bookings failed to load; Retry loads them. */
const Failing = Native.component({ ...bookings.spec, reads: nativeThemeReads }).make({
  ...bookings.state,
  view: (h, model) =>
    BlockSmallMultiples(h, {
      key: 'small-multiples',
      ...smallMultiplesOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(LoadIntent.Retried()),
    }),
});

/** The charts with sample bookings, then their loading, error and empty states. */
export function galleryBlockSmallMultiples<M>(h: ThemedH<M>) {
  return {
    'block-small-multiples': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
        BlockSmallMultiples(h, { key: 'small-multiples', ...smallMultiplesOptions() }),
        BlockSmallMultiples(h, {
          key: 'loading',
          ...smallMultiplesOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: loadInitial('bookings', 'error') }),
        BlockSmallMultiples(h, { key: 'empty', ...smallMultiplesOptions(false) }),
      ),
  };
}

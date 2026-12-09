import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { horizonOptions } from '@repo/application/ui/gallery-horizon-chart';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockHorizonChart } from '@repo/design-system/ui/native/block-horizon-chart';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const bookings = loadSimulator('NativeGalleryBlockHorizonChart');

/** The bookings failed to load; Retry loads them. */
const Failing = Native.component({ ...bookings.spec, reads: nativeThemeReads }).make({
  ...bookings.state,
  view: (h, model) =>
    BlockHorizonChart(h, {
      key: 'horizon-chart',
      ...horizonOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(LoadIntent.Retried()),
    }),
});

/** The strips with sample bookings, then their loading, error and empty states. */
export function galleryBlockHorizonChart<M>(h: ThemedH<M>) {
  return {
    'block-horizon-chart': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          BlockHorizonChart(h, { key: 'horizon-chart', ...horizonOptions() }),
          BlockHorizonChart(h, { key: 'loading', ...horizonOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('bookings', 'error') }),
          BlockHorizonChart(h, { key: 'empty', ...horizonOptions(false) }),
        ),
  };
}

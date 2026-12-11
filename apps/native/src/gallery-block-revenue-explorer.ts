import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { revenueOptions } from '@repo/application/ui/gallery-revenue-explorer';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockRevenueExplorer } from '@repo/design-system/ui/native/block-revenue-explorer';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const billing = loadSimulator('NativeGalleryBlockRevenueExplorer');

/** The revenue failed to load; Retry loads it. */
const Failing = Native.component({ ...billing.spec, reads: nativeThemeReads }).make({
  ...billing.state,
  view: (h, model) =>
    blockRevenueExplorer(h, {
      key: 'revenue-explorer',
      ...revenueOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the revenue. Try again.',
      onRetry: () => billing.ask(LoadIntent.Retried()),
    }),
});

/** The explorer with two sample years, then its loading, error and empty states. */
export function galleryBlockRevenueExplorer<M>(h: ThemedH<M>) {
  return {
    'block-revenue-explorer': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          blockRevenueExplorer(h, { key: 'revenue-explorer', ...revenueOptions() }),
          blockRevenueExplorer(h, { key: 'loading', ...revenueOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('revenue', 'error') }),
          blockRevenueExplorer(h, { key: 'empty', ...revenueOptions(false) }),
        ),
  };
}

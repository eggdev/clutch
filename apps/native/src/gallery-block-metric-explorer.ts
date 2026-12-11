import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { explorerOptions } from '@repo/application/ui/gallery-metric-explorer';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockMetricExplorer } from '@repo/design-system/ui/native/block-metric-explorer';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const weeks = loadSimulator('NativeGalleryBlockMetricExplorer');

/** The weeks failed to load; Retry loads them. */
const Failing = Native.component({ ...weeks.spec, reads: nativeThemeReads }).make({
  ...weeks.state,
  view: (h, model) =>
    blockMetricExplorer(h, {
      key: 'metric-explorer',
      ...explorerOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the weeks. Try again.',
      onRetry: () => weeks.ask(LoadIntent.Retried()),
    }),
});

/** The explorer with a sample year, then its loading, error and empty states. */
export function galleryBlockMetricExplorer<M>(h: ThemedH<M>) {
  return {
    'block-metric-explorer': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          blockMetricExplorer(h, { key: 'metric-explorer', ...explorerOptions() }),
          blockMetricExplorer(h, { key: 'loading', ...explorerOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('weeks', 'error') }),
          blockMetricExplorer(h, { key: 'empty', ...explorerOptions(false) }),
        ),
  };
}

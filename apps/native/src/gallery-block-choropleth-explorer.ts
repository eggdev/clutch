import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { choroplethOptions } from '@repo/application/ui/gallery-choropleth-explorer';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockChoroplethExplorer } from '@repo/design-system/ui/native/block-choropleth-explorer';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const regions = loadSimulator('NativeGalleryBlockChoroplethExplorer');

/** The regions failed to load; Retry loads them. */
const Failing = Native.component({ ...regions.spec, reads: nativeThemeReads }).make({
  ...regions.state,
  view: (h, model) =>
    BlockChoroplethExplorer(h, {
      key: 'choropleth-explorer',
      ...choroplethOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the regions. Try again.',
      onRetry: () => regions.ask(LoadIntent.Retried()),
    }),
});

/** The map with sample regions, then its loading, error and empty states. */
export function galleryBlockChoroplethExplorer<M>(h: ThemedH<M>) {
  return {
    'block-choropleth-explorer': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
        BlockChoroplethExplorer(h, { key: 'choropleth-explorer', ...choroplethOptions() }),
        BlockChoroplethExplorer(h, {
          key: 'loading',
          ...choroplethOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: loadInitial('regions', 'error') }),
        BlockChoroplethExplorer(h, { key: 'empty', ...choroplethOptions(false) }),
      ),
  };
}

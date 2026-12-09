import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { scatterOptions } from '@repo/application/ui/gallery-connected-scatter';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockConnectedScatter } from '@repo/design-system/ui/native/block-connected-scatter';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const clinics = loadSimulator('NativeGalleryBlockConnectedScatter');

/** The clinics failed to load; Retry loads them. */
const Failing = Native.component({ ...clinics.spec, reads: nativeThemeReads }).make({
  ...clinics.state,
  view: (h, model) =>
    BlockConnectedScatter(h, {
      key: 'connected-scatter',
      ...scatterOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the clinics. Try again.',
      onRetry: () => clinics.ask(LoadIntent.Retried()),
    }),
});

/** The scatter with sample channels, then its loading, error and empty states. */
export function galleryBlockConnectedScatter<M>(h: ThemedH<M>) {
  return {
    'block-connected-scatter': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          BlockConnectedScatter(h, { key: 'connected-scatter', ...scatterOptions() }),
          BlockConnectedScatter(h, { key: 'loading', ...scatterOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('clinics', 'error') }),
          BlockConnectedScatter(h, { key: 'empty', ...scatterOptions(false) }),
        ),
  };
}

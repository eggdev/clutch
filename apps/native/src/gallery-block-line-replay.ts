import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { replayOptions } from '@repo/application/ui/gallery-line-replay';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockLineReplay } from '@repo/design-system/ui/native/block-line-replay';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const visits = loadSimulator('NativeGalleryBlockLineReplay');

/** The visits failed to load; Retry loads them. */
const Failing = Native.component({ ...visits.spec, reads: nativeThemeReads }).make({
  ...visits.state,
  view: (h, model) =>
    blockLineReplay(h, {
      key: 'line-replay',
      ...replayOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the visits. Try again.',
      onRetry: () => visits.ask(LoadIntent.Retried()),
    }),
});

/** The replay with a sample day, then its loading, error and empty states. */
export function galleryBlockLineReplay<M>(h: ThemedH<M>) {
  return {
    'block-line-replay': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          blockLineReplay(h, { key: 'line-replay', ...replayOptions() }),
          blockLineReplay(h, { key: 'loading', ...replayOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('visits', 'error') }),
          blockLineReplay(h, { key: 'empty', ...replayOptions(false) }),
        ),
  };
}

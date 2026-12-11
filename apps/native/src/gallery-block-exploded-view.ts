import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { explodedOptions } from '@repo/application/ui/gallery-exploded-view';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockExplodedView } from '@repo/design-system/ui/native/block-exploded-view';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const takings = loadSimulator('NativeGalleryBlockExplodedView');

/** The takings failed to load; Retry loads them. */
const Failing = Native.component({ ...takings.spec, reads: nativeThemeReads }).make({
  ...takings.state,
  view: (h, model) =>
    blockExplodedView(h, {
      key: 'exploded-view',
      ...explodedOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the takings. Try again.',
      onRetry: () => takings.ask(LoadIntent.Retried()),
    }),
});

/** The screen with sample takings, then its loading, error and empty states. */
export function galleryBlockExplodedView<M>(h: ThemedH<M>) {
  return {
    'block-exploded-view': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          blockExplodedView(h, { key: 'exploded-view', ...explodedOptions() }),
          blockExplodedView(h, { key: 'loading', ...explodedOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('takings', 'error') }),
          blockExplodedView(h, { key: 'empty', ...explodedOptions(false) }),
        ),
  };
}

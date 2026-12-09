import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { workOptions } from '@repo/application/ui/gallery-semantic-zoom';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockSemanticZoom } from '@repo/design-system/ui/native/block-semantic-zoom';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const work = loadSimulator('NativeGalleryBlockSemanticZoom');

/** The work failed to load; Retry loads it. */
const Failing = Native.component({ ...work.spec, reads: nativeThemeReads }).make({
  ...work.state,
  view: (h, model) =>
    BlockSemanticZoom(h, {
      key: 'semantic-zoom',
      ...workOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the work. Try again.',
      onRetry: () => work.ask(LoadIntent.Retried()),
    }),
});

/** The map with sample work, then its loading, error and empty states. */
export function galleryBlockSemanticZoom<M>(h: ThemedH<M>) {
  return {
    'block-semantic-zoom': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
        BlockSemanticZoom(h, { key: 'semantic-zoom', ...workOptions() }),
        BlockSemanticZoom(h, {
          key: 'loading',
          ...workOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: loadInitial('work', 'error') }),
        BlockSemanticZoom(h, { key: 'empty', ...workOptions(false) }),
      ),
  };
}

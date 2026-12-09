import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { journeyFlowOptions } from '@repo/application/ui/gallery-journey-flow';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockJourneyFlow } from '@repo/design-system/ui/native/block-journey-flow';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const visits = loadSimulator('NativeGalleryBlockJourneyFlow');

/** The visits failed to load; Retry loads them. */
const Failing = Native.component({ ...visits.spec, reads: nativeThemeReads }).make({
  ...visits.state,
  view: (h, model) =>
    BlockJourneyFlow(h, {
      key: 'journey-flow',
      ...journeyFlowOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the visits. Try again.',
      onRetry: () => visits.ask(LoadIntent.Retried()),
    }),
});

/** The funnel with sample visits, then its loading, error and empty states. */
export function galleryBlockJourneyFlow<M>(h: ThemedH<M>) {
  return {
    'block-journey-flow': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          BlockJourneyFlow(h, { key: 'journey-flow', ...journeyFlowOptions() }),
          BlockJourneyFlow(h, { key: 'loading', ...journeyFlowOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('visits', 'error') }),
          BlockJourneyFlow(h, { key: 'empty', ...journeyFlowOptions(false) }),
        ),
  };
}

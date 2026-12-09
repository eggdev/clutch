import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { waterfallOptions } from '@repo/application/ui/gallery-mrr-waterfall';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockMrrWaterfall } from '@repo/design-system/ui/native/block-mrr-waterfall';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const revenue = loadSimulator('NativeGalleryBlockMrrWaterfall');

const Live = Native.component({ ...revenue.spec, reads: nativeThemeReads }).make({
  ...revenue.state,
  view: (h, model) =>
    BlockMrrWaterfall(h, {
      key: 'mrr-waterfall',
      ...waterfallOptions(model.data.view),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the revenue. Try again.',
      onPeriodChange: (view) => revenue.ask(LoadIntent.Changed({ view })),
      onRetry: () => revenue.ask(LoadIntent.Retried()),
    }),
});

/** The bridge that loads per period, then its loading, error and empty states. */
export function galleryBlockMrrWaterfall<M>(h: ThemedH<M>) {
  return {
    'block-mrr-waterfall': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
        Live(h, { key: 'live', props: loadInitial('sep') }),
        BlockMrrWaterfall(h, {
          key: 'loading',
          ...waterfallOptions('sep', false),
          status: 'loading',
        }),
        Live(h, { key: 'error', props: loadInitial('sep', 'error') }),
        BlockMrrWaterfall(h, { key: 'empty', ...waterfallOptions('sep', false) }),
      ),
  };
}

import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { marketOptions, marketSimulator } from '@repo/application/ui/gallery-market-terminal';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockMarketTerminal } from '@repo/design-system/ui/native/block-market-terminal';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const market = marketSimulator('NativeGalleryBlockMarketTerminal');

/** Prices that stream from the simulated feed, and orders the simulated exchange answers. */
const Live = Native.component({ ...market.spec, reads: nativeThemeReads }).make({
  ...market.state,
  view: (h, model) =>
    blockMarketTerminal(h, {
      key: 'market-terminal',
      ...marketOptions(),
      ...market.optionsOf(model),
    }),
});

const listings = loadSimulator('NativeGalleryBlockMarketTerminalLoad');

/** The listings failed to load; Retry loads them. */
const Failing = Native.component({ ...listings.spec, reads: nativeThemeReads }).make({
  ...listings.state,
  view: (h, model) =>
    blockMarketTerminal(h, {
      key: 'market-terminal',
      ...marketOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the listings. Try again.',
      onRetry: () => listings.ask(LoadIntent.Retried()),
    }),
});

/** The terminal on a live feed, then its loading, error and empty states. */
export function galleryBlockMarketTerminal<M>(h: ThemedH<M>) {
  return {
    'block-market-terminal': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          Live(h, { key: 'live', props: {} }),
          blockMarketTerminal(h, { key: 'loading', ...marketOptions(false), status: 'loading' }),
          Failing(h, { key: 'error', props: loadInitial('listings', 'error') }),
          blockMarketTerminal(h, { key: 'empty', ...marketOptions(false) }),
        ),
  };
}

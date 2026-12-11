import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { marketOptions, marketSimulator } from '@repo/application/ui/gallery-market-terminal';
import { blockMarketTerminal } from '@repo/design-system/ui/web/block-market-terminal';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const market = marketSimulator('GalleryBlockMarketTerminal');

/** Prices that stream from the simulated feed, and orders the simulated exchange answers. */
const Live = Html.component(market.spec).make({
  ...market.state,
  view: (h, model) =>
    blockMarketTerminal(h, {
      key: 'market-terminal',
      ...marketOptions(),
      ...market.optionsOf(model),
    }),
});

const listings = loadSimulator('GalleryBlockMarketTerminalLoad');

/** The listings failed to load; Retry loads them. */
const Failing = Html.component(listings.spec).make({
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
export function galleryBlockMarketTerminal<M>(h: Html.H<M>) {
  return {
    'block-market-terminal': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: {} }),
        blockMarketTerminal(h, { key: 'loading', ...marketOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: loadInitial('listings', 'error') }),
        blockMarketTerminal(h, { key: 'empty', ...marketOptions(false) }),
      ),
  };
}

import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { horizonOptions } from '@repo/application/ui/gallery-horizon-chart';
import { BlockHorizonChart } from '@repo/design-system/ui/web/block-horizon-chart';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const bookings = loadSimulator('GalleryBlockHorizonChart');

/** The bookings failed to load; Retry loads them. */
const Failing = Html.component(bookings.spec).make({
  ...bookings.state,
  view: (h, model) =>
    BlockHorizonChart(h, {
      key: 'horizon-chart',
      ...horizonOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the bookings. Try again.',
      onRetry: () => bookings.ask(LoadIntent.Retried()),
    }),
});

/** The strips with sample bookings, then their loading, error and empty states. */
export function galleryBlockHorizonChart<M>(h: Html.H<M>) {
  return {
    'block-horizon-chart': () =>
      blockStates(
        h,
        BlockHorizonChart(h, { key: 'horizon-chart', ...horizonOptions() }),
        BlockHorizonChart(h, { key: 'loading', ...horizonOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: loadInitial('bookings', 'error') }),
        BlockHorizonChart(h, { key: 'empty', ...horizonOptions(false) }),
      ),
  };
}

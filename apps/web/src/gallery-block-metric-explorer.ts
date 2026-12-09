import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { explorerOptions } from '@repo/application/ui/gallery-metric-explorer';
import { BlockMetricExplorer } from '@repo/design-system/ui/web/block-metric-explorer';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const weeks = loadSimulator('GalleryBlockMetricExplorer');

/** The weeks failed to load; Retry loads them. */
const Failing = Html.component(weeks.spec).make({
  ...weeks.state,
  view: (h, model) =>
    BlockMetricExplorer(h, {
      key: 'metric-explorer',
      ...explorerOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the weeks. Try again.',
      onRetry: () => weeks.ask(LoadIntent.Retried()),
    }),
});

/** The explorer with a sample year, then its loading, error and empty states. */
export function galleryBlockMetricExplorer<M>(h: Html.H<M>) {
  return {
    'block-metric-explorer': () =>
      blockStates(
        h,
        BlockMetricExplorer(h, { key: 'metric-explorer', ...explorerOptions() }),
        BlockMetricExplorer(h, { key: 'loading', ...explorerOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: loadInitial('weeks', 'error') }),
        BlockMetricExplorer(h, { key: 'empty', ...explorerOptions(false) }),
      ),
  };
}

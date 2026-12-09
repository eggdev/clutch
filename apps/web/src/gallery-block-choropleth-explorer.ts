import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { choroplethOptions } from '@repo/application/ui/gallery-choropleth-explorer';
import { BlockChoroplethExplorer } from '@repo/design-system/ui/web/block-choropleth-explorer';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const regions = loadSimulator('GalleryBlockChoroplethExplorer');

/** The regions failed to load; Retry loads them. */
const Failing = Html.component(regions.spec).make({
  ...regions.state,
  view: (h, model) =>
    BlockChoroplethExplorer(h, {
      key: 'choropleth-explorer',
      ...choroplethOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the regions. Try again.',
      onRetry: () => regions.ask(LoadIntent.Retried()),
    }),
});

/** The map with sample regions, then its loading, error and empty states. */
export function galleryBlockChoroplethExplorer<M>(h: Html.H<M>) {
  return {
    'block-choropleth-explorer': () =>
      blockStates(
        h,
        BlockChoroplethExplorer(h, { key: 'choropleth-explorer', ...choroplethOptions() }),
        BlockChoroplethExplorer(h, {
          key: 'loading',
          ...choroplethOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: loadInitial('regions', 'error') }),
        BlockChoroplethExplorer(h, { key: 'empty', ...choroplethOptions(false) }),
      ),
  };
}

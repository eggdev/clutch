import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { workOptions } from '@repo/application/ui/gallery-semantic-zoom';
import { BlockSemanticZoom } from '@repo/design-system/ui/web/block-semantic-zoom';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const work = loadSimulator('GalleryBlockSemanticZoom');

/** The work failed to load; Retry loads it. */
const Failing = Html.component(work.spec).make({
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
export function galleryBlockSemanticZoom<M>(h: Html.H<M>) {
  return {
    'block-semantic-zoom': () =>
      blockStates(
        h,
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

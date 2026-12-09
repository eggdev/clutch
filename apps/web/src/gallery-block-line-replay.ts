import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { replayOptions } from '@repo/application/ui/gallery-line-replay';
import { BlockLineReplay } from '@repo/design-system/ui/web/block-line-replay';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const visits = loadSimulator('GalleryBlockLineReplay');

/** The visits failed to load; Retry loads them. */
const Failing = Html.component(visits.spec).make({
  ...visits.state,
  view: (h, model) =>
    BlockLineReplay(h, {
      key: 'line-replay',
      ...replayOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the visits. Try again.',
      onRetry: () => visits.ask(LoadIntent.Retried()),
    }),
});

/** The replay with a sample day, then its loading, error and empty states. */
export function galleryBlockLineReplay<M>(h: Html.H<M>) {
  return {
    'block-line-replay': () =>
      blockStates(
        h,
        BlockLineReplay(h, { key: 'line-replay', ...replayOptions() }),
        BlockLineReplay(h, { key: 'loading', ...replayOptions(false), status: 'loading' }),
        Failing(h, { key: 'error', props: loadInitial('visits', 'error') }),
        BlockLineReplay(h, { key: 'empty', ...replayOptions(false) }),
      ),
  };
}

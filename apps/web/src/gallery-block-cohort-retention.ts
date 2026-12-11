import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { cohortOptions } from '@repo/application/ui/gallery-cohort-retention';
import { blockCohortRetention } from '@repo/design-system/ui/web/block-cohort-retention';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const retention = loadSimulator('GalleryBlockCohortRetention');

const Live = Html.component(retention.spec).make({
  ...retention.state,
  view: (h, model) =>
    blockCohortRetention(h, {
      key: 'cohort-retention',
      ...cohortOptions(model.data.view),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the signups. Try again.',
      onSegmentChange: (view) => retention.ask(LoadIntent.Changed({ view })),
      onRetry: () => retention.ask(LoadIntent.Retried()),
    }),
});

/** Retention that loads per segment, then its loading, error and empty states. */
export function galleryBlockCohortRetention<M>(h: Html.H<M>) {
  return {
    'block-cohort-retention': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: loadInitial('all') }),
        blockCohortRetention(h, {
          key: 'loading',
          ...cohortOptions('all', false),
          status: 'loading',
        }),
        Live(h, { key: 'error', props: loadInitial('all', 'error') }),
        blockCohortRetention(h, { key: 'empty', ...cohortOptions('all', false) }),
      ),
  };
}

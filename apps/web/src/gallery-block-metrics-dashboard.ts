import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { dashboardOptions } from '@repo/application/ui/gallery-metrics-dashboard';
import { BlockMetricsDashboard } from '@repo/design-system/ui/web/block-metrics-dashboard';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const figures = loadSimulator('GalleryBlockMetricsDashboard');

const Live = Html.component(figures.spec).make({
  ...figures.state,
  view: (h, model) =>
    BlockMetricsDashboard(h, {
      key: 'metrics-dashboard',
      ...dashboardOptions(model.data.view),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the figures. Try again.',
      onRangeChange: (view) => figures.ask(LoadIntent.Changed({ view })),
      onRetry: () => figures.ask(LoadIntent.Retried()),
    }),
});

/** The dashboard with figures that load per range, then its loading, error and empty states. */
export function galleryBlockMetricsDashboard<M>(h: Html.H<M>) {
  return {
    'block-metrics-dashboard': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: loadInitial('30') }),
        BlockMetricsDashboard(h, {
          key: 'loading',
          ...dashboardOptions('30', false),
          status: 'loading',
        }),
        Live(h, { key: 'error', props: loadInitial('30', 'error') }),
        BlockMetricsDashboard(h, { key: 'empty', ...dashboardOptions('30', false) }),
      ),
  };
}

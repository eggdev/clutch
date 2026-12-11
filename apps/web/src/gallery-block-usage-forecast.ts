import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import {
  BudgetIntent,
  budgetSimulator,
  savingMeter,
  usageSaveFailed,
  metersWith,
  usageCopy,
  usageInitial,
} from '@repo/application/ui/gallery-usage-forecast';
import { blockUsageForecast } from '@repo/design-system/ui/web/block-usage-forecast';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const billing = budgetSimulator('GalleryBlockUsageForecast');

const Live = Html.component(billing.spec).make({
  ...billing.state,
  view: (h, model) =>
    blockUsageForecast(h, {
      key: 'usage-forecast',
      ...usageCopy,
      meters: metersWith(model.data.budgets),
      pendingBudget: savingMeter((match) => billing.pending(model, match)),
      onBudgetChange: (change) => billing.ask(BudgetIntent.BudgetChanged(change)),
    }),
});

const meters = loadSimulator('GalleryBlockUsageForecastLoad');

/** The meters failed to report; Retry loads them. */
const Failing = Html.component(meters.spec).make({
  ...meters.state,
  view: (h, model) =>
    blockUsageForecast(h, {
      key: 'usage-forecast',
      ...usageCopy,
      meters: model.data.status === 'ready' ? metersWith({}) : [],
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load usage. Usage is still counted. Try again.',
      onRetry: () => meters.ask(LoadIntent.Retried()),
    }),
});

/** The forecast with budgets that save through the simulator, then its loading, error, empty and failed-save states. */
export function galleryBlockUsageForecast<M>(h: Html.H<M>) {
  return {
    'block-usage-forecast': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: usageInitial }),
        blockUsageForecast(h, { key: 'loading', ...usageCopy, meters: [], status: 'loading' }),
        Failing(h, { key: 'error', props: loadInitial('meters', 'error') }),
        blockUsageForecast(h, { key: 'empty', ...usageCopy, meters: [] }),
        blockUsageForecast(h, {
          key: 'save-failed',
          ...usageCopy,
          meters: metersWith(usageInitial.initial.budgets),
          budgetError: usageSaveFailed,
        }),
      ),
  };
}

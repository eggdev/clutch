import * as Native from '@effect/ui-native/Native';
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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockUsageForecast } from '@repo/design-system/ui/native/block-usage-forecast';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const billing = budgetSimulator('NativeGalleryBlockUsageForecast');

const Live = Native.component({ ...billing.spec, reads: nativeThemeReads }).make({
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

const meters = loadSimulator('NativeGalleryBlockUsageForecastLoad');

/** The meters failed to report; Retry loads them. */
const Failing = Native.component({ ...meters.spec, reads: nativeThemeReads }).make({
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
export function galleryBlockUsageForecast<M>(h: ThemedH<M>) {
  return {
    'block-usage-forecast': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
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

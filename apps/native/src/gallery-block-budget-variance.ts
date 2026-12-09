import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import {
  PERIOD_NAME,
  PERIODS,
  teamsFor,
  isPeriod,
} from '@repo/design-system/fixtures/budget-variance';
import type { PeriodId } from '@repo/design-system/fixtures/budget-variance';
import type { BudgetTeam } from '@repo/design-system/ui/block-budget-variance-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockBudgetVariance } from '@repo/design-system/ui/native/block-budget-variance';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const spend = loadSimulator('NativeGalleryBlockBudgetVariance');
const periodOf = (value: string): PeriodId => (isPeriod(value) ? value : 'month');

const options = (teams: ReadonlyArray<BudgetTeam>, period: PeriodId) => ({
  title: 'Budget against actual',
  subtitle: `Fernhill operating spend, ${PERIOD_NAME[period]}`,
  totalLabel: 'Total operating spend',
  currency: 'USD',
  locale: 'en-US',
  teams,
  periods: PERIODS,
  period,
  empty: { title: 'No budgets yet', description: 'Set a budget for a team to compare its spend.' },
});

const Live = Native.component({ ...spend.spec, reads: nativeThemeReads }).make({
  ...spend.state,
  view: (h, model) => {
    const period = periodOf(model.data.view);
    return BlockBudgetVariance(h, {
      key: 'budget-variance',
      ...options(teamsFor(period), period),
      status: loadStatus(model.data.status),
      errorMessage: 'The ledger did not answer. Your figures are safe.',
      onPeriodChange: (view) => spend.ask(LoadIntent.Changed({ view })),
      onRetry: () => spend.ask(LoadIntent.Retried()),
    });
  },
});

/** The block with spend that loads per period, then its loading, error (with a working retry) and empty states. */
export function galleryBlockBudgetVariance<M>(h: ThemedH<M>) {
  return {
    'block-budget-variance': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          Live(h, { key: 'live', props: loadInitial('month') }),
          BlockBudgetVariance(h, { key: 'loading', ...options([], 'month'), status: 'loading' }),
          Live(h, { key: 'error', props: loadInitial('month', 'error') }),
          BlockBudgetVariance(h, { key: 'empty', ...options([], 'month') }),
        ),
  };
}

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
import { BlockBudgetVariance } from '@repo/design-system/ui/web/block-budget-variance';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const spend = loadSimulator('GalleryBlockBudgetVariance');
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

const Live = Html.component(spend.spec).make({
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
export function galleryBlockBudgetVariance<M>(h: Html.H<M>) {
  return {
    'block-budget-variance': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: loadInitial('month') }),
        BlockBudgetVariance(h, { key: 'loading', ...options([], 'month'), status: 'loading' }),
        Live(h, { key: 'error', props: loadInitial('month', 'error') }),
        BlockBudgetVariance(h, { key: 'empty', ...options([], 'month') }),
      ),
  };
}

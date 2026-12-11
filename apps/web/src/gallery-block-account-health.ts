import {
  AccountIntent,
  accountInitial,
  accountOptions,
  accountSimulator,
} from '@repo/application/ui/gallery-account-health';
import { loadStatus } from '@repo/application/ui/gallery-analytics';
import { blockAccountHealth } from '@repo/design-system/ui/web/block-account-health';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const crm = accountSimulator('GalleryBlockAccountHealth');

/** The account against its simulated CRM: periods load, summaries rewrite, a task saves. */
const Live = Html.component(crm.spec).make({
  ...crm.state,
  view: (h, model) =>
    blockAccountHealth(h, {
      key: 'account-health',
      ...accountOptions(model.data),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the signals. Try again.',
      onPeriodChange: (period) => crm.ask(AccountIntent.PeriodChanged({ period })),
      onRewrite: () => crm.ask(AccountIntent.Rewrite()),
      onAddTask: () => crm.ask(AccountIntent.TaskAdded()),
      onRetry: () => crm.ask(AccountIntent.Retried()),
    }),
});

/** The account with live signals, then its loading, error and empty states. */
export function galleryBlockAccountHealth<M>(h: Html.H<M>) {
  return {
    'block-account-health': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: accountInitial() }),
        blockAccountHealth(h, {
          key: 'loading',
          ...accountOptions(),
          signals: [],
          status: 'loading',
        }),
        Live(h, { key: 'error', props: accountInitial('error') }),
        blockAccountHealth(h, { key: 'empty', ...accountOptions(), signals: [] }),
      ),
  };
}

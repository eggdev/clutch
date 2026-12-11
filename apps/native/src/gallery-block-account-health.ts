import * as Native from '@effect/ui-native/Native';
import {
  AccountIntent,
  accountInitial,
  accountOptions,
  accountSimulator,
} from '@repo/application/ui/gallery-account-health';
import { loadStatus } from '@repo/application/ui/gallery-analytics';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockAccountHealth } from '@repo/design-system/ui/native/block-account-health';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const crm = accountSimulator('NativeGalleryBlockAccountHealth');

/** The account against its simulated CRM: periods load, summaries rewrite, a task saves. */
const Live = Native.component({ ...crm.spec, reads: nativeThemeReads }).make({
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
export function galleryBlockAccountHealth<M>(h: ThemedH<M>) {
  return {
    'block-account-health': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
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

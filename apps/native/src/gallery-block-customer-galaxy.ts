import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { galaxyOptions } from '@repo/application/ui/gallery-customer-galaxy';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { blockCustomerGalaxy } from '@repo/design-system/ui/native/block-customer-galaxy';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const book = loadSimulator('NativeGalleryBlockCustomerGalaxy');

/** The accounts failed to load; Retry loads them. */
const Failing = Native.component({ ...book.spec, reads: nativeThemeReads }).make({
  ...book.state,
  view: (h, model) =>
    blockCustomerGalaxy(h, {
      key: 'customer-galaxy',
      ...galaxyOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the accounts. Try again.',
      onRetry: () => book.ask(LoadIntent.Retried()),
    }),
});

/** The galaxy with a sample book, then its loading, error and empty states. */
export function galleryBlockCustomerGalaxy<M>(h: ThemedH<M>) {
  return {
    'block-customer-galaxy': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
        blockCustomerGalaxy(h, { key: 'customer-galaxy', ...galaxyOptions() }),
        blockCustomerGalaxy(h, {
          key: 'loading',
          ...galaxyOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: loadInitial('accounts', 'error') }),
        blockCustomerGalaxy(h, { key: 'empty', ...galaxyOptions(false) }),
      ),
  };
}

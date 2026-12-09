import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import { galaxyOptions } from '@repo/application/ui/gallery-customer-galaxy';
import { BlockCustomerGalaxy } from '@repo/design-system/ui/web/block-customer-galaxy';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const book = loadSimulator('GalleryBlockCustomerGalaxy');

/** The accounts failed to load; Retry loads them. */
const Failing = Html.component(book.spec).make({
  ...book.state,
  view: (h, model) =>
    BlockCustomerGalaxy(h, {
      key: 'customer-galaxy',
      ...galaxyOptions(model.data.status === 'ready'),
      status: loadStatus(model.data.status),
      errorMessage: 'Could not load the accounts. Try again.',
      onRetry: () => book.ask(LoadIntent.Retried()),
    }),
});

/** The galaxy with a sample book, then its loading, error and empty states. */
export function galleryBlockCustomerGalaxy<M>(h: Html.H<M>) {
  return {
    'block-customer-galaxy': () =>
      blockStates(
        h,
        BlockCustomerGalaxy(h, { key: 'customer-galaxy', ...galaxyOptions() }),
        BlockCustomerGalaxy(h, {
          key: 'loading',
          ...galaxyOptions(false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: loadInitial('accounts', 'error') }),
        BlockCustomerGalaxy(h, { key: 'empty', ...galaxyOptions(false) }),
      ),
  };
}

import {
  UptimeIntent,
  uptimeInitial,
  uptimeOptions,
  uptimeSimulator,
} from '@repo/application/ui/gallery-uptime-status';
import { BlockUptimeStatus } from '@repo/design-system/ui/web/block-uptime-status';
import { Button } from '@repo/design-system/ui/web/button';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const status = uptimeSimulator('GalleryBlockUptimeStatus');

/** The status page, and a gallery control that starts or ends a simulated outage in its data. */
const Live = Html.component(status.spec).make({
  ...status.state,
  view: (h, model) =>
    h.div.children(
      Button(h, {
        label: model.data.simulating ? 'End simulation' : 'Simulate incident',
        variant: 'secondary',
        small: true,
        loading: status.pending(model, (i) => i._tag === 'Toggled'),
        onPress: status.ask(UptimeIntent.Toggled()),
      }),
      BlockUptimeStatus(h, {
        key: `uptime-${String(model.data.simulating)}`,
        ...uptimeOptions(model.data.simulating, model.data.status === 'ready'),
        status: model.data.status === 'ready' ? 'ready' : 'loading',
      }),
    ),
});

/** The page fails to load; Retry loads it. */
const Failing = Html.component(status.spec).make({
  ...status.state,
  view: (h, model) =>
    BlockUptimeStatus(h, {
      key: 'uptime-error',
      ...uptimeOptions(false, model.data.status === 'ready'),
      ...(model.data.status === 'error'
        ? {
            status: 'error' as const,
            errorMessage: 'Could not load the status. Try again.',
            onRetry: () => status.ask(UptimeIntent.Retried()),
          }
        : { status: model.data.status === 'ready' ? ('ready' as const) : ('loading' as const) }),
    }),
});

/** The status page with a simulated outage, then its loading, error and empty states. */
export function galleryBlockUptimeStatus<M>(h: Html.H<M>) {
  return {
    'block-uptime-status': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: uptimeInitial('ready') }),
        BlockUptimeStatus(h, { key: 'loading', ...uptimeOptions(false, false), status: 'loading' }),
        Failing(h, { key: 'error', props: uptimeInitial('error') }),
        BlockUptimeStatus(h, { key: 'empty', ...uptimeOptions(false, false) }),
      ),
  };
}

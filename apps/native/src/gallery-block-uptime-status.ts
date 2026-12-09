import * as Native from '@effect/ui-native/Native';
import {
  UptimeIntent,
  uptimeInitial,
  uptimeOptions,
  uptimeSimulator,
} from '@repo/application/ui/gallery-uptime-status';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockUptimeStatus } from '@repo/design-system/ui/native/block-uptime-status';
import { Button } from '@repo/design-system/ui/native/button';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const status = uptimeSimulator('NativeGalleryBlockUptimeStatus');

/** The status page, and a gallery control that starts or ends a simulated outage in its data. */
const Live = Native.component({ ...status.spec, reads: nativeThemeReads }).make({
  ...status.state,
  view: (h, model) =>
    h.view.style({ gap: nativeMetrics.spacing * 3 }).children(
      Button(h, {
        label: model.data.simulating ? 'End simulation' : 'Simulate incident',
        variant: 'secondary',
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
const Failing = Native.component({ ...status.spec, reads: nativeThemeReads }).make({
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
export function galleryBlockUptimeStatus<M>(h: ThemedH<M>) {
  return {
    'block-uptime-status': () =>
      h.view.style({ gap: nativeMetrics.spacing * 6 }).children(
        Live(h, { key: 'live', props: uptimeInitial('ready') }),
        BlockUptimeStatus(h, {
          key: 'loading',
          ...uptimeOptions(false, false),
          status: 'loading',
        }),
        Failing(h, { key: 'error', props: uptimeInitial('error') }),
        BlockUptimeStatus(h, { key: 'empty', ...uptimeOptions(false, false) }),
      ),
  };
}

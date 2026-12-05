import * as Native from '@effect/ui-native/Native';
import {
  notificationDemoSpec,
  notificationDemoMessage,
} from '@repo/application/ui/gallery-notification';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Notification } from '@repo/design-system/ui/native/notification';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Activity, Check } from 'lucide';

function renderNotification<M>(
  h: ThemedH<M>,
  dismiss: (id: string) => M,
  dismissed: ReadonlyArray<string>,
) {
  const show = (id: string) => !dismissed.includes(id);
  return h.view.style({ width: '100%', maxWidth: 420, gap: 12 }).children(
    show('payment')
      ? Notification(h, {
          title: 'Payment received',
          description: 'Your rent for March was processed.',
          variant: 'success',
          icon: Icon(h, { icon: Check, size: 16, color: h.reads.theme.fgMuted }),
          unread: true,
          action: Button(h, { label: 'View receipt', variant: 'outline', small: true }),
          onDismiss: () => dismiss('payment'),
        })
      : null,
    show('maintenance')
      ? Notification(h, {
          title: 'Maintenance scheduled',
          description: 'A technician will visit on Tuesday between 9 and 11.',
          onDismiss: () => dismiss('maintenance'),
        })
      : null,
    show('lease')
      ? Notification(h, {
          title: 'Lease renewal due',
          description: 'Review the terms before the 30th.',
          variant: 'warning',
          icon: Icon(h, { icon: Activity, size: 16, color: h.reads.theme.fgMuted }),
          onDismiss: () => dismiss('lease'),
        })
      : null,
    show('sync')
      ? Notification(h, {
          title: 'Failed to sync',
          description: 'Try again from settings.',
          variant: 'destructive',
          onDismiss: () => dismiss('sync'),
        })
      : null,
  );
}

const Demo = Native.component({ ...notificationDemoSpec, reads: nativeThemeReads }).make({
  init: () => ({ dismissed: [] }),
  update: { Dismiss: ($, { id }) => $.evolve({ dismissed: [...$.model.dismissed, id] }) },
  view: (h, m) =>
    renderNotification(h, (id) => notificationDemoMessage.Dismiss({ id }), m.dismissed),
});
export function galleryNotification<M>(h: ThemedH<M>) {
  return { notification: () => Demo(h, {}) };
}

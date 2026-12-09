import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const notificationMeta = {
  component: 'Notification',
  whenNotToUse: [],
  aliases: ['inbox item', 'alert card'],
  example:
    "Notification(h, { title: 'Failed to sync', description: 'Try again from settings.', variant: 'destructive', onDismiss: () => dismiss('sync') })",
} satisfies ComponentMeta;

import { Alert } from '@repo/design-system/ui/native/alert';
import { Button } from '@repo/design-system/ui/native/button';
import { dataState } from '@repo/design-system/ui/native/styles/data-state';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleAlert, RotateCw } from 'lucide';

/** The error state of a data component: the message with an icon, and Retry when the caller can retry. */
export function dataError<M>(
  h: ThemedH<M>,
  options: {
    readonly message: string;
    readonly retryLabel: string;
    readonly onRetry?: M | undefined;
  },
) {
  return h.view.style(dataState(h.reads.theme).error.view).children(
    Alert(h, { variant: 'destructive', icon: CircleAlert, description: options.message }),
    options.onRetry === undefined
      ? null
      : Button(h, {
          label: options.retryLabel,
          variant: 'secondary',
          size: 'sm',
          icon: RotateCw,
          onPress: options.onRetry,
        }),
  );
}

import { dataState } from '@repo/design-system/ui/styles/data-state';
import { Alert } from '@repo/design-system/ui/web/alert';
import { Button } from '@repo/design-system/ui/web/button';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleAlert, RotateCw } from 'lucide';

/** The error state of a data component: the message with an icon, and Retry when the caller can retry. */
export function dataError<M>(
  h: Html.H<M>,
  options: {
    readonly message: string;
    readonly retryLabel: string;
    readonly onRetry?: M | undefined;
  },
) {
  return h.div
    .attr('data-slot', 'data-error')
    .class(stylex.props(dataState.error).className)
    .children(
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

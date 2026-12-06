import type {
  AvatarStatusOptions,
  StatusIndicatorOptions,
} from '@repo/design-system/ui/avatar-options';
import { statusIndicator } from '@repo/design-system/ui/styles/status-indicator';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const label: Record<StatusIndicatorOptions['status'], string> = {
  online: 'Online',
  offline: 'Offline',
  busy: 'Busy',
  away: 'Away',
  idle: 'Idle',
};

export function StatusIndicator<M>(h: Html.H<M>, options: StatusIndicatorOptions) {
  const size = options.size ?? 'md';
  return h.div
    .class(stylex.props(statusIndicator.root).className, options.className)
    .children(
      h.span
        .class(stylex.props(statusIndicator.dot).className)
        .children(
          options.pulse && options.status === 'online'
            ? h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(statusIndicator.ping, statusIndicator.online).className)
            : null,
          h.span.class(
            stylex.props(
              statusIndicator.fill,
              statusIndicator[size],
              statusIndicator[options.status],
            ).className,
          ),
        ),
      options.showLabel
        ? h.span
            .class(stylex.props(statusIndicator.label).className)
            .children(label[options.status])
        : null,
    );
}

export function AvatarStatus<M>(h: Html.H<M>, options: AvatarStatusOptions) {
  return h.span.class(
    stylex.props(statusIndicator.avatar, statusIndicator[options.status]).className,
    options.className,
  );
}

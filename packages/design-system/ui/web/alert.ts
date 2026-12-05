import type { AlertOptions, SurfacePartOptions } from '@repo/design-system/ui/options';
import { alert } from '@repo/design-system/ui/styles/alert';
import { Icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function AlertTitle<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h5.class(stylex.props(alert.title).className, options.className);
}
export function AlertDescription<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(alert.description).className, options.className);
}
export function Alert<M>(h: Html.H<M>, options: AlertOptions = {}) {
  const destructive = options.variant === 'destructive' || options.tone === 'danger';
  return h.div
    .attr('role', 'alert')
    .class(
      stylex.props(
        alert.root,
        destructive && alert.destructive,
        options.tone === 'accent' && alert.accent,
        options.icon && alert.withIcon,
      ).className,
      options.className,
    )
    .children(
      options.icon &&
        Icon(h, { icon: options.icon, size: 16, className: stylex.props(alert.icon).className }),
      options.title !== undefined && AlertTitle(h).children(options.title),
      options.description !== undefined && AlertDescription(h).children(options.description),
    );
}

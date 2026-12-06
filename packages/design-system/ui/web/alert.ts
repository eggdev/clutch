import type {
  AlertOptions,
  AlertTitleOptions,
  SurfacePartOptions,
} from '@repo/design-system/ui/options';
import { alert } from '@repo/design-system/ui/styles/alert';
import { Icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

function titleElement<M>(h: Html.H<M>, className: string | undefined, compact: boolean) {
  return h.h5.class(stylex.props(alert.title, compact && alert.compactTitle).className, className);
}
export function AlertTitle<M>(h: Html.H<M>, options: AlertTitleOptions = {}) {
  return titleElement(h, options.className, options.size === 'sm');
}
export function AlertDescription<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(alert.description).className, options.className);
}
export function Alert<M>(h: Html.H<M>, options: AlertOptions = {}) {
  const destructive = options.variant === 'destructive' || options.tone === 'danger';
  const compact = options.size === 'sm';
  return h.div
    .attr('role', 'alert')
    .class(
      stylex.props(
        alert.root,
        destructive && alert.destructive,
        options.tone === 'accent' && alert.accent,
        options.icon && alert.withIcon,
        compact && alert.compact,
      ).className,
      options.className,
    )
    .children(
      options.icon &&
        Icon(h, {
          icon: options.icon,
          size: 16,
          strokeWidth: options.iconStrokeWidth,
          className: stylex.props(alert.icon, compact && alert.compactIcon).className,
        }),
      options.title !== undefined && titleElement(h, undefined, compact).children(options.title),
      options.description !== undefined && AlertDescription(h).children(options.description),
    );
}

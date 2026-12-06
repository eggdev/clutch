import { badgeParts } from '@repo/design-system/ui/options';
import type { BadgeOptions } from '@repo/design-system/ui/options';
import { badge } from '@repo/design-system/ui/styles/badge';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function Badge<M>(h: Html.H<M>, options: BadgeOptions = {}) {
  const { size, variant } = badgeParts(options);
  const element = h.div.class(
    stylex.props(badge.base, badge[variant], badge[size]).className,
    options.className,
  );
  const dot =
    options.dot === true
      ? h.span.attr('aria-hidden', 'true').class(stylex.props(badge.dot).className)
      : undefined;
  return dot === undefined && options.label === undefined
    ? element
    : element.children(dot, options.label);
}

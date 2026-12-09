import type { EmptyOptions } from '@repo/design-system/ui/options';
import { emptyState } from '@repo/design-system/ui/styles/empty-state';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/**
 * The state of a list, a section or a screen with nothing to show: an icon,
 * a title, a description and an action. `tone: 'error'` is a load that failed,
 * distinct from an empty one: it takes the error colors and is spoken at once.
 */
export function EmptyState<M, R = never>(h: Html.H<M>, options: EmptyOptions<View.Content<M, R>>) {
  const error = options.tone === 'error';
  const title = options.headingLevel === undefined ? h.p : h[`h${options.headingLevel}`];
  return h.div
    .attr('role', error ? 'alert' : 'status')
    .class(stylex.props(emptyState.root).className, options.className)
    .children(
      options.icon !== undefined &&
        options.icon !== null &&
        h.div
          .class(stylex.props(emptyState.iconBox, error && emptyState.errorBox).className)
          .children(h.span.class(stylex.props(emptyState.icon).className).children(options.icon)),
      h.div
        .class(stylex.props(emptyState.copy).className)
        .children(
          title
            .class(stylex.props(emptyState.title, error && emptyState.errorTitle).className)
            .children(options.title),
          Boolean(options.description) &&
            h.p.class(stylex.props(emptyState.description).className).children(options.description),
        ),
      options.action !== undefined &&
        options.action !== null &&
        h.div.class(stylex.props(emptyState.action).className).children(options.action),
    );
}

import type { EmptyOptions } from '@repo/design-system/ui/options';
import { emptyState } from '@repo/design-system/ui/styles/empty-state';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function EmptyState<M, R = never>(h: Html.H<M>, options: EmptyOptions<View.Content<M, R>>) {
  return h.div
    .class(stylex.props(emptyState.root).className, options.className)
    .children(
      options.icon !== undefined &&
        options.icon !== null &&
        h.div.class(stylex.props(emptyState.iconBox).className).children(options.icon),
      h.div
        .class(stylex.props(emptyState.copy).className)
        .children(
          h.p.class(stylex.props(emptyState.title).className).children(options.title),
          Boolean(options.description) &&
            h.p.class(stylex.props(emptyState.description).className).children(options.description),
        ),
      options.action !== undefined && options.action !== null && h.div.children(options.action),
    );
}

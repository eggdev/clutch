import type { EmptyOptions } from '@repo/design-system/ui/options';
import { empty } from '@repo/design-system/ui/styles/empty';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function Empty<M, R = never>(h: Html.H<M>, options: EmptyOptions<View.Content<M, R>>) {
  return h.div
    .class(stylex.props(empty.root).className, options.className)
    .children(
      options.icon !== undefined &&
        options.icon !== null &&
        h.div
          .class(stylex.props(empty.iconBox).className)
          .children(h.span.class(stylex.props(empty.icon).className).children(options.icon)),
      h.div
        .class(stylex.props(empty.copy).className)
        .children(
          h.p.class(stylex.props(empty.title).className).children(options.title),
          Boolean(options.description) &&
            h.p.class(stylex.props(empty.description).className).children(options.description),
        ),
      options.action !== undefined &&
        options.action !== null &&
        h.div.class(stylex.props(empty.action).className).children(options.action),
    );
}

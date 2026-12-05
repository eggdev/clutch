import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  row: { display: 'flex', width: 320, maxWidth: '100%', alignItems: 'center', gap: 16 },
  avatar: { height: 48, width: 48, borderRadius: '50%' },
  lines: { display: 'flex', flexDirection: 'column', gap: 8 },
  long: { height: 16, width: 250 },
  short: { height: 16, width: 200 },
});
export function gallerySkeleton<M>(h: Html.H<M>) {
  return {
    skeleton: () =>
      h.div
        .class(stylex.props(layout.row).className)
        .children(
          Skeleton(h, { className: stylex.props(layout.avatar).className }),
          h.div
            .class(stylex.props(layout.lines).className)
            .children(
              Skeleton(h, { className: stylex.props(layout.long).className }),
              Skeleton(h, { className: stylex.props(layout.short).className }),
            ),
        ),
  };
}

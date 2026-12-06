import { space } from '@repo/design-system/ui/tokens.stylex';
import { Icon } from '@repo/design-system/ui/web/icon';
import { IconTile } from '@repo/design-system/ui/web/icon-tile';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Search, Star } from 'lucide';

const layout = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: space[6] },
  row: { display: 'flex', alignItems: 'center', gap: space[4] },
});
const variants = ['outline', 'elevated', 'soft', 'solid', 'frame'] as const;
const sizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const;
export function galleryIxIconTile<M>(h: Html.H<M>) {
  return {
    'ix-icon-tile': () =>
      h.div.class(stylex.props(layout.column).className).children(
        ...variants.map((variant) =>
          h.div
            .key(variant)
            .class(stylex.props(layout.row).className)
            .children(
              ...sizes.map((size) =>
                IconTile(h, { variant, size })
                  .key(size)
                  .children(
                    Icon(h, {
                      icon: Star,
                      size: { xs: 14, sm: 16, default: 18, lg: 22, xl: 28 }[size],
                    }),
                  ),
              ),
              IconTile(h, { variant, radius: 'full' })
                .key('full')
                .children(Icon(h, { icon: Search, size: 18 })),
              IconTile(h, { variant, color: 'var(--danger)' })
                .key('tinted')
                .children(Icon(h, { icon: Star, size: 18 })),
            ),
        ),
        h.div.class(stylex.props(layout.row).className).children(
          IconTile(h, {
            variant: 'soft',
            size: 'lg',
            element: h.a.attrs({ href: '#docs', 'aria-label': 'Search documentation' }),
          }).children(Icon(h, { icon: Search, size: 22 })),
        ),
      ),
  };
}

import { Icon } from '@repo/design-system/ui/web/icon';
import { IconButton } from '@repo/design-system/ui/web/icon-button';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Plus, X } from 'lucide';

const layout = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: '16px' },
  row: { display: 'flex', alignItems: 'center', gap: '12px' },
});
const variants = ['default', 'secondary', 'outline', 'ghost', 'destructive'] as const;
const sizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const;
export function galleryIconButton<M>(h: Html.H<M>) {
  return {
    'icon-button': () =>
      h.div.class(stylex.props(layout.column).className).children(
        ...variants.map((variant) =>
          h.div
            .key(variant)
            .class(stylex.props(layout.row).className)
            .children(
              ...sizes.map((size) =>
                IconButton(h, { variant, size })
                  .key(size)
                  .attr('aria-label', `${variant} ${size}`)
                  .children(Icon(h, { icon: Plus, size: 16 })),
              ),
            ),
        ),
        h.div.class(stylex.props(layout.row).className).children(
          IconButton(h, { variant: 'outline', corners: 'circle' })
            .attr('aria-label', 'Close')
            .children(Icon(h, { icon: X, size: 16 })),
          IconButton(h, { variant: 'secondary', corners: 'circle', size: 'lg' })
            .attr('aria-label', 'Add')
            .children(Icon(h, { icon: Plus, size: 20 })),
          IconButton(h, { variant: 'default', element: h.a.attr('href', '#add') })
            .attr('aria-label', 'Add link')
            .children(Icon(h, { icon: Plus, size: 16 })),
          IconButton(h, { variant: 'ghost', disabled: true })
            .attr('aria-label', 'Disabled')
            .children(Icon(h, { icon: X, size: 16 })),
        ),
      ),
  };
}

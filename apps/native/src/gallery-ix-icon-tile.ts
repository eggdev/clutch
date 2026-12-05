import { Icon } from '@repo/design-system/ui/native/icon';
import { IconTile } from '@repo/design-system/ui/native/icon-tile';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Search, Star } from 'lucide';

const variants = ['outline', 'elevated', 'soft', 'solid', 'frame'] as const;
const sizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const;
export function galleryIxIconTile<M>(h: ThemedH<M>) {
  return {
    'ix-icon-tile': () =>
      h.view.style({ flexDirection: 'column', gap: 24 }).children(
        ...variants.map((variant) =>
          h.view
            .key(variant)
            .style({ flexDirection: 'row', alignItems: 'center', gap: 16 })
            .children(
              ...sizes.map((size) =>
                IconTile(h, { variant, size })
                  .key(size)
                  .children(
                    Icon(h, {
                      icon: Star,
                      size: { xs: 14, sm: 16, default: 18, lg: 22, xl: 28 }[size],
                      color: variant === 'solid' ? h.reads.theme.onAccent : h.reads.theme.fg,
                    }),
                  ),
              ),
              IconTile(h, { variant, radius: 'full' })
                .key('full')
                .children(Icon(h, { icon: Search, size: 16 })),
              IconTile(h, { variant })
                .key('tinted')
                .children(Icon(h, { icon: Star, size: 16, color: h.reads.theme.danger })),
            ),
        ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 16 })
          .children(
            IconTile(h, { variant: 'soft', size: 'lg' }).children(
              Icon(h, { icon: Search, size: 20 }),
            ),
          ),
      ),
  };
}

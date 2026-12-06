import { Icon } from '@repo/design-system/ui/native/icon';
import { IconButton } from '@repo/design-system/ui/native/icon-button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus, X } from 'lucide';

const variants = ['default', 'secondary', 'outline', 'ghost', 'destructive'] as const;
const sizes = ['xs', 'sm', 'default', 'lg', 'xl'] as const;
export function galleryIconButton<M>(h: ThemedH<M>) {
  return {
    'icon-button': () =>
      h.view.style({ gap: 16 }).children(
        ...variants.map((variant) =>
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
            ...sizes.map((size) =>
              IconButton(h, { variant, size })
                .prop('accessibilityLabel', `${variant} ${size}`)
                .children(Icon(h, { icon: Plus, size: 16 })),
            ),
          ),
        ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
          IconButton(h, { variant: 'outline', corners: 'circle' })
            .prop('accessibilityLabel', 'Close')
            .children(Icon(h, { icon: X, size: 16 })),
          IconButton(h, { variant: 'secondary', corners: 'circle', size: 'lg' })
            .prop('accessibilityLabel', 'Add')
            .children(Icon(h, { icon: Plus, size: 16 })),
          IconButton(h, { variant: 'default', href: '#add' })
            .prop('accessibilityLabel', 'Add link')
            .children(Icon(h, { icon: Plus, size: 16, color: h.reads.theme.onAccent })),
          IconButton(h, { variant: 'ghost', disabled: true })
            .prop('accessibilityLabel', 'Disabled')
            .children(Icon(h, { icon: X, size: 16 })),
        ),
      ),
  };
}

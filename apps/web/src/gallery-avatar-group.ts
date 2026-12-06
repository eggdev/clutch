import { galleryAvatarItems as items } from '@repo/application/ui/gallery-avatars';
import { AvatarGroup } from '@repo/design-system/ui/web/avatar-group';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16 },
});
export function galleryAvatarGroup<M>(h: Html.H<M>) {
  return {
    'avatar-group': () =>
      h.div
        .class(stylex.props(layout.column).className)
        .children(
          AvatarGroup(h, { key: 'sm', items, size: 'sm' }),
          AvatarGroup(h, { key: 'md', items, size: 'md' }),
          AvatarGroup(h, { key: 'lg', items, size: 'lg', max: 3 }),
        ),
  };
}

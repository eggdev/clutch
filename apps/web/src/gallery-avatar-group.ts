import { galleryAvatarItems as items } from '@repo/application/ui/gallery-avatars';
import { avatarGroup } from '@repo/design-system/ui/web/avatar-group';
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
          avatarGroup(h, { key: 'sm', items, size: 'sm' }),
          avatarGroup(h, { key: 'md', items, size: 'md' }),
          avatarGroup(h, { key: 'lg', items, size: 'lg', max: 3 }),
        ),
  };
}

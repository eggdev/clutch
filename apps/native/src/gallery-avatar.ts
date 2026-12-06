import { galleryAvatarImage, brokenAvatarImage } from '@repo/application/ui/gallery-avatars';
import { Avatar } from '@repo/design-system/ui/native/avatar';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryAvatar<M>(h: ThemedH<M>) {
  return {
    avatar: () =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 16 }).children(
        Avatar(h, {
          key: 'loaded',
          src: galleryAvatarImage,
          view: (a) =>
            a.root().children(a.image({ alt: 'Ada Lovelace' }), a.fallback()?.children('AL')),
        }),
        Avatar(h, {
          key: 'broken',
          src: brokenAvatarImage,
          view: (a) =>
            a.root().children(a.image({ alt: 'Grace Hopper' }), a.fallback()?.children('GH')),
        }),
        Avatar(h, {
          key: 'none',
          view: (a) =>
            a
              .root()
              .style({ width: 48, height: 48 })
              .children(a.fallback()?.style({ fontSize: 16, lineHeight: 24 }).children('BE')),
        }),
      ),
  };
}

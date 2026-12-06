import type { AvatarGroupOptions } from '@repo/design-system/ui/avatar-group-options';
import { avatarGroup } from '@repo/design-system/ui/styles/avatar-group';
import { Avatar } from '@repo/design-system/ui/web/avatar';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function AvatarGroup<M>(h: Html.H<M>, options: AvatarGroupOptions) {
  const { items, max = 5, size = 'md', className } = options;
  const visible = items.slice(0, Math.max(0, max));
  const remaining = Math.max(0, items.length - visible.length);
  const uid = h.id('avatar-group', options.key);
  const sizeStyle = avatarGroup[size];
  const ring = stylex.props(avatarGroup.ring).className;
  return h.div.class(stylex.props(avatarGroup.root).className, className).children(
    visible.map((item, i) =>
      Avatar(h, {
        key: `${uid}-${i}`,
        ...(item.src === undefined ? {} : { src: item.src }),
        view: (a) =>
          a
            .root({
              className: [
                stylex.props(sizeStyle).className,
                ring,
                i ? stylex.props(avatarGroup.overlap).className : undefined,
              ]
                .filter(Boolean)
                .join(' '),
            })
            .children(a.image({ alt: item.alt }), a.fallback()?.children(item.fallback ?? '?')),
      }),
    ),
    remaining > 0
      ? h.div
          .class(
            stylex.props(avatarGroup.overflow, sizeStyle, visible.length > 0 && avatarGroup.overlap)
              .className,
            ring,
          )
          .children(`+${remaining}`)
      : null,
  );
}

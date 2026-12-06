import type {
  IconTileOptions,
  IconTileSize,
  IconTileVariant,
} from '@repo/design-system/ui/icon-tile-options';
import { iconTile } from '@repo/design-system/ui/styles/icon-tile';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Target<M> = ReturnType<Html.H<M>['a']['attr']>;
export function IconTile<M>(h: Html.H<M>, options: IconTileOptions<Target<M>> = {}) {
  const variant: IconTileVariant = options.variant ?? 'outline';
  const size: IconTileSize = options.size ?? 'default';
  const target = options.element ?? h.span;
  return target
    .attrs({
      'data-slot': 'icon-tile',
      'data-variant': variant,
      'data-size': size,
      ...(options.color === undefined ? {} : { style: `color:${options.color}` }),
    })
    .class(
      stylex.props(
        iconTile.root,
        iconTile[variant],
        iconTile[size === 'default' ? 'defaultSize' : size],
        iconTile[options.radius === 'full' ? 'fullRadius' : 'defaultRadius'],
      ).className,
      options.className,
    );
}

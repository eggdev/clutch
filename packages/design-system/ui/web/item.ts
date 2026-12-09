import type { ItemListOptions, ItemOptions } from '@repo/design-system/ui/item-options';
import { item } from '@repo/design-system/ui/styles/item';
import { dividedList, itemDivider } from '@repo/design-system/ui/web/internal/item-divider.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Row<M> = ReturnType<Html.H<M>['div']['attr']>;
type Link<M> = ReturnType<Html.H<M>['a']['attr']>;
type Press<M> = ReturnType<Html.H<M>['button']['attr']>;

/**
 * A settings row, menu item or list item: a tile for an icon, a title with a subtitle,
 * and an action at the end.
 */
export function Item<M, R = never>(h: Html.H<M>, options: ItemOptions<M, View.Input<M, R>>): Row<M>;
export function Item<M, R = never>(
  h: Html.H<M>,
  options: ItemOptions<M, View.Input<M, R>, Link<M>>,
): Row<M> | Link<M>;
export function Item<M, R = never>(
  h: Html.H<M>,
  options: ItemOptions<M, View.Input<M, R>, Link<M>>,
) {
  const interactive = options.interactive ?? true;
  const disabled = options.disabled === true;
  const target = (): Row<M> | Link<M> | Press<M> => {
    if (options.element) {
      return options.element;
    }
    return options.onPress === undefined ? h.div : h.button.attr('type', 'button');
  };
  const pressed = options.onPress !== undefined && !disabled;
  const root = target();
  const press = pressed && options.onPress !== undefined ? root.on('click', options.onPress) : root;
  return press
    .class(
      stylex.props(
        item.root,
        itemDivider.row,
        interactive && item.interactive,
        options.divider && item.divider,
        disabled && item.disabled,
      ).className,
      options.className,
    )
    .attr('aria-disabled', disabled ? 'true' : undefined)
    .children(
      options.leading === undefined
        ? null
        : h.div.class(stylex.props(item.leading).className).children(options.leading),
      h.div
        .class(stylex.props(item.text).className)
        .children(
          h.span
            .class(stylex.props(item.title, options.wrap === true && item.titleWrap).className)
            .children(options.title),
          options.subtitle === undefined
            ? null
            : h.span.class(stylex.props(item.subtitle).className).children(options.subtitle),
          options.content ?? null,
        ),
      options.trailing === undefined
        ? null
        : h.div.class(stylex.props(item.trailing).className).children(options.trailing),
    );
}

/** Groups items. `divided` draws a hairline between them. */
export function ItemList<M>(h: Html.H<M>, options: ItemListOptions = {}) {
  return h.div.class(
    stylex.props(item.list, options.divided === true && dividedList).className,
    options.className,
  );
}

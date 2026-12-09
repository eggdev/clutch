import type { IconButtonOptions } from '@repo/design-system/ui/icon-button-options';
import { iconButton } from '@repo/design-system/ui/styles/icon-button';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Target<M> = ReturnType<Html.H<M>['a']['attr']>;
type WebButton<M> = ReturnType<Html.H<M>['button']['attr']>;
/** With no `href` and no `element`, the icon button is a `button`, so it can open a menu. */
export function IconButton<M>(
  h: Html.H<M>,
  options?: IconButtonOptions<M> & { readonly href?: undefined },
): WebButton<M>;
export function IconButton<M>(
  h: Html.H<M>,
  options: IconButtonOptions<M, Target<M>>,
): WebButton<M> | Target<M>;
export function IconButton<M>(h: Html.H<M>, options: IconButtonOptions<M, Target<M>> = {}) {
  const size = options.size ?? 'default';
  const variant = options.variant ?? 'ghost';
  const disabled = options.disabled === true;
  const target =
    options.element ?? (options.href === undefined ? undefined : h.a.attr('href', options.href));
  const base = target ?? h.button.disabled(disabled);
  const styled = base
    .class(
      stylex.props(
        iconButton.base,
        iconButton[size === 'default' ? 'defaultSize' : size],
        iconButton[variant],
        options.corners === 'circle' && iconButton.circle,
        disabled && iconButton.disabled,
      ).className,
      options.className,
    )
    .attr('type', target === undefined ? 'button' : undefined)
    .attr('aria-label', options.ariaLabel)
    .attr('aria-disabled', target && disabled ? 'true' : undefined)
    .attr('tabindex', target && disabled ? '-1' : undefined);
  if (target && disabled) {
    return styled.attrs({ href: undefined });
  }
  return options.onPress === undefined || disabled ? styled : styled.on('click', options.onPress);
}

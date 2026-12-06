import { buttonParts } from '@repo/design-system/ui/options';
import type { ButtonOptions } from '@repo/design-system/ui/options';
import { button } from '@repo/design-system/ui/styles/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Spinner } from '@repo/design-system/ui/web/spinner';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button as UiButton } from 'effect/ui/kit';

type Link<M> = ReturnType<Html.H<M>['a']['attr']>;
type WebButton<M> = ReturnType<Html.H<M>['button']['attr']>;
export function Button<M>(h: Html.H<M>, options?: ButtonOptions<M>): WebButton<M>;
export function Button<M>(h: Html.H<M>, options: ButtonOptions<M, Link<M>>): WebButton<M> | Link<M>;
export function Button<M>(h: Html.H<M>, options: ButtonOptions<M, Link<M>> = {}) {
  const { size, variant } = buttonParts(options);
  const disabled = options.loading === true || options.disabled === true;
  const target = () => {
    if (!options.element) {
      return UiButton(h, { onPress: options.onPress, props: { disabled } });
    }
    if (disabled) {
      return options.element.attrs({ 'aria-disabled': 'true', tabindex: '-1', href: undefined });
    }
    return options.onPress === undefined
      ? options.element
      : options.element.on('click', options.onPress);
  };
  const element = target();
  const styled = element
    .class(
      stylex.props(button.base, button[variant], button[size], disabled && button.disabled)
        .className,
      options.className,
    )
    .attr('aria-busy', options.loading ? 'true' : undefined)
    .attr('aria-label', options.accessibleName)
    .attr('title', options.shortcut ? `${options.label ?? ''} (${options.shortcut})` : undefined)
    .attr('aria-keyshortcuts', options.shortcut);
  const lead = options.loading
    ? Spinner(h, { size: 'sm' }).attr('aria-hidden', 'true')
    : options.icon && Icon(h, { icon: options.icon, size: 16 });
  return styled.children(lead, options.label);
}

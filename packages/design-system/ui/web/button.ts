import type { ButtonOptions, ButtonVariant } from '@repo/design-system/ui/options';
import { button } from '@repo/design-system/ui/styles/button';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button as UiButton } from 'effect/ui/kit';

export function Button<M>(h: Html.H<M>, options: ButtonOptions<M>) {
  const variant: ButtonVariant = options.variant ?? (options.primary ? 'primary' : 'default');
  const element = UiButton(h, {
    onPress: options.onPress,
    props: { disabled: options.disabled, focusableWhenDisabled: true },
  }).class(
    stylex.props(button.base, options.small ? button.small : button.regular, button[variant])
      .className,
  );
  const described = options.shortcut
    ? element
        .attr('title', `${options.label} (${options.shortcut})`)
        .attr('aria-keyshortcuts', options.shortcut)
    : element;
  return described.children(options.label);
}

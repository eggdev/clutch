import { buttonLook, buttonState } from '@repo/design-system/ui/button-face';
import { buttonParts } from '@repo/design-system/ui/options';
import type { ButtonOptions } from '@repo/design-system/ui/options';
import { button } from '@repo/design-system/ui/styles/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Spinner } from '@repo/design-system/ui/web/spinner';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Button as UiButton } from 'effect/ui/kit';
import { Check, CircleAlert } from 'lucide';

const results = { success: Check, error: CircleAlert } as const;

type Link<M> = ReturnType<Html.H<M>['a']['attr']>;
type WebButton<M> = ReturnType<Html.H<M>['button']['attr']>;
export function Button<M>(h: Html.H<M>, options?: ButtonOptions<M>): WebButton<M>;
export function Button<M>(h: Html.H<M>, options: ButtonOptions<M, Link<M>>): WebButton<M> | Link<M>;
export function Button<M>(h: Html.H<M>, options: ButtonOptions<M, Link<M>> = {}) {
  const { size, variant } = buttonParts(options);
  const disabled = options.loading === true || options.disabled === true;
  const { face, shown, onPress } = buttonState(options);
  const target = () => {
    if (!options.element) {
      return UiButton(h, { onPress, props: { disabled } });
    }
    if (disabled) {
      return options.element.attrs({ 'aria-disabled': 'true', tabindex: '-1', href: undefined });
    }
    return onPress === undefined ? options.element : options.element.on('click', onPress);
  };
  const element = target();
  const look = buttonLook(options, variant);
  const { failed } = look;
  const styled = element
    .class(
      stylex.props(
        button.base,
        button[variant],
        button[size],
        look.disabled && button.disabled,
        look.bare && button.disabledBare,
        look.busy && button.busy,
        failed && button.errorBorder,
      ).className,
      options.className,
    )
    // A busy region holds its live announcements, so a loading label that speaks for itself
    // goes without aria-busy; a bare loading button keeps it as its only signal.
    .attr('aria-busy', options.loading && options.loadingLabel === undefined ? 'true' : undefined)
    // An icon-only button speaks its state label as its name, since it draws none.
    .attr(
      'aria-label',
      shown === face.label ? options.accessibleName : (face.label ?? options.accessibleName),
    )
    .attr('title', options.shortcut ? `${options.label ?? ''} (${options.shortcut})` : undefined)
    .attr('aria-keyshortcuts', options.shortcut);
  const icon = face.lead === 'icon' ? options.icon : face.lead !== 'spinner' && results[face.lead];
  const drawn = icon && Icon(h, { icon, size: 16 });
  const tinted = drawn && failed ? drawn.class(stylex.props(button.errorIcon).className) : drawn;
  const lead =
    face.lead === 'spinner' ? Spinner(h, { size: 'sm' }).attr('aria-hidden', 'true') : tinted;
  // A label that changes with the state is spoken where it changes.
  return styled.children(
    lead,
    face.live ? h.span.attr('aria-live', 'polite').children(shown) : shown,
  );
}

import type { ButtonOptions, ButtonVariant } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';
import { Button as UiButton } from 'effect/ui/kit';

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-hover',
  danger: 'bg-danger text-on-accent hover:opacity-90 active:opacity-80',
  ghost: 'bg-transparent text-fg hover:bg-hover active:bg-press',
  default: 'border border-line bg-surface text-fg hover:bg-hover active:bg-press',
};

export function Button<M>(h: Html.H<M>, options: ButtonOptions<M>) {
  const variant: ButtonVariant = options.variant ?? (options.primary ? 'primary' : 'default');
  const button = UiButton(h, {
    onPress: options.onPress,
    props: { disabled: options.disabled, focusableWhenDisabled: true },
  }).class(
    'shrink-0 inline-flex items-center justify-center rounded-control font-sans text-label font-semibold outline-none transition-control focus-visible:shadow-focus disabled:opacity-50 aria-disabled:opacity-50',
    options.small ? 'h-9 px-3 pointer-coarse:h-control' : 'h-control px-4',
    variantClasses[variant],
  );
  const described = options.shortcut
    ? button
        .attr('title', `${options.label} (${options.shortcut})`)
        .attr('aria-keyshortcuts', options.shortcut)
    : button;
  return described.children(options.label);
}

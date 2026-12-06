import { Pressable } from '@effect/ui-native/kit';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Spinner } from '@repo/design-system/ui/native/spinner';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { buttonParts } from '@repo/design-system/ui/options';
import type { ButtonOptions } from '@repo/design-system/ui/options';

type Target<M> = ReturnType<ThemedH<M>['view']['style']>;
export function Button<M>(h: ThemedH<M>, options: ButtonOptions<M, Target<M>> = {}) {
  const { variant, size } = buttonParts(options);
  const styles = button(h.reads.theme);
  const disabled = options.loading === true || options.disabled === true;
  const compact = options.small === true || size === 'sm' || size === 'iconSmall';
  const target = options.element ?? h.view;
  const baseControl = (
    disabled
      ? target
      : Pressable(h, {
          element: target,
          onPress: options.onPress,
          props: { pressedStyle: { opacity: 0.95 } },
        })
  )
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.accessibleName ?? options.label)
    .style({
      ...styles.base.view,
      ...styles[variant].view,
      ...styles[size].view,
      ...(disabled && styles.disabled.view),
    })
    .prop('accessibilityState', { disabled, busy: options.loading === true });
  const control = compact
    ? baseControl.prop('hitSlop', { top: 8, bottom: 8, left: 8, right: 8 })
    : baseControl;
  const textStyle = { ...styles.base.text, ...styles[variant].text, ...styles[size].text };
  const lead = options.loading
    ? Spinner(h, { size: 'sm' })
    : options.icon && Icon(h, { icon: options.icon, size: 16, color: textStyle.color });
  const label = h.text.style(textStyle).forward((text) => control.children(lead, text));
  return options.label === undefined ? label : label.children(options.label);
}

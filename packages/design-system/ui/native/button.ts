import { Pressable } from '@effect/ui-native/kit';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ButtonOptions, ButtonVariant } from '@repo/design-system/ui/options';

/** `small` has no effect on native: a touch screen keeps the full control height. */
export function Button<M>(h: ThemedH<M>, options: ButtonOptions<M>) {
  const styles = button(h.reads.theme);
  const variant: ButtonVariant = options.variant ?? (options.primary ? 'primary' : 'default');
  const style = styles[variant];
  const disabled = options.disabled
    ? { ...styles.base.disabled, ...('disabled' in style ? style.disabled : {}) }
    : {};
  return Pressable(h, {
    onPress: options.onPress,
    props: { disabled: options.disabled, pressedStyle: style.pressed },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.label)
    .style({ ...styles.base.view, ...styles.regular.view, ...style.view, ...disabled })
    .children(h.text.style({ ...styles.base.text, ...style.text }).children(options.label));
}

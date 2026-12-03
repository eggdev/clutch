import { Pressable } from '@effect/ui-native/kit';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ButtonOptions, ButtonVariant } from '@repo/design-system/ui/options';

/** `small` has no effect on native: a touch screen keeps the full control height. */
export function Button<M>(h: ThemedH<M>, options: ButtonOptions<M>) {
  const colors = h.reads.theme;
  const variant: ButtonVariant = options.variant ?? (options.primary ? 'primary' : 'default');
  const variants: Record<
    ButtonVariant,
    { background: string; pressed: string; text: string; borderWidth: number }
  > = {
    primary: {
      background: colors.accent,
      pressed: colors.accentHover,
      text: colors.onAccent,
      borderWidth: 0,
    },
    danger: {
      background: colors.danger,
      pressed: colors.danger,
      text: colors.onAccent,
      borderWidth: 0,
    },
    ghost: { background: 'transparent', pressed: colors.press, text: colors.fg, borderWidth: 0 },
    default: { background: colors.surface, pressed: colors.press, text: colors.fg, borderWidth: 1 },
  };
  const style = variants[variant];
  const pressedStyle =
    variant === 'danger'
      ? { backgroundColor: style.pressed, opacity: 0.85 }
      : { backgroundColor: style.pressed };
  return Pressable(h, {
    onPress: options.onPress,
    props: { disabled: options.disabled, pressedStyle },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.label)
    .style({
      minHeight: nativeMetrics.controlHeight,
      paddingHorizontal: nativeMetrics.spacing * 4,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: nativeMetrics.radiusControl,
      backgroundColor: style.background,
      borderWidth: style.borderWidth,
      borderColor: colors.line,
      opacity: options.disabled ? 0.5 : 1,
    })
    .children(
      h.text
        .style({
          color: style.text,
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textLabel,
          fontWeight: '600',
        })
        .children(options.label),
    );
}

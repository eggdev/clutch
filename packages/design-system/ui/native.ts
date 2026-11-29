import { Pressable, SafeArea } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';

export function Button<M>(
  h: Native.H<M>,
  colors: NativePalette,
  options: {
    readonly label: string;
    readonly onPress: M;
    readonly disabled?: boolean;
    readonly primary?: boolean;
  },
) {
  return Pressable(h, {
    onPress: options.onPress,
    props: {
      disabled: options.disabled,
      pressedStyle: { backgroundColor: options.primary ? colors.accentHover : colors.press },
    },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.label)
    .style({
      minHeight: 44,
      paddingHorizontal: 16,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 8,
      backgroundColor: options.primary ? colors.accent : colors.surface,
      borderWidth: options.primary ? 0 : 1,
      borderColor: colors.line,
      opacity: options.disabled ? 0.5 : 1,
    })
    .children(
      h.text
        .style({
          color: options.primary ? colors.onAccent : colors.fg,
          fontSize: 15,
          fontWeight: '600',
        })
        .children(options.label),
    );
}

export function TextField<M>(
  h: Native.H<M>,
  colors: NativePalette,
  options: {
    readonly label: string;
    readonly value: string;
    readonly onUpdate: (value: string) => M;
    readonly maxLength?: number;
  },
) {
  return h.input
    .value(options.value)
    .placeholder(options.label)
    .prop('accessibilityLabel', options.label)
    .prop('maxLength', options.maxLength ?? 200)
    .prop('placeholderTextColor', colors.fgMuted)
    .style({ minHeight: 44, minWidth: 0, flex: 1, fontSize: 16, color: colors.fg, borderRadius: 8 })
    .on('input', ({ value }) => options.onUpdate(value));
}

export const Screen = <M>(h: Native.H<M>, colors: NativePalette) =>
  SafeArea(h).style({ flex: 1, backgroundColor: colors.bg });
export const List = <M>(h: Native.H<M>, colors: NativePalette) =>
  h.view.style({
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  });
export const ListItem = <M>(h: Native.H<M>, colors: NativePalette) =>
  h.view.style({
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  });
export const Text = <M>(h: Native.H<M>, colors: NativePalette) =>
  h.text.style({ color: colors.fg, fontSize: 16, lineHeight: 24 });

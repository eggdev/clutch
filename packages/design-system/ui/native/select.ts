import { Pressable } from '@effect/ui-native/kit';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { optionSheet } from '@repo/design-system/ui/native/option-sheet';
import { Text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SelectOptions } from '@repo/design-system/ui/options';

export function Select<M>(h: ThemedH<M>, options: SelectOptions<M>) {
  const colors = h.reads.theme;
  const selected = options.options.find((item) => item.value === options.value);
  return h.view.style({ gap: nativeMetrics.spacing }).children(
    h.text
      .style({
        color: colors.fg,
        fontFamily: nativeMetrics.fontFamily,
        fontSize: nativeMetrics.textLabel,
        fontWeight: '500',
      })
      .children(options.label),
    Pressable(h, {
      onPress: options.onOpenChange(!options.open),
      props: { disabled: options.disabled, pressedStyle: { backgroundColor: colors.press } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'combobox')
      .prop('accessibilityLabel', options.label)
      .style({
        minHeight: nativeMetrics.controlHeight,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: nativeMetrics.spacing * 3,
        borderWidth: 1,
        borderColor: colors.lineStrong,
        borderRadius: nativeMetrics.radiusControl,
        backgroundColor: colors.surface,
        opacity: options.disabled ? 0.5 : 1,
      })
      .children(
        Text(h)
          .style({ color: selected ? colors.fg : colors.fgMuted })
          .children(selected?.label ?? options.placeholder ?? options.label),
        h.text
          .style({
            color: colors.fgMuted,
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.textCaption,
            lineHeight: nativeMetrics.captionLineHeight,
          })
          .children('▾'),
      ),
    options.open
      ? optionSheet(h, {
          onClose: options.onOpenChange(false),
          role: 'button',
          items: options.options.map((item) => ({
            ...item,
            selected: item.value === options.value,
          })),
          onSelect: options.onSelect,
        })
      : false,
  );
}

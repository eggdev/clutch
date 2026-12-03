import { Pressable } from '@effect/ui-native/kit';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { CheckboxOptions } from '@repo/design-system/ui/options';

function glyph(checked: boolean, indeterminate?: boolean): string {
  if (indeterminate) {
    return '-';
  }
  return checked ? '✓' : '';
}

export function Checkbox<M>(h: ThemedH<M>, options: CheckboxOptions<M>) {
  const colors = h.reads.theme;
  const active = options.checked || Boolean(options.indeterminate);
  return Pressable(h, {
    onPress: options.onToggle(!options.checked),
    props: { disabled: options.disabled, pressedStyle: { opacity: 0.8 } },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'checkbox')
    .prop('accessibilityLabel', options.label)
    .prop('accessibilityState', {
      checked: options.indeterminate ? 'mixed' : options.checked,
      disabled: Boolean(options.disabled),
    })
    .style({
      minHeight: nativeMetrics.controlHeight,
      flexDirection: 'row',
      alignItems: 'center',
      gap: nativeMetrics.spacing * 3,
      opacity: options.disabled ? 0.5 : 1,
    })
    .children(
      h.view
        .style({
          width: nativeMetrics.spacing * 5,
          height: nativeMetrics.spacing * 5,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: nativeMetrics.radiusControl,
          borderWidth: 1,
          borderColor: active ? colors.accent : colors.lineStrong,
          backgroundColor: active ? colors.accent : colors.surface,
        })
        .children(
          h.text
            .style({
              color: colors.onAccent,
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textCaption,
              lineHeight: nativeMetrics.captionLineHeight,
              fontWeight: '600',
            })
            .children(glyph(options.checked, options.indeterminate)),
        ),
      Text(h).children(options.label),
    );
}

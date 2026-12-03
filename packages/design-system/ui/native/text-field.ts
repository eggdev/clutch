import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextFieldOptions } from '@repo/design-system/ui/options';

export function TextField<M>(h: ThemedH<M>, options: TextFieldOptions<M>) {
  const colors = h.reads.theme;
  return h.input
    .value(options.value)
    .placeholder(options.label)
    .prop('accessibilityLabel', options.label)
    .prop('secureTextEntry', options.kind === 'password')
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 200)
    .prop('placeholderTextColor', colors.fgMuted)
    .style({
      minHeight: nativeMetrics.controlHeight,
      minWidth: 0,
      flex: 1,
      fontFamily: nativeMetrics.fontFamily,
      fontSize: nativeMetrics.textBody,
      color: colors.fg,
      borderRadius: nativeMetrics.radiusControl,
      opacity: options.disabled ? 0.5 : 1,
    })
    .on('input', ({ value }) => options.onUpdate(value));
}

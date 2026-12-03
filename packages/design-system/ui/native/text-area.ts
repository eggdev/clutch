import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextAreaOptions } from '@repo/design-system/ui/options';

export function TextArea<M>(h: ThemedH<M>, options: TextAreaOptions<M>) {
  const colors = h.reads.theme;
  const rows = options.rows ?? 4;
  return h.input
    .value(options.value)
    .placeholder(options.placeholder ?? options.label)
    .prop('accessibilityLabel', options.label)
    .prop('multiline', true)
    .prop('numberOfLines', rows)
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 2000)
    .prop('placeholderTextColor', colors.fgMuted)
    .style({
      minHeight: rows * nativeMetrics.bodyLineHeight + nativeMetrics.spacing * 4,
      paddingHorizontal: nativeMetrics.spacing * 3,
      paddingVertical: nativeMetrics.spacing * 2,
      borderWidth: 1,
      borderColor: colors.lineStrong,
      borderRadius: nativeMetrics.radiusControl,
      backgroundColor: colors.surface,
      fontFamily: nativeMetrics.fontFamily,
      fontSize: nativeMetrics.textBody,
      lineHeight: nativeMetrics.bodyLineHeight,
      color: colors.fg,
      textAlignVertical: 'top',
      opacity: options.disabled ? 0.5 : 1,
    })
    .on('input', ({ value }) => options.onUpdate(value));
}

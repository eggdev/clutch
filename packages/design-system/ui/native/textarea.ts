import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { InputOptions } from '@repo/design-system/ui/options';

export function Textarea<M>(h: ThemedH<M>, options: InputOptions = {}) {
  const styles = textField(h.reads.theme);
  return h.input
    .prop('multiline', true)
    .style({ textAlignVertical: 'top' })
    .prop('editable', !options.disabled)
    .prop('placeholderTextColor', styles.field.placeholderTextColor)
    .style({
      ...styles.field.view,
      ...styles.field.text,
      ...styles['multiline'].view,
      ...(options.disabled && styles.field.disabled),
    });
}

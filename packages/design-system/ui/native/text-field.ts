import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextFieldOptions } from '@repo/design-system/ui/options';

export function TextField<M>(h: ThemedH<M>, options: TextFieldOptions<M>) {
  const { field } = textField(h.reads.theme);
  return h.input
    .value(options.value)
    .placeholder(options.label)
    .prop('accessibilityLabel', options.label)
    .prop('secureTextEntry', options.kind === 'password')
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 200)
    .prop('placeholderTextColor', field.placeholderTextColor)
    .style({ ...field.view, ...field.text, ...(options.disabled ? field.disabled : {}) })
    .on('input', ({ value }) => options.onUpdate(value));
}

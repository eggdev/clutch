import { Textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TextAreaOptions } from '@repo/design-system/ui/options';

export function TextArea<M>(h: ThemedH<M>, options: TextAreaOptions<M>) {
  const rows = options.rows ?? 4;
  return Textarea(h, { disabled: options.disabled })
    .value(options.value)
    .placeholder(options.placeholder ?? options.label)
    .prop('accessibilityLabel', options.label)
    .prop('multiline', true)
    .prop('numberOfLines', rows)
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 2000)
    .on('input', ({ value }) => options.onUpdate(value));
}

import type { TextAreaOptions } from '@repo/design-system/ui/options';
import { Textarea } from '@repo/design-system/ui/web/textarea';
import type { Html } from 'effect/ui/html';

export function TextArea<M>(h: Html.H<M>, options: TextAreaOptions<M>) {
  const field = Textarea(h, { disabled: options.disabled })
    .value(options.value)
    .attr('aria-label', options.label)
    .attr('placeholder', options.placeholder ?? options.label)
    .attr('rows', String(options.rows ?? 4))
    .attr('maxlength', String(options.maxLength ?? 2000));
  return options.disabled
    ? field.attr('disabled', '')
    : field.on('input', ({ value }) => options.onUpdate(value));
}

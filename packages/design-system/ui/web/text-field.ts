import type { TextFieldOptions } from '@repo/design-system/ui/options';
import { textField } from '@repo/design-system/ui/styles/text-field';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Input } from 'effect/ui/kit';

export function TextField<M>(h: Html.H<M>, options: TextFieldOptions<M>) {
  return Input(h, {
    props: { value: options.value, disabled: options.disabled },
    onUpdate: ({ value }) => options.onUpdate(value),
  })
    .attr('type', options.kind ?? 'text')
    .attr('value', options.value)
    .attr('aria-label', options.label)
    .attr('placeholder', options.label)
    .attr('maxlength', String(options.maxLength ?? 200))
    .class(stylex.props(textField.field).className);
}

import type { TextFieldOptions } from '@repo/design-system/ui/options';
import { Input as StyledInput } from '@repo/design-system/ui/web/input';
import type { Html } from 'effect/ui/html';
import { Input } from 'effect/ui/kit';

export function TextField<M>(h: Html.H<M>, options: TextFieldOptions<M>) {
  return Input(h, {
    element: StyledInput(h, { disabled: options.disabled }),
    props: { value: options.value, disabled: options.disabled },
    onUpdate: ({ value }) => options.onUpdate(value),
  })
    .attr('type', options.kind ?? 'text')
    .attr('value', options.value)
    .attr('aria-label', options.label)
    .attr('placeholder', options.label)
    .attr('maxlength', String(options.maxLength ?? 200));
}

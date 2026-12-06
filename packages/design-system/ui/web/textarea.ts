import type { InputOptions } from '@repo/design-system/ui/options';
import { textField } from '@repo/design-system/ui/styles/text-field';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function Textarea<M>(h: Html.H<M>, options: InputOptions = {}) {
  return h.textarea
    .class(stylex.props(textField.field, textField['multiline']).className, options.className)
    .disabled(options.disabled === true);
}

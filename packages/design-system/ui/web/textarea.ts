import type { InputOptions } from '@repo/design-system/ui/options';
import { textField } from '@repo/design-system/ui/styles/text-field';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** The bare text area; `mono` draws code in the mono face, with no spell check or capitals. */
export function Textarea<M>(
  h: Html.H<M>,
  options: InputOptions & { readonly mono?: boolean | undefined } = {},
) {
  const mono = options.mono === true;
  return h.textarea
    .class(
      stylex.props(textField.field, textField['multiline'], mono && textField.mono).className,
      options.className,
    )
    .attrs({
      spellcheck: mono ? 'false' : undefined,
      autocapitalize: mono ? 'off' : undefined,
    })
    .disabled(options.disabled === true);
}

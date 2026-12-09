import { textAreaCount } from '@repo/design-system/ui/text-area-options';
import type { TextAreaOptions } from '@repo/design-system/ui/text-area-options';
import { Field } from '@repo/design-system/ui/web/field';
import { Textarea } from '@repo/design-system/ui/web/textarea';
import type { Html } from 'effect/ui/html';

/** Cmd+Enter or Ctrl+Enter, outside an IME composition. */
const isSubmitKey = (key: {
  readonly key: string;
  readonly meta: boolean;
  readonly ctrl: boolean;
  readonly composing: boolean;
}) => key.key === 'Enter' && (key.meta || key.ctrl) && !key.composing;

/**
 * A multi-line text field inside `Field`: a visible label, the box, and the
 * description or the error under it, with a count when it has a limit.
 *
 * ```ts
 * TextArea(h, {
 *   label: 'Notes',
 *   value: model.body,
 *   maxLength: 280,
 *   error: model.bodyError ?? undefined,
 *   onUpdate: (value) => Message.SetBody({ value }),
 * });
 * ```
 */
export function TextArea<M>(h: Html.H<M>, options: TextAreaOptions<M>) {
  const { maxLength, onSubmit } = options;
  const disabled = options.disabled === true;
  const box = Textarea(h, { disabled })
    .value(options.value)
    .attrs({
      placeholder: options.placeholder,
      rows: String(options.rows ?? 4),
      maxlength: maxLength === undefined ? undefined : String(maxLength),
      autofocus: options.autoFocus === true ? '' : undefined,
      'aria-label': options.hideLabel === true ? options.label : undefined,
      'aria-keyshortcuts': onSubmit === undefined ? undefined : 'Meta+Enter Control+Enter',
    });
  const live = disabled
    ? box
    : box
        .on('input', ({ value }) => options.onUpdate(value))
        .on('keydown', (key) =>
          onSubmit !== undefined && isSubmitKey(key) ? onSubmit : undefined,
        );
  return Field(h, {
    htmlFor: options.id ?? h.id('text-area', options.label),
    label: options.hideLabel === true ? undefined : options.label,
    description: options.description,
    error: options.error,
    required: options.required,
    optional: options.optional,
    disabled,
    count:
      maxLength !== undefined && options.showCount !== false
        ? textAreaCount(options.value, maxLength, options.locale)
        : undefined,
    children: live,
  });
}

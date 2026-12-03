import type { TextAreaOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';

export function TextArea<M>(h: Html.H<M>, options: TextAreaOptions<M>) {
  const field = h.textarea
    .value(options.value)
    .attr('aria-label', options.label)
    .attr('placeholder', options.placeholder ?? options.label)
    .attr('rows', String(options.rows ?? 4))
    .attr('maxlength', String(options.maxLength ?? 2000))
    .class(
      'min-w-0 w-full rounded-control border border-line-strong bg-surface px-3 py-2 font-sans text-body text-fg placeholder:text-fg-muted outline-none transition-field focus-visible:shadow-focus disabled:opacity-50',
    );
  return options.disabled
    ? field.attr('disabled', '')
    : field.on('input', ({ value }) => options.onUpdate(value));
}

import type { FieldOptions } from '@repo/design-system/ui/field-options';
import { field } from '@repo/design-system/ui/styles/field';
import { Label } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type Control<M> = ReturnType<Html.H<M>['input' | 'textarea' | 'select']['attr']>;
export function Field<M>(h: Html.H<M>, options: FieldOptions<Control<M>>) {
  const { label, htmlFor, description, error, required, optional, disabled, children } = options;
  const id = htmlFor ?? h.id('field', label);
  const note = `${id}-description`;
  return h.div
    .attrs(options.attrs ?? {})
    .class(stylex.props(field.item).className, options.className)
    .children(
      label &&
        h.div.class(stylex.props(field.caption).className).children(
          Label(h, { htmlFor: id, disabled })
            .class(stylex.props(Boolean(error) && field.error).className)
            .children(label),
          required
            ? h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(field.label, field.error).className)
                .children('*')
            : optional &&
                h.span
                  .class(stylex.props(field.optional).className)
                  .children(options.labels?.optional ?? '(optional)'),
        ),
      children.attrs({
        id,
        'aria-describedby': error || description ? note : undefined,
        'aria-invalid': error ? 'true' : undefined,
        'aria-required': required ? 'true' : undefined,
        'data-field-error': error ? '' : undefined,
      }),
      error
        ? h.p
            .id(note)
            .attr('role', 'alert')
            .class(stylex.props(field.note, field.error, field.errorRow).className)
            .children(
              h.svg
                .attrs({
                  width: '12',
                  height: '12',
                  viewBox: '0 0 16 16',
                  fill: 'currentColor',
                  'aria-hidden': 'true',
                })
                .children(
                  h.path.attrs({
                    'fill-rule': 'evenodd',
                    d: 'M8 15A7 7 0 1 0 8 1a7 7 0 0 0 0 14Zm0-10a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 5Zm0 6.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z',
                  }),
                ),
              error,
            )
        : description &&
            h.p.id(note).class(stylex.props(field.note).className).children(description),
    );
}

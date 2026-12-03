import type { CheckboxOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';
import { Checkbox as UiCheckbox } from 'effect/ui/kit';

function glyph(checked: boolean, indeterminate?: boolean): string {
  if (indeterminate) {
    return '-';
  }
  return checked ? '✓' : '';
}

export function Checkbox<M>(h: Html.H<M>, options: CheckboxOptions<M>) {
  return UiCheckbox(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      checked: options.checked,
      indeterminate: options.indeterminate,
      disabled: options.disabled,
      name: options.name,
    },
    onEmit: { Toggled: ({ checked }) => options.onToggle(checked) },
    view: (parts) =>
      h.label
        .class(
          'inline-flex min-h-control cursor-pointer items-center gap-3 font-sans text-body text-fg',
        )
        .children(
          parts
            .root(
              h.button.class(
                'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-control border outline-none transition-control focus-visible:shadow-focus disabled:opacity-50',
                parts.checked || parts.indeterminate
                  ? 'border-accent bg-accent text-on-accent'
                  : 'border-line-strong bg-surface text-fg',
              ),
            )
            .children(
              parts
                .indicator(h.span.class('text-caption font-semibold leading-none'))
                .children(glyph(parts.checked, parts.indeterminate)),
            ),
          h.span.children(options.label),
        ),
  });
}

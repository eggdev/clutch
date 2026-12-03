import type { SwitchOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';
import { Switch as UiSwitch } from 'effect/ui/kit';

export function Switch<M>(h: Html.H<M>, options: SwitchOptions<M>) {
  return UiSwitch(h, {
    props: { checked: options.checked, disabled: options.disabled, name: options.name },
    onToggle: ({ checked }) => options.onToggle(checked),
    view: (parts) =>
      h.label
        .class(
          'inline-flex min-h-control cursor-pointer items-center gap-3 font-sans text-body text-fg',
        )
        .children(
          parts
            .root(
              h.button.class(
                'inline-flex h-6 w-11 shrink-0 items-center rounded-pill p-0.5 outline-none transition-control focus-visible:shadow-focus disabled:opacity-50',
                parts.checked ? 'justify-end bg-accent' : 'justify-start bg-line-strong',
              ),
            )
            .children(
              parts.thumb(h.span.class('block h-5 w-5 rounded-pill bg-surface shadow-raised')),
            ),
          h.span.children(options.label),
        ),
  });
}

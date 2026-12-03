import type { SelectOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';
import { Select as UiSelect } from 'effect/ui/kit';

function ignoreEvent(): undefined {
  // Kit events without a caller handler are ignored.
}

export function Select<M>(h: Html.H<M>, options: SelectOptions<M>) {
  return UiSelect(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      value: options.value,
      items: options.options,
      placeholder: options.placeholder ?? options.label,
      disabled: options.disabled,
    },
    onEmit: {
      Picked: ({ value }) => (typeof value === 'string' ? options.onSelect(value) : ignoreEvent()),
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.class('flex flex-col gap-1').children(
        parts
          .label(h.div.class('font-sans text-label font-medium text-fg'))
          .children(options.label),
        parts
          .trigger(
            h.button.class(
              'inline-flex h-control w-full items-center justify-between gap-2 rounded-control border border-line-strong bg-surface px-3 font-sans text-body text-fg outline-none transition-control hover:bg-hover focus-visible:shadow-focus disabled:opacity-50',
            ),
          )
          .children(
            parts.value(h.span.class('truncate')),
            parts.icon(h.span.class('text-caption text-fg-muted')).children('▾'),
          ),
        parts.mounted
          ? parts.positioner(h.div.class('z-50 min-w-full')).children(
              parts
                .popup(
                  h.div.class(
                    'mt-1 overflow-hidden rounded-surface border border-line bg-surface-raised p-1 shadow-raised',
                  ),
                )
                .children(
                  parts.list(h.div.class('flex flex-col gap-0.5')).children(
                    ...options.options.map((item) =>
                      parts
                        .item({
                          element: h.div
                            .key(item.value)
                            .class(
                              'flex min-h-control cursor-pointer items-center justify-between rounded-control px-3 font-sans text-body text-fg outline-none hover:bg-hover',
                              parts.selected === item.value ? 'bg-hover font-medium' : '',
                              item.disabled ? 'opacity-50' : '',
                            ),
                          value: item.value,
                        })
                        .children(
                          parts.itemText(h.div).children(item.label),
                          parts
                            .itemIndicator({
                              element: h.span.class('text-caption text-accent'),
                              value: item.value,
                            })
                            ?.children('✓'),
                        ),
                    ),
                  ),
                ),
            )
          : false,
      ),
  });
}

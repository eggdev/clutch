import type { MenuOptions } from '@repo/design-system/ui/options';
import type { Html } from 'effect/ui/html';
import { Menu as UiMenu } from 'effect/ui/kit';

function ignoreEvent(): undefined {
  // Kit events without a caller handler are ignored.
}

export function Menu<M>(h: Html.H<M>, options: MenuOptions<M>) {
  return UiMenu(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      items: options.items.map(({ value, label, disabled }) => ({
        value,
        label,
        ...(disabled === undefined ? {} : { disabled }),
      })),
      disabled: options.disabled,
    },
    onEmit: {
      Picked: ({ value }) => options.onSelect(value),
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Highlighted: ignoreEvent,
      RequestedQuery: ignoreEvent,
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.class('relative inline-flex').children(
        parts
          .trigger({
            element: h.button.class(
              'inline-flex h-control items-center gap-2 rounded-control border border-line bg-surface px-4 font-sans text-label font-semibold text-fg outline-none transition-control hover:bg-hover active:bg-press focus-visible:shadow-focus disabled:opacity-50',
            ),
          })
          .children(options.label),
        parts.mounted
          ? parts.positioner(h.div.class('z-50')).children(
              parts
                .popup(
                  h.div.class(
                    'mt-1 min-w-44 overflow-hidden rounded-surface border border-line bg-surface-raised p-1 shadow-raised',
                  ),
                )
                .children(
                  parts.list(h.div.class('flex flex-col gap-0.5')).children(
                    ...options.items.map((item) => {
                      const row = h.div
                        .key(item.value)
                        .class(
                          'flex min-h-control cursor-pointer items-center justify-between gap-4 rounded-control px-3 font-sans text-label outline-none hover:bg-hover',
                          item.destructive ? 'text-danger' : 'text-fg',
                          item.disabled ? 'opacity-50' : '',
                        );
                      return parts
                        .item({
                          element: item.shortcut
                            ? row.attr('aria-keyshortcuts', item.shortcut)
                            : row,
                          value: item.value,
                        })
                        .children(
                          h.span.children(item.label),
                          item.shortcut
                            ? h.kbd
                                .attr('aria-hidden', 'true')
                                .class('font-mono text-caption text-fg-muted')
                                .children(item.shortcut)
                            : false,
                        );
                    }),
                  ),
                ),
            )
          : false,
      ),
  });
}

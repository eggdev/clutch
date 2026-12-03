import type { TabsOptions } from '@repo/design-system/ui/options';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Tabs as UiTabs } from 'effect/ui/kit';

export function Tabs<M, R = never>(h: Html.H<M>, options: TabsOptions<M, View.Content<M, R>>) {
  return UiTabs(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      tabs: options.tabs.map(({ value, disabled }) => ({
        value,
        ...(disabled === undefined ? {} : { disabled }),
      })),
    },
    onEmit: { Selected: ({ value }) => options.onSelect(value) },
    view: (parts) =>
      parts.root(h.div.class('flex flex-col gap-4')).children(
        parts
          .list(
            h.div.class(
              'inline-flex items-center gap-1 rounded-surface border border-line bg-surface p-1',
            ),
          )
          .children(
            ...options.tabs.map((tab) =>
              parts
                .tab({
                  element: h.button
                    .key(tab.value)
                    .class(
                      'inline-flex min-h-control flex-1 items-center justify-center rounded-control px-3 font-sans text-label font-semibold outline-none transition-control focus-visible:shadow-focus',
                      parts.value === tab.value
                        ? 'bg-accent text-on-accent'
                        : 'text-fg hover:bg-hover',
                      tab.disabled ? 'opacity-50' : '',
                    ),
                  value: tab.value,
                })
                .children(tab.label),
            ),
          ),
        ...options.tabs.map((tab) =>
          parts
            .panel({
              element: h.div.key(`panel-${tab.value}`).class('outline-none'),
              value: tab.value,
            })
            ?.children(tab.content),
        ),
      ),
  });
}

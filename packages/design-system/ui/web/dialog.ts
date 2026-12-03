import type { DialogOptions } from '@repo/design-system/ui/options';
import { Button } from '@repo/design-system/ui/web/button';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Dialog as UiDialog } from 'effect/ui/kit';

function ignoreEvent(): undefined {
  // Kit events without a caller handler are ignored.
}

export function Dialog<M, R = never>(h: Html.H<M>, options: DialogOptions<M, View.Content<M, R>>) {
  return UiDialog(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { open: options.open },
    onEmit: {
      RequestedClose: () => options.onClose,
      RequestedOpen: ignoreEvent,
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.children(
        parts.portal(h.div.class('fixed inset-0 z-50'))?.children(
          parts.backdrop(h.div.class('fixed inset-0 bg-scrim')),
          parts
            .viewport(h.div.class('fixed inset-0 flex items-center justify-center p-4'))
            .children(
              parts
                .popup(
                  h.div.class(
                    'flex w-full max-w-md flex-col gap-4 rounded-surface border border-line bg-surface-raised p-6 shadow-raised outline-none',
                  ),
                )
                .children(
                  parts
                    .title(h.h2.class('font-sans text-title font-semibold tracking-tight text-fg'))
                    .children(options.title),
                  options.description === undefined
                    ? false
                    : parts
                        .description(h.p.class('font-sans text-body text-fg-muted'))
                        .children(options.description),
                  options.content,
                  h.div.class('flex items-center justify-end gap-2').children(
                    parts
                      .close(
                        h.button.class(
                          'inline-flex h-control items-center justify-center rounded-control border border-line bg-surface px-4 font-sans text-label font-semibold text-fg outline-none transition-control hover:bg-hover active:bg-press focus-visible:shadow-focus',
                        ),
                      )
                      .children(options.closeLabel ?? 'Close'),
                    options.confirmLabel !== undefined && options.onConfirm !== undefined
                      ? Button(h, {
                          label: options.confirmLabel,
                          onPress: options.onConfirm,
                          variant: options.destructive ? 'danger' : 'primary',
                        })
                      : false,
                  ),
                ),
            ),
        ),
      ),
  });
}

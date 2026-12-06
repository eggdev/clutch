import type { DialogOptions } from '@repo/design-system/ui/disclosure-options';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { dialog } from '@repo/design-system/ui/styles/dialog';
import { Button } from '@repo/design-system/ui/web/button';
import type { Parts } from '@repo/design-system/ui/web/internal/overlay';
import { renderOverlay, header, footer } from '@repo/design-system/ui/web/internal/overlay';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Dialog as UiDialog } from 'effect/ui/kit';

function ignoreEvent(): undefined {
  // Kit events without a caller handler are ignored.
}

export function Dialog<M, R = never>(
  h: Html.H<M>,
  options: DialogOptions<M, View.Content<M, R>, Parts<M>>,
) {
  if ('view' in options) {
    return renderOverlay(h, 'dialog', options);
  }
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
        parts.portal(h.div.class(stylex.props(dialog.portal).className))?.children(
          parts.backdrop(h.div.class(stylex.props(dialog.backdrop).className)),
          parts.viewport(h.div.class(stylex.props(dialog.viewport).className)).children(
            parts.popup(h.div.class(stylex.props(dialog.panel).className)).children(
              parts.title(h.h2.class(stylex.props(dialog.title).className)).children(options.title),
              options.description === undefined
                ? false
                : parts
                    .description(h.p.class(stylex.props(dialog.description).className))
                    .children(options.description),
              options.content,
              h.div.class(stylex.props(dialog.actions).className).children(
                parts
                  .close(
                    h.button.attr('type', 'button').class(stylex.props(dialog.close).className),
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
export function DialogHeader<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return header(h, options);
}
export function DialogFooter<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return footer(h, options);
}
export function DialogPanel<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(options.className).style({ minHeight: '0' });
}

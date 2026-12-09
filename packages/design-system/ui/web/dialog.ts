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

/** The reasons to close that a dialog with `dismissible: false` ignores. */
const dismissals = new Set(['outside-press', 'escape-key', 'close-watcher', 'focus-out']);

type KitParts<M> = Parameters<Parameters<typeof UiDialog<M>>[1]['view']>[0];
type Legacy<M, R> = Extract<
  DialogOptions<M, View.Content<M, R>, Parts<M>>,
  { readonly title: string }
>;

/** The Close button: the kit's close part, focused first when `initialFocus` is `close`; off while `pending`. */
function closeButton<M, R>(h: Html.H<M>, parts: KitParts<M>, options: Legacy<M, R>) {
  const close = parts
    .close(
      h.button
        .attrs({ type: 'button', disabled: options.pending === true ? '' : undefined })
        .class(stylex.props(dialog.close).className),
    )
    .children(options.closeLabel ?? 'Close');
  return options.initialFocus === 'close' ? parts.initialFocus(close) : close;
}

/** The confirm button, when the dialog has one: a spinner and no press while `pending`. */
function confirmButton<M, R>(h: Html.H<M>, parts: KitParts<M>, options: Legacy<M, R>) {
  if (options.confirmLabel === undefined || options.onConfirm === undefined) {
    return false;
  }
  const confirm = Button(h, {
    label: options.confirmLabel,
    onPress: options.onConfirm,
    loading: options.pending === true,
    disabled: options.pending === true,
    variant: options.destructive ? 'destructive' : 'primary',
  });
  return options.initialFocus === 'confirm' ? parts.initialFocus(confirm) : confirm;
}

export function Dialog<M, R = never>(
  h: Html.H<M>,
  options: DialogOptions<M, View.Content<M, R>, Parts<M>>,
) {
  if ('view' in options) {
    return renderOverlay(h, 'dialog', options);
  }
  const dismissible = options.dismissible !== false;
  // While its write is pending, nothing closes the dialog: the caller hears the answer first.
  const pending = options.pending === true;
  const size = options.size ?? 'md';
  return UiDialog(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { open: options.open, disablePointerDismissal: !dismissible || pending },
    onEmit: {
      RequestedClose: ({ reason }) =>
        !pending && (dismissible || !dismissals.has(reason)) ? options.onClose : undefined,
      RequestedOpen: ignoreEvent,
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.children(
        parts
          .portal(h.div.class(stylex.props(dialog.portal).className))
          ?.children(
            parts.backdrop(h.div.class(stylex.props(dialog.backdrop).className)),
            parts
              .viewport(h.div.class(stylex.props(dialog.viewport).className))
              .children(
                parts
                  .popup(
                    h.div.class(
                      stylex.props(dialog.panel, size !== 'md' && dialog[size]).className,
                    ),
                  )
                  .children(
                    parts
                      .title(h.h2.class(stylex.props(dialog.title).className))
                      .children(options.title),
                    options.description === undefined
                      ? false
                      : parts
                          .description(h.p.class(stylex.props(dialog.description).className))
                          .children(options.description),
                    options.content,
                    options.footer ??
                      h.div
                        .class(stylex.props(dialog.actions).className)
                        .children(closeButton(h, parts, options), confirmButton(h, parts, options)),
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

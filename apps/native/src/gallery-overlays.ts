import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import {
  alertDialog,
  alertDialogFooter,
  alertDialogHeader,
} from '@repo/design-system/ui/native/alert-dialog';
import { button as uiButton } from '@repo/design-system/ui/native/button';
import { dialog, dialogFooter, dialogHeader } from '@repo/design-system/ui/native/dialog';
import { input } from '@repo/design-system/ui/native/input';
import { label as uiLabel } from '@repo/design-system/ui/native/label';
import { sheet, sheetFooter, sheetHeader } from '@repo/design-system/ui/native/sheet';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { DialogStates } from '@/src/gallery-dialog-states';

const description = 'Make changes to your profile here. Click save when you are done.';
const discard =
  'This action cannot be undone. This will permanently delete your draft and remove it from our servers.';
type Control<M> = ReturnType<ThemedH<M>['view']['attr']>;
export function galleryOverlays<M>(h: ThemedH<M>) {
  const buttons = button(h.reads.theme);
  const row = () => h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 });
  const action = (control: Control<M>, label: string, variant: 'primary' | 'outline' = 'outline') =>
    control
      .prop('accessibilityLabel', label)
      .style({ ...buttons.base.view, ...buttons[variant].view, ...buttons.regular.view })
      .children(
        h.text
          .style({ ...buttons.base.text, ...buttons[variant].text, ...buttons.regular.text })
          .children(label),
      );
  return {
    dialog: () =>
      row().children(
        DialogStates(h, { key: 'dialog-states' }),
        dialog(h, {
          key: 'profile',
          view: (d) =>
            h.view.children(
              action(d.trigger(), 'Edit profile'),
              d
                .content()
                ?.style({ maxWidth: 425 })
                .children(
                  dialogHeader(h).children(
                    d.title().children('Edit profile'),
                    d.description().children(description),
                  ),
                  h.view.style({ gap: 16, paddingVertical: 16 }).children(
                    [
                      ['name', 'Name', 'Pedro Duarte'],
                      ['username', 'Username', '@peduarte'],
                    ].map(([id, label, value]) =>
                      h.view
                        .style({ flexDirection: 'row', alignItems: 'center', gap: 16 })
                        .children(
                          uiLabel(h, { htmlFor: id })
                            .style({ flex: 1, textAlign: 'right', fontWeight: '400' })
                            .children(label),
                          input(h)
                            .prop('nativeID', id)
                            .prop('accessibilityLabel', label)
                            .value(value ?? '')
                            .style({ flex: 3, width: 'auto' }),
                        ),
                    ),
                  ),
                  dialogFooter(h).children(
                    action(d.close(), 'Cancel'),
                    uiButton(h, { label: 'Save changes' }),
                  ),
                ),
            ),
        }),
      ),
    'alert-dialog': () =>
      row().children(
        alertDialog(h, {
          key: 'discard',
          view: (d) =>
            h.view.children(
              action(d.trigger(), 'Discard draft'),
              d
                .content()
                ?.children(
                  alertDialogHeader(h).children(
                    d.title().children('Are you absolutely sure?'),
                    d.description().children(discard),
                  ),
                  alertDialogFooter(h).children(
                    action(d.cancel(), 'Cancel'),
                    action(d.action(), 'Continue', 'primary'),
                  ),
                ),
            ),
        }),
      ),
    sheet: () =>
      row().children(
        (['top', 'right', 'bottom', 'left'] as const).map((side) =>
          sheet(h, {
            key: side,
            view: (d) =>
              h.view.children(
                action(d.trigger(), `Open ${side}`),
                d.content({ side })?.children(
                  sheetHeader(h).children(
                    d.title().children('Edit profile'),
                    d.description().children(description),
                  ),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      color: h.reads.theme.fg,
                      fontSize: 14,
                      lineHeight: 20,
                      paddingVertical: 16,
                    })
                    .children('Sheet body'),
                  sheetFooter(h).children(action(d.close(), 'Save changes', 'primary')),
                ),
              ),
          }),
        ),
        h.view
          .style({
            width: '100%',
            height: 320,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: h.reads.theme.line,
            borderRadius: nativeMetrics.radiusSurface,
          })
          .children(
            sheet(h, {
              key: 'pane',
              container: 'parent',
              dismissible: false,
              view: (d) =>
                h.view.children(
                  action(d.trigger(), 'Open in pane'),
                  d
                    .content({ side: 'right', size: 'sm' })
                    ?.children(
                      sheetHeader(h).children(
                        d.title().children('Filters'),
                        d.description().children('Only this pane dims; the page stays usable.'),
                      ),
                      sheetFooter(h).children(action(d.close(), 'Apply filters', 'primary')),
                    ),
                ),
            }),
          ),
      ),
  };
}

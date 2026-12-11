import {
  dialogSampleCopy as copy,
  dialogSampleMessage as Message,
  dialogSampleSpec,
  dialogSampleState,
} from '@repo/application/ui/gallery-dialog';
import { button } from '@repo/design-system/ui/web/button';
import { dialog, dialogFooter } from '@repo/design-system/ui/web/dialog';
import { text } from '@repo/design-system/ui/web/text';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  row: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
});

/** The dialog a caller draws whole: a small destructive confirm, and a large one only its buttons close. */
export const DialogStates = Html.component(dialogSampleSpec).make({
  ...dialogSampleState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.row).className).children(
      button(h, {
        variant: 'outline',
        label: copy.deleteTrigger,
        onPress: Message.Opened({ dialog: 'delete' }),
      }),
      button(h, {
        variant: 'outline',
        label: copy.renameTrigger,
        onPress: Message.Opened({ dialog: 'rename' }),
      }),
      model.note !== '' && text(h).attr('role', 'status').children(model.note),
      dialog(h, {
        key: 'delete-draft',
        open: model.open === 'delete',
        size: 'sm',
        title: copy.deleteTitle,
        description: copy.deleteText,
        closeLabel: copy.cancel,
        confirmLabel: copy.deleteTrigger,
        destructive: true,
        initialFocus: 'close',
        pending: model.pending,
        ...(model.pending
          ? {
              content: button(h, {
                variant: 'ghost',
                label: copy.answer,
                onPress: Message.Answered(),
              }),
            }
          : {}),
        onClose: Message.Closed(),
        onConfirm: Message.Confirmed(),
      }),
      dialog(h, {
        key: 'rename-project',
        open: model.open === 'rename',
        size: 'lg',
        dismissible: false,
        title: copy.renameTitle,
        description: copy.renameText,
        onClose: Message.Closed(),
        footer: dialogFooter(h).children(
          button(h, { variant: 'secondary', label: copy.keep, onPress: Message.Closed() }),
          button(h, { variant: 'primary', label: copy.save, onPress: Message.Confirmed() }),
        ),
      }),
    ),
});

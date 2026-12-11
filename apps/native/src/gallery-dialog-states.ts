import * as Native from '@effect/ui-native/Native';
import {
  dialogSampleCopy as copy,
  dialogSampleMessage as Message,
  dialogSampleSpec,
  dialogSampleState,
} from '@repo/application/ui/gallery-dialog';
import { button } from '@repo/design-system/ui/native/button';
import { dialog, dialogFooter } from '@repo/design-system/ui/native/dialog';
import { text } from '@repo/design-system/ui/native/text';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';

/** The dialog a caller draws whole: a small destructive confirm, and a large one only its buttons close. */
export const DialogStates = Native.component({ ...dialogSampleSpec, reads: nativeThemeReads }).make(
  {
    ...dialogSampleState,
    view: (h, model) =>
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 })
        .children(
          button(h, {
            variant: 'outline',
            label: copy.deleteTrigger,
            onPress: Message.Opened({ dialog: 'delete' }),
          }).key('delete'),
          button(h, {
            variant: 'outline',
            label: copy.renameTrigger,
            onPress: Message.Opened({ dialog: 'rename' }),
          }).key('rename'),
          model.note !== '' &&
            text(h).key('note').prop('accessibilityLiveRegion', 'polite').children(model.note),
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
  },
);

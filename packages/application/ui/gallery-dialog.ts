import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The words of the dialog-state samples: shared so both hosts show the same copy. */
export const dialogSampleCopy = {
  deleteTrigger: 'Delete draft',
  deleteTitle: 'Delete this draft?',
  deleteText: 'The draft and its comments go away for everyone on the team.',
  deleted: 'Draft deleted',
  cancel: 'Cancel',
  renameTrigger: 'Rename project',
  renameTitle: 'Rename project',
  renameText: 'Only the buttons close this dialog, so a stray press keeps your changes.',
  keep: 'Keep editing',
  save: 'Save name',
  saved: 'Project renamed',
};

export const dialogSampleMessage = UiSchema.TaggedEnum({
  Opened: { dialog: Schema.Literals(['delete', 'rename']) },
  Closed: {},
  Confirmed: {},
});
export const dialogSampleSpec = {
  name: 'GalleryDialogStates',
  model: Schema.Struct({
    open: Schema.NullOr(Schema.Literals(['delete', 'rename'])),
    note: Schema.String,
  }),
  message: dialogSampleMessage,
} as const;
type Model = typeof dialogSampleSpec.model.Type;

export const dialogSampleState = {
  init: (): Model => ({ open: null, note: '' }),
  update: ($: { readonly model: Model }, message: typeof dialogSampleMessage.Type): Model =>
    dialogSampleMessage.match(message, {
      Opened: ({ dialog }) => ({ ...$.model, open: dialog }),
      Closed: () => ({ ...$.model, open: null }),
      Confirmed: () => ({
        open: null,
        note: $.model.open === 'delete' ? dialogSampleCopy.deleted : dialogSampleCopy.saved,
      }),
    }),
};

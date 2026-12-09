import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The words of the dialog-state samples: shared so both hosts show the same copy. */
export const dialogSampleCopy = {
  deleteTrigger: 'Delete draft',
  deleteTitle: 'Delete this draft?',
  deleteText: 'The draft and its comments go away for everyone on the team.',
  deleted: 'Draft deleted',
  /** The gallery's stand-in for the server's answer while the delete is pending. */
  answer: 'Answer as the server',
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
  /** The server's answer to a pending delete, which the gallery simulates with a press. */
  Answered: {},
});
export const dialogSampleSpec = {
  name: 'GalleryDialogStates',
  model: Schema.Struct({
    open: Schema.NullOr(Schema.Literals(['delete', 'rename'])),
    pending: Schema.Boolean,
    note: Schema.String,
  }),
  message: dialogSampleMessage,
} as const;
type Model = typeof dialogSampleSpec.model.Type;

export const dialogSampleState = {
  init: (): Model => ({ open: null, pending: false, note: '' }),
  update: ($: { readonly model: Model }, message: typeof dialogSampleMessage.Type): Model =>
    dialogSampleMessage.match(message, {
      Opened: ({ dialog }) => ({ ...$.model, open: dialog }),
      Closed: () => ($.model.pending ? $.model : { ...$.model, open: null }),
      // The delete waits for the server: the dialog stays open, pending, until it answers.
      Confirmed: () =>
        $.model.open === 'delete'
          ? { ...$.model, pending: true }
          : { open: null, pending: false, note: dialogSampleCopy.saved },
      Answered: () => ({ open: null, pending: false, note: dialogSampleCopy.deleted }),
    }),
};

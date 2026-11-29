import { Command, Component, UiSchema } from '@effect/ui';
import { renameNote } from '@repo/notes/contract/notes';
import { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';

export const NoteEditorMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  FinishedEditing: {},
  PressedEscape: {},
});

export class RenameNote extends Command.Service<RenameNote>()('notes/RenameNote', {
  args: { id: Schema.String, title: Schema.String },
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map((pool) => (input) => Effect.sync(() => pool.run(renameNote, input))),
    ),
  );
}

export const editorDefinition = {
  name: 'NoteEditor',
  props: Schema.Struct({ id: Schema.String, initialTitle: Schema.String }),
  model: Schema.Struct({ draft: Schema.String, saved: Schema.String }),
  message: NoteEditorMessage,
};
const EditorDef = Component.define(editorDefinition);

export const editorLogic = {
  init: EditorDef.init(($) => ({ draft: $.props.initialTitle, saved: $.props.initialTitle })),
  update: {
    UpdatedTitle: EditorDef.update('UpdatedTitle', ($, { title }) => $.evolve({ draft: title })),
    PressedEscape: EditorDef.update('PressedEscape', ($) => $.evolve({ draft: $.model.saved })),
    FinishedEditing: EditorDef.update('FinishedEditing', ($) => {
      const title = $.model.draft.trim();
      return title && title !== $.model.saved
        ? $.evolve({ draft: title, saved: title }).run(RenameNote.make({ id: $.props.id, title }))
        : $.evolve({ draft: $.model.saved });
    }),
  },
};

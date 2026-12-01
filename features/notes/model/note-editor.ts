import { Command, Component, UiSchema } from '@effect/ui';
import { DeleteNote } from '@features/notes/model/delete-note';
import { DraftMessage, NoteDrafts } from '@features/notes/model/note-drafts';
import { renameNote } from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';

export const NoteEditorMessage = UiSchema.TaggedEnum({
  ClickedDelete: {},
  UpdatedTitle: { title: Schema.String },
  FinishedEditing: {},
  PressedEscape: {},
  ReceivedTitle: { title: Schema.NullOr(Schema.String) },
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
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Struct({ draft: Schema.String, saved: Schema.String }),
  message: NoteEditorMessage,
  reads: { drafts: NoteDrafts },
  queries: {
    note: {
      query: Note,
      args: ({ props }: { props: { id: string } }) => ({ id: props.id }),
      onChange: (
        result: AsyncResult.AsyncResult<{ readonly title: string } | undefined, unknown>,
      ) =>
        NoteEditorMessage.ReceivedTitle({
          title: AsyncResult.isSuccess(result) ? (result.value?.title ?? null) : null,
        }),
    },
  },
};
const EditorDef = Component.define(editorDefinition);

export const editorLogic = {
  init: EditorDef.init(() => ({ draft: '', saved: '' })),
  update: {
    ClickedDelete: EditorDef.update('ClickedDelete', ($) =>
      $.run(DeleteNote.make({ id: $.props.id })),
    ),
    ReceivedTitle: EditorDef.update('ReceivedTitle', ($, { title }) => {
      if (title === null) {
        return $.model;
      }
      const current = $.reads.drafts[$.props.id] ?? $.model;
      return $.evolve({
        saved: title,
        draft: current.draft === current.saved ? title : current.draft,
      });
    }),
    UpdatedTitle: EditorDef.update('UpdatedTitle', ($, { title }) =>
      $.evolve({ draft: title }).send(
        NoteDrafts,
        DraftMessage.KeptDraft({ id: $.props.id, draft: title, saved: $.model.saved }),
      ),
    ),
    PressedEscape: EditorDef.update('PressedEscape', ($) =>
      $.evolve({ draft: $.model.saved }).send(
        NoteDrafts,
        DraftMessage.KeptDraft({ id: $.props.id, draft: $.model.saved, saved: $.model.saved }),
      ),
    ),
    FinishedEditing: EditorDef.update('FinishedEditing', ($) => {
      const title = $.model.draft.trim();
      const saved = title || $.model.saved;
      const next = $.evolve({ draft: saved, saved }).send(
        NoteDrafts,
        DraftMessage.KeptDraft({ id: $.props.id, draft: saved, saved }),
      );
      return title && title !== $.model.saved
        ? next.run(RenameNote.make({ id: $.props.id, title }))
        : next;
    }),
  },
};

/** Adapt editing completion to a host command without redefining draft or rename behavior. */
export function editorLogicWith<R>(finished: Command.Command<Component.Noop, R>) {
  return {
    ...editorLogic,
    update: {
      ...editorLogic.update,
      PressedEscape: EditorDef.update('PressedEscape', ($) =>
        $.combine(editorLogic.update.PressedEscape).run(finished),
      ),
      FinishedEditing: EditorDef.update('FinishedEditing', ($) =>
        $.combine(editorLogic.update.FinishedEditing).run(finished),
      ),
    },
  };
}

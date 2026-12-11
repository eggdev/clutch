import { DeleteNote } from '@features/notes/model/delete-note';
import * as ModelNoteDrafts from '@features/notes/model/note-drafts';
import type { Update } from '@repo/application/ui/update';
import * as Notes from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import * as Client from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, UiSchema } from 'effect/ui';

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
    Client.ClientSync.pipe(
      Effect.map((pool) => (input) => Effect.sync(() => pool.run(Notes.renameNote, input))),
    ),
  );
}

export const editorDefinition = {
  name: 'NoteEditor',
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Struct({ draft: Schema.String, saved: Schema.String }),
  message: NoteEditorMessage,
  reads: { drafts: ModelNoteDrafts.NoteDrafts },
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
    ClickedDelete: ($: Update<typeof EditorDef>) => $.run(DeleteNote.make({ id: $.props.id })),
    ReceivedTitle: (
      $: Update<typeof EditorDef>,
      { title }: typeof NoteEditorMessage.cases.ReceivedTitle.Type,
    ) => {
      if (title === null) {
        return $.model;
      }
      const current = $.reads.drafts[$.props.id] ?? $.model;
      return $.evolve({
        saved: title,
        draft: current.draft === current.saved ? title : current.draft,
      });
    },
    UpdatedTitle: (
      $: Update<typeof EditorDef>,
      { title }: typeof NoteEditorMessage.cases.UpdatedTitle.Type,
    ) =>
      $.evolve({ draft: title }).send(
        ModelNoteDrafts.NoteDrafts,
        ModelNoteDrafts.DraftMessage.KeptDraft({
          id: $.props.id,
          draft: title,
          saved: $.model.saved,
        }),
      ),
    PressedEscape: ($: Update<typeof EditorDef>) =>
      $.evolve({ draft: $.model.saved }).send(
        ModelNoteDrafts.NoteDrafts,
        ModelNoteDrafts.DraftMessage.KeptDraft({
          id: $.props.id,
          draft: $.model.saved,
          saved: $.model.saved,
        }),
      ),
    FinishedEditing: ($: Update<typeof EditorDef>) => {
      const title = $.model.draft.trim();
      const saved = title || $.model.saved;
      const next = $.evolve({ draft: saved, saved }).send(
        ModelNoteDrafts.NoteDrafts,
        ModelNoteDrafts.DraftMessage.KeptDraft({ id: $.props.id, draft: saved, saved }),
      );
      return title && title !== $.model.saved
        ? next.run(RenameNote.make({ id: $.props.id, title }))
        : next;
    },
  },
};

/** Adapt editing completion to a host command without redefining draft or rename behavior. */
export function editorLogicWith<R>(finished: Command.Command<Component.Noop, R>) {
  return {
    ...editorLogic,
    update: {
      ...editorLogic.update,
      PressedEscape: ($: Update<typeof EditorDef>) =>
        $.combine(editorLogic.update.PressedEscape).run(finished),
      FinishedEditing: ($: Update<typeof EditorDef>) =>
        $.combine(editorLogic.update.FinishedEditing).run(finished),
    },
  };
}

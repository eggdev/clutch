import { Component } from '@effect/ui';
import { Html, HtmlCommand } from '@effect/ui/html';
import {
  editorDefinition,
  editorLogic,
  NoteEditorMessage,
  RenameNote,
} from '@features/notes/model/note-editor';
import { ListItem, TextField } from '@repo/design-system/ui/web';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import { Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';

const TitleField = Html.ref('NoteEditor.title', 'input');
const EditorDef = Html.component(editorDefinition);
const NoteEditor = EditorDef.make({
  ...editorLogic,
  update: {
    ...editorLogic.update,
    PressedEscape: EditorDef.update('PressedEscape', ($) =>
      $.combine(editorLogic.update.PressedEscape).run(
        HtmlCommand.blur(TitleField, () => Component.noop),
      ),
    ),
    FinishedEditing: EditorDef.update('FinishedEditing', ($) =>
      $.combine(editorLogic.update.FinishedEditing).run(
        HtmlCommand.blur(TitleField, () => Component.noop),
      ),
    ),
  },
  view: (h, model) =>
    TextField(h, {
      label: 'Note title',
      value: model.draft,
      maxLength: maxTitleLength,
      onUpdate: (title) => NoteEditorMessage.UpdatedTitle({ title }),
    })
      .ref(TitleField)
      .on('blur', NoteEditorMessage.FinishedEditing())
      .on('keydown', ({ key }) => {
        if (key === 'Escape') {
          return NoteEditorMessage.PressedEscape();
        }
        return key === 'Enter' ? NoteEditorMessage.FinishedEditing() : undefined;
      }),
}).pipe(Component.provide(RenameNote.layer));

export const NoteRow = Html.component({
  name: 'NoteRow',
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Null,
  message: Schema.Never,
  queries: { note: { query: Note, args: ({ props }) => ({ id: props.id }) } },
})
  .make({
    init: () => null,
    update: ($) => $.model,
    view: (h) =>
      AsyncResult.match(h.queries.note, {
        onInitial: () => h.text(''),
        onFailure: () => ListItem(h).children('Could not read this note.'),
        onSuccess: ({ value }) =>
          value
            ? ListItem(h).children(
                NoteEditor(h, {
                  key: value.title,
                  props: { id: value.id, initialTitle: value.title },
                }),
              )
            : h.text(''),
      }),
  })
  .pipe(Component.provide(Note.layer));

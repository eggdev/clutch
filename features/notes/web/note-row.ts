import { Component } from '@effect/ui';
import { Html, HtmlCommand } from '@effect/ui/html';
import {
  editorDefinition,
  editorLogic,
  NoteEditorMessage,
  RenameNote,
} from '@features/notes/model/note-editor';
import { TextField } from '@repo/design-system/ui/web';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';

const TitleField = Html.ref('NoteEditor.title', 'input');
const EditorDef = Html.component(editorDefinition);
export const NoteRow = EditorDef.make({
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
}).pipe(Component.provide(RenameNote.layer), Component.provide(Note.layer));

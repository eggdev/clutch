import { DeleteNote } from '@features/notes/model/delete-note';
import {
  editorDefinition,
  editorLogicWith,
  NoteEditorMessage,
  RenameNote,
} from '@features/notes/model/note-editor';
import { Button } from '@repo/design-system/ui/web/button';
import { TextField } from '@repo/design-system/ui/web/text-field';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import { Component } from 'effect/ui';
import { Html, HtmlCommand } from 'effect/ui/html';

const TitleField = Html.ref('NoteEditor.title', 'input');
const EditorDef = Html.component(editorDefinition);
export const NoteRow = EditorDef.make({
  ...editorLogicWith(HtmlCommand.blur(TitleField, () => Component.noop)),
  view: (h, model) =>
    h.div.class('flex min-w-0 flex-1 items-center gap-2').children(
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
      Button(h, {
        label: 'Delete',
        variant: 'ghost',
        size: 'sm',
        accessibleName: `Delete note ${model.saved}`,
        onPress: NoteEditorMessage.ClickedDelete(),
      }),
    ),
}).pipe(
  Component.provide(DeleteNote.layer),
  Component.provide(RenameNote.layer),
  Component.provide(Note.layer),
);

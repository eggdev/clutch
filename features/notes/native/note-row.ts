import * as Native from '@effect/ui-native/Native';
import { DeleteNote } from '@features/notes/model/delete-note';
import {
  editorDefinition,
  editorLogic,
  NoteEditorMessage,
  RenameNote,
} from '@features/notes/model/note-editor';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { textField } from '@repo/design-system/ui/native/text-field';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import { Component } from 'effect/ui';

export const NoteRow = Native.component({
  ...editorDefinition,
  reads: { ...editorDefinition.reads, ...nativeThemeReads },
})
  .make({
    ...editorLogic,
    view: (h, model) =>
      h.view
        .style({
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: nativeMetrics.spacing * 2,
        })
        .children(
          textField(h, {
            label: 'Note title',
            value: model.draft,
            maxLength: maxTitleLength,
            onUpdate: (title) => NoteEditorMessage.UpdatedTitle({ title }),
          })
            .on('blur', NoteEditorMessage.FinishedEditing())
            .on('submit', NoteEditorMessage.FinishedEditing()),
          button(h, {
            label: 'Delete',
            variant: 'ghost',
            size: 'sm',
            accessibleName: `Delete note ${model.saved}`,
            onPress: NoteEditorMessage.ClickedDelete(),
          }),
        ),
  })
  .pipe(
    Component.provide(DeleteNote.layer),
    Component.provide(RenameNote.layer),
    Component.provide(Note.layer),
  );

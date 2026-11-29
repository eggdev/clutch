import { Component } from '@effect/ui';
import * as Native from '@effect/ui-native/Native';
import {
  editorDefinition,
  editorLogic,
  NoteEditorMessage,
  RenameNote,
} from '@features/notes/model/note-editor';
import { ListItem, TextField } from '@repo/design-system/ui/native';
import { nativeThemeReads } from '@repo/design-system/ui/native-theme';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { Note } from '@repo/notes/ui/note';
import { Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';

const NoteEditor = Native.component({ ...editorDefinition, reads: nativeThemeReads })
  .make({
    ...editorLogic,
    view: (h, model) =>
      TextField(h, h.reads.theme, {
        label: 'Note title',
        value: model.draft,
        maxLength: maxTitleLength,
        onUpdate: (title) => NoteEditorMessage.UpdatedTitle({ title }),
      })
        .on('blur', NoteEditorMessage.FinishedEditing())
        .on('submit', NoteEditorMessage.FinishedEditing()),
  })
  .pipe(Component.provide(RenameNote.layer));

export const NoteRow = Native.component({
  name: 'NoteRow',
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
  queries: { note: { query: Note, args: ({ props }) => ({ id: props.id }) } },
})
  .make({
    init: () => null,
    update: ($) => $.model,
    view: (h) => {
      const result = h.queries.note;
      return ListItem(h, h.reads.theme).children(
        AsyncResult.isSuccess(result) &&
          result.value &&
          NoteEditor(h, {
            key: result.value.title,
            props: { id: result.value.id, initialTitle: result.value.title },
          }),
      );
    },
  })
  .pipe(Component.provide(Note.layer));

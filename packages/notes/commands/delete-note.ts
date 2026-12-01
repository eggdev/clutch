import { deletedNote } from '@repo/notes/contract/crud';
import { deleteNote, noteRecord } from '@repo/notes/contract/notes';
import { localChange } from '@repo/sync/contract/command';

export const deleteNoteLocal = localChange(deleteNote, (draft, input) => {
  const note = draft.get(noteRecord, input.id);
  if (note && deletedNote(note, input.id) === undefined) {
    draft.remove(noteRecord, input.id);
  }
});

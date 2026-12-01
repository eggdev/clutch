import { editedNote } from '@repo/notes/contract/crud';
import { noteRecord, renameNote } from '@repo/notes/contract/notes';
import { localChange } from '@repo/sync/contract/command';

/** The local edit uses the verified field-preserving transition. */
export const renameNoteLocal = localChange(renameNote, (draft, input) => {
  const note = draft.get(noteRecord, input.id);
  if (note) {
    draft.put(noteRecord, editedNote(note, input.title, input.at));
  }
});

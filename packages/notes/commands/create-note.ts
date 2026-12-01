import { createdNote } from '@repo/notes/contract/crud';
import { createNote, noteRecord } from '@repo/notes/contract/notes';
import { localChange } from '@repo/sync/contract/command';

/** A repeated create preserves the first record, matching the server. */
export const createNoteLocal = localChange(createNote, (draft, input) =>
  draft.put(
    noteRecord,
    createdNote(draft.get(noteRecord, input.id), input.id, input.spaceId, input.title, input.at),
  ),
);

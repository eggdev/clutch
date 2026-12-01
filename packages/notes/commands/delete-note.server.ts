import { spaceGroup } from '@repo/access/contract/access';
import { deletedNote } from '@repo/notes/contract/crud';
import { deleteNote, noteRecord } from '@repo/notes/contract/notes';
import { countNotes } from '@repo/notes/jobs/count-notes';
import { findNote, removeNote, toRecord } from '@repo/notes/repo/notes';
import { serverChange } from '@repo/sync/commands/server-change.server';
import { deleteChange } from '@repo/sync/contract/change';
import { Outbox } from '@repo/sync/service/jobs';
import { Effect } from 'effect';

export const deleteNoteServer = serverChange(deleteNote, {
  group: (input, { db, actor }) =>
    findNote(db, actor.organizationId, input.id).pipe(
      Effect.map((note) => (note ? spaceGroup.of(note.spaceId) : null)),
    ),
  run: (input, { db, actor, refuse }) =>
    Effect.gen(function* () {
      const note = yield* findNote(db, actor.organizationId, input.id);
      if (!note) {
        return yield* refuse('not-found', 'This note does not exist.');
      }
      if (deletedNote(toRecord(note), input.id) !== undefined) {
        return yield* refuse('not-found', 'This note does not exist.');
      }
      const removed = yield* removeNote(db, note);
      const outbox = yield* Outbox;
      yield* outbox.enqueue(
        db,
        countNotes,
        { spaceId: removed.spaceId },
        {
          id: `notes/count-delete:${removed.id}:${input.at}`,
          organizationId: actor.organizationId,
        },
      );
      return [
        deleteChange(noteRecord, toRecord(removed), { organizationId: actor.organizationId }),
      ];
    }),
});

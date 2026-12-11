import * as Notes from '@repo/notes/contract/notes';
import * as SpaceNoteCount from '@repo/notes/repo/space-note-count';
import * as Jobs from '@repo/sync/service/jobs';
import { Clock, Effect } from 'effect';

/**
 * Counts the notes of one space and commits the count, so each member of the
 * space gets it as a delta. A new note asks for this job in its own
 * transaction. Counting again gives the same answer, so a retry is safe. The
 * declaration of the job, with its payload, is in the notes contract.
 */
export const countNotes = Jobs.defineJob(
  Notes.countNotesJob,
  ({ spaceId }, { organizationId, commit }) =>
    Effect.gen(function* () {
      if (organizationId === null) {
        return;
      }
      yield* commit((db) =>
        Effect.gen(function* () {
          const noteCount = yield* SpaceNoteCount.countNotesIn(db, organizationId, spaceId);
          const now = new Date(yield* Clock.currentTimeMillis);
          const row = yield* SpaceNoteCount.saveCount(db, {
            organizationId,
            spaceId,
            noteCount,
            updatedAt: now,
          });
          return [SpaceNoteCount.toCountChange(row)];
        }),
      );
    }),
);

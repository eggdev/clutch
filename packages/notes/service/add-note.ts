import * as Crud from '@repo/notes/contract/crud';
import { countNotes } from '@repo/notes/jobs/count-notes';
import * as Notes from '@repo/notes/repo/notes';
import type { SqlDatabase } from '@repo/sync/service/database';
import * as Jobs from '@repo/sync/service/jobs';
import { Clock, Effect } from 'effect';

/**
 * Writes one note in the transaction it is given, and asks for the job that
 * counts the notes of its space. The `notes/create` command and the import
 * webhook both write a note here, so a rule of the write holds for both. The
 * server clock sets the dates. The caller checks who may write: a command
 * through its access rule, and a webhook through its signature.
 */
export function addNote(
  db: SqlDatabase,
  note: {
    readonly id: string;
    readonly organizationId: string;
    readonly spaceId: string;
    readonly title: string;
  },
) {
  return Effect.gen(function* () {
    const now = new Date(yield* Clock.currentTimeMillis);
    const row = yield* Notes.insertNote(
      db,
      Notes.toRow(
        Crud.createdNote(undefined, note.id, note.spaceId, note.title, now.toISOString()),
        note.organizationId,
      ),
    );
    // The count job runs after this transaction commits, so the screen
    // never counts the notes of a space itself.
    const outbox = yield* Jobs.Outbox;
    yield* outbox.enqueue(
      db,
      countNotes,
      { spaceId: row.spaceId },
      { id: `notes/count:${row.id}`, organizationId: row.organizationId },
    );
    return Notes.toChange(row);
  });
}

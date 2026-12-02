import { spaceNoteCountRecord } from '@repo/notes/contract/notes';
import type { SpaceNoteCount } from '@repo/notes/contract/notes';
import { SpaceNoteCountDbRow } from '@repo/notes/repo/schema';
import type { SpaceNoteCountRow } from '@repo/notes/repo/schema';
import { upsertChange } from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeCountRows = Schema.decodeUnknownEffect(Schema.Array(SpaceNoteCountDbRow));
const decodeTotalRows = Schema.decodeUnknownEffect(
  Schema.Array(Schema.Struct({ total: Schema.Number })),
);

function fromDbRow(row: SpaceNoteCountDbRow): SpaceNoteCountRow {
  return {
    organizationId: row.organization_id,
    spaceId: row.space_id,
    noteCount: row.note_count,
    updatedAt: new Date(row.updated_at),
  };
}

/** The public record of a count row. The ID is the space ID. */
function toCountRecord(row: SpaceNoteCountRow): SpaceNoteCount {
  return {
    id: row.spaceId,
    spaceId: row.spaceId,
    noteCount: row.noteCount,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The change that tells each member of the space about its count. */
export function toCountChange(row: SpaceNoteCountRow) {
  return upsertChange(spaceNoteCountRecord, toCountRecord(row), {
    organizationId: row.organizationId,
  });
}

/** Counts the notes of one space in the database, not in a client. */
export function countNotesIn(db: SqlDatabase, organizationId: string, spaceId: string) {
  return db`
    SELECT COUNT(*) AS total
    FROM notes
    WHERE organization_id = ${organizationId}
      AND space_id = ${spaceId}
  `.pipe(
    Effect.flatMap(decodeTotalRows),
    Effect.map((rows) => rows[0]?.total ?? 0),
  );
}

/** Writes the count of one space, and returns the row. */
export function saveCount(db: SqlDatabase, row: SpaceNoteCountRow) {
  return db`
    INSERT INTO space_note_counts (organization_id, space_id, note_count, updated_at)
    VALUES (
      ${row.organizationId},
      ${row.spaceId},
      ${row.noteCount},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT (organization_id, space_id) DO UPDATE SET
      note_count = ${row.noteCount},
      updated_at = ${row.updatedAt.getTime()}
    RETURNING organization_id, space_id, note_count, updated_at
  `.pipe(
    Effect.flatMap(decodeCountRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('space_note_counts')),
  );
}

import * as Access from '@repo/access/contract/access';
import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Array, Clock, Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

const Collection = Schema.Struct({
  actorKey: Schema.String,
  available: Schema.Boolean,
  spaceName: Schema.String,
  now: Schema.Number,
  rows: Schema.Array(Schema.declare(Notes.noteRecord.is)),
});

/** Membership and rows come from one pool snapshot so revocation never exposes stale rows. */
function readCollection(pool: Client.SyncClient, spaceId: string) {
  const general = spaceId === Access.generalSpaceId;
  const space = pool.get(Access.spaceRecord, spaceId);
  const where = { field: 'spaceId', equals: spaceId } as const;
  const available =
    general ||
    (space !== undefined &&
      Array.isReadonlyArrayNonEmpty(pool.ids(Access.membershipRecord, undefined, where)));
  const ids = available
    ? pool.ids(Notes.noteRecord, { by: 'createdAt', direction: 'desc' }, where)
    : [];
  const rows = Array.map(ids, (id) => pool.get(Notes.noteRecord, id)).filter(
    (note) => note !== undefined,
  );

  return {
    actorKey: pool.actorKey(),
    available,
    spaceName: general ? 'General' : (space?.name ?? 'Space unavailable'),
    rows,
  };
}

/** Search follows title changes even when a rename leaves every ID in the same place. */
export class NoteRows extends Query.StreamService<NoteRows>()('notes/NoteRows', {
  args: { spaceId: Schema.String },
  success: Collection,
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<NoteRows, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId }: { spaceId: string }) =>
          Client.watchSnapshot(
            () => readCollection(pool, spaceId),
            (changed) => {
              const stopNotes = pool.watchModel(Notes.noteRecord, changed);
              const stopSpace = pool.watchRecord(Access.spaceRecord, spaceId, changed);
              const stopMembership = pool.watchModel(Access.membershipRecord, changed);
              // Switching between two empty General lists changes no records.
              let actorKey = pool.actorKey();
              const stopActor = pool.onChange(() => {
                const next = pool.actorKey();
                if (next !== actorKey) {
                  actorKey = next;
                  changed();
                }
              });
              return () => {
                stopNotes();
                stopSpace();
                stopMembership();
                stopActor();
              };
            },
          ).pipe(
            Stream.changesWith(
              (a, b) =>
                a.actorKey === b.actorKey &&
                a.available === b.available &&
                a.spaceName === b.spaceName &&
                a.rows.length === b.rows.length &&
                Array.every(a.rows, (row, i) => row === b.rows[i]),
            ),
            Stream.mapEffect((collection) =>
              Effect.map(Clock.currentTimeMillis, (now) => ({ ...collection, now })),
            ),
          ),
    ),
  );
}

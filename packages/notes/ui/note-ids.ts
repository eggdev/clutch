import { Query } from '@effect/ui';
import { noteRecord } from '@repo/notes/contract/notes';
import { ClientSync, recordIds } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class NoteIds extends Query.StreamService<NoteIds>()('notes/NoteIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) =>
          ({ spaceId }) =>
            Stream.provideService(
              recordIds(
                noteRecord,
                { by: 'createdAt', direction: 'desc' },
                { field: 'spaceId', equals: spaceId },
              ),
              ClientSync,
              pool,
            ),
      ),
    ),
  );
}

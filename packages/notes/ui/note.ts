import { Query } from '@effect/ui';
import { noteRecord } from '@repo/notes/contract/notes';
import { ClientSync, recordValue } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class Note extends Query.StreamService<Note>()('notes/Note', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(noteRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) =>
          ({ id }) =>
            Stream.provideService(recordValue(noteRecord, id), ClientSync, pool),
      ),
    ),
  );
}

import { Query } from '@effect/ui';
import { spaceNoteCountRecord } from '@repo/notes/contract/notes';
import { ClientSync, recordValue } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class SpaceNoteCount extends Query.StreamService<SpaceNoteCount>()('notes/SpaceNoteCount', {
  args: { spaceId: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(spaceNoteCountRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) =>
          ({ spaceId }) =>
            Stream.provideService(recordValue(spaceNoteCountRecord, spaceId), ClientSync, pool),
      ),
    ),
  );
}

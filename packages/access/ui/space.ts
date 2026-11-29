import { Query } from '@effect/ui';
import { spaceRecord } from '@repo/access/contract/access';
import { ClientSync, recordValue } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class Space extends Query.StreamService<Space>()('access/Space', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(spaceRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) =>
          ({ id }) =>
            Stream.provideService(recordValue(spaceRecord, id), ClientSync, pool),
      ),
    ),
  );
}

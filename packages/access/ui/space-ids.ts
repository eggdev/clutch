import { Query } from '@effect/ui';
import { spaceRecord } from '@repo/access/contract/access';
import { ClientSync, recordIds } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class SpaceIds extends Query.StreamService<SpaceIds>()('access/SpaceIds', {
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) => () =>
          Stream.provideService(
            recordIds(spaceRecord, { by: 'name', direction: 'asc' }),
            ClientSync,
            pool,
          ),
      ),
    ),
  );
}

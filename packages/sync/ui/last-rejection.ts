import { Query } from '@effect/ui';
import { ClientSync, lastRejection } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class LastRejection extends Query.StreamService<LastRejection>()('sync/LastRejection', {
  success: Schema.UndefinedOr(
    Schema.Struct({
      transactionId: Schema.String,
      command: Schema.String,
      code: Schema.String,
      reason: Schema.String,
    }),
  ),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map((pool) => () => Stream.provideService(lastRejection, ClientSync, pool)),
    ),
  );
}

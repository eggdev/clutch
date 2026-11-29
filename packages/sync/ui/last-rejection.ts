import { Query } from '@effect/ui';
import { clientQuery, lastRejection } from '@repo/sync/ui/client';
import { Schema } from 'effect';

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
  static readonly layer = this.toLayer(clientQuery(() => lastRejection));
}

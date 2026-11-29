import { Query } from '@effect/ui';
import { ClientSync, pendingTransaction } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class PendingTransaction extends Query.StreamService<PendingTransaction>()(
  'sync/PendingTransaction',
  {
    args: { transactionId: Schema.String },
    success: Schema.Boolean,
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) =>
          ({ transactionId }) =>
            Stream.provideService(pendingTransaction(transactionId), ClientSync, pool),
      ),
    ),
  );
}

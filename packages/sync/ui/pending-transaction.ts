import { Query } from '@effect/ui';
import { clientQuery, pendingTransaction } from '@repo/sync/ui/client';
import { Schema } from 'effect';

export class PendingTransaction extends Query.StreamService<PendingTransaction>()(
  'sync/PendingTransaction',
  {
    args: { transactionId: Schema.String },
    success: Schema.Boolean,
    idleTimeToLive: '0 seconds',
  },
) {
  static readonly layer = this.toLayer(
    clientQuery(({ transactionId }: { transactionId: string }) =>
      pendingTransaction(transactionId),
    ),
  );
}

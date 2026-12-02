import { syncEvents, syncRecords, syncTransactions } from '@repo/sync/repo/schema';
import type { DrizzleDatabase } from '@repo/sync/service/database';
import { and, eq, lt, lte, max, min, sql } from 'drizzle-orm';
import { Effect } from 'effect';

/** The oldest sync ID that the log of an organization still holds, or 0 when it holds none. */
export function oldestOf(db: DrizzleDatabase, organizationId: string) {
  return db
    .select({ oldest: min(syncEvents.syncId) })
    .from(syncEvents)
    .where(eq(syncEvents.organizationId, organizationId))
    .pipe(Effect.map((rows) => rows[0]?.oldest ?? 0));
}

/**
 * Trims the log of each organization inside one SQLite transaction. It deletes
 * each event up to the newest one written before `before`, keeping the newest
 * event of each organization so its head stays right. Deleted transaction IDs
 * move to `sync_transactions` in the same transaction so repeated client sends
 * still apply once. Deleted records older than the oldest kept event are pruned.
 */
export function trimLog(db: DrizzleDatabase, before: Date) {
  const cutoffMs = before.getTime();
  return db.transaction((tx) =>
    Effect.gen(function* () {
      const bounds = yield* tx
        .select({
          organizationId: syncEvents.organizationId,
          upto: sql<
            number | null
          >`max(case when ${syncEvents.createdAt} < ${cutoffMs} then ${syncEvents.syncId} end)`,
          head: max(syncEvents.syncId),
        })
        .from(syncEvents)
        .groupBy(syncEvents.organizationId);
      for (const bound of bounds) {
        if (bound.upto === null || bound.head === null) {
          continue;
        }
        const gone = yield* tx
          .delete(syncEvents)
          .where(
            and(
              eq(syncEvents.organizationId, bound.organizationId),
              lte(syncEvents.syncId, bound.upto),
              lt(syncEvents.syncId, bound.head),
            ),
          )
          .returning({
            organizationId: syncEvents.organizationId,
            transactionId: syncEvents.transactionId,
            syncId: syncEvents.syncId,
            createdAt: syncEvents.createdAt,
          });
        const receipts = gone.flatMap((row) =>
          row.transactionId === null
            ? []
            : [
                {
                  organizationId: row.organizationId,
                  transactionId: row.transactionId,
                  syncId: row.syncId,
                  createdAt: row.createdAt,
                },
              ],
        );
        if (receipts.length > 0) {
          yield* tx.insert(syncTransactions).values(receipts).onConflictDoNothing();
        }
        const oldest = yield* oldestOf(tx, bound.organizationId);
        if (oldest > 0) {
          yield* tx
            .delete(syncRecords)
            .where(
              and(
                eq(syncRecords.organizationId, bound.organizationId),
                eq(syncRecords.deleted, true),
                lt(syncRecords.syncId, oldest),
              ),
            );
        }
      }
    }),
  );
}

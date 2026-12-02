import { outboxJobs } from '@repo/sync/repo/schema';
import type { JobRow } from '@repo/sync/repo/schema';
import type { DrizzleDatabase } from '@repo/sync/service/database';
import { and, asc, eq, inArray, lt, lte, or } from 'drizzle-orm';
import { Effect } from 'effect';

/** A job to write in the outbox. */
export type NewJob = {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly payload: unknown;
  readonly runAt: Date;
};

/** Writes a job. A job with the same ID already in the outbox stays as it is. */
export function insertJob(
  db: DrizzleDatabase,
  job: NewJob,
  now: Date,
): Effect.Effect<void, unknown> {
  return Effect.asVoid(
    db
      .insert(outboxJobs)
      .values({ ...job, status: 'pending', attempts: 0, createdAt: now })
      .onConflictDoNothing(),
  );
}

/**
 * Claims up to `limit` due jobs and marks them running until `lockedUntil`.
 * A running job whose lock ended, because its server stopped, is due again.
 * An explicit SQLite write transaction serializes concurrent claimers atomically.
 */
export function claimJobs(
  db: DrizzleDatabase,
  now: Date,
  lockedUntil: Date,
  limit: number,
): Effect.Effect<ReadonlyArray<JobRow>, unknown> {
  const isDue = or(
    and(eq(outboxJobs.status, 'pending'), lte(outboxJobs.runAt, now)),
    and(eq(outboxJobs.status, 'running'), lt(outboxJobs.lockedUntil, now)),
  );
  return db.transaction((tx) =>
    Effect.gen(function* () {
      const due = yield* tx
        .select({ id: outboxJobs.id })
        .from(outboxJobs)
        .where(isDue)
        .orderBy(asc(outboxJobs.runAt))
        .limit(limit);
      if (due.length === 0) {
        return [];
      }
      const claimed: ReadonlyArray<JobRow> = yield* tx
        .update(outboxJobs)
        .set({ status: 'running', lockedUntil })
        .where(
          and(
            inArray(
              outboxJobs.id,
              due.map((row) => row.id),
            ),
            isDue,
          ),
        )
        .returning();
      return claimed;
    }),
  );
}

/** Marks a job done. */
export function finishJob(
  db: DrizzleDatabase,
  id: string,
  now: Date,
): Effect.Effect<void, unknown> {
  return Effect.asVoid(
    db
      .update(outboxJobs)
      .set({ status: 'done', lockedUntil: null, lastError: null, finishedAt: now })
      .where(eq(outboxJobs.id, id)),
  );
}

/**
 * Records a failed attempt. The job runs again at `retryAt`, or stays
 * `failed` when `retryAt` is `null`, for a person to read `last_error`.
 */
export function failJob(
  db: DrizzleDatabase,
  job: JobRow,
  error: string,
  retryAt: Date | null,
  now: Date,
): Effect.Effect<void, unknown> {
  return Effect.asVoid(
    db
      .update(outboxJobs)
      .set(
        retryAt
          ? {
              status: 'pending',
              attempts: job.attempts + 1,
              runAt: retryAt,
              lockedUntil: null,
              lastError: error,
            }
          : {
              status: 'failed',
              attempts: job.attempts + 1,
              lockedUntil: null,
              lastError: error,
              finishedAt: now,
            },
      )
      .where(eq(outboxJobs.id, job.id)),
  );
}

/** Deletes done jobs that finished before `before`. Failed jobs stay for a person to read. */
export function deleteDoneJobs(db: DrizzleDatabase, before: Date): Effect.Effect<void, unknown> {
  return Effect.asVoid(
    db
      .delete(outboxJobs)
      .where(and(eq(outboxJobs.status, 'done'), lt(outboxJobs.finishedAt, before))),
  );
}

/** Every job of one name. Tests read it. */
export function jobsNamed(
  db: DrizzleDatabase,
  name: string,
): Effect.Effect<ReadonlyArray<JobRow>, unknown> {
  return db.select().from(outboxJobs).where(eq(outboxJobs.name, name));
}

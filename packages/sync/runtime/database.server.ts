import { SqliteClient } from '@effect/sql-sqlite-bun';
import { WakeSqlite, withCommitWake } from '@repo/sync/runtime/wake.server';
import { Database } from '@repo/sync/service/database';
import * as SqliteBunDrizzle from 'drizzle-orm/effect-sqlite-bun';
import { Effect, Layer } from 'effect';

/**
 * Builds the `Database` service over the active `SqliteClient`, wrapping
 * `transaction` so `WakeSqlite.sendOnCommit` flushes only on commit.
 */
export const DatabaseFromSqlite = Layer.effect(Database)(
  Effect.gen(function* () {
    const client = yield* SqliteClient.SqliteClient;
    const db = yield* SqliteBunDrizzle.makeWithDefaults();
    return withCommitWake(db, client);
  }),
);

/**
 * SQLite in the process using `bun:sqlite`, for local development, tests and
 * single-node production. WAL mode and a 5-second busy timeout are enabled
 * automatically by `@effect/sql-sqlite-bun`.
 */
export function DatabaseSqlite(filename = ':memory:') {
  return Layer.merge(DatabaseFromSqlite, WakeSqlite).pipe(
    Layer.provide(SqliteClient.layer({ filename })),
  );
}

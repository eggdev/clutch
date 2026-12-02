import { expect, test } from 'bun:test';

import { Database } from '@repo/sync/service/database';
import { passingFailure } from '@repo/sync/service/settle';
import { DatabaseTest } from '@repo/sync/testing/database';
import { sql } from 'drizzle-orm';
import { Effect } from 'effect';

for (const code of ['SQLITE_BUSY', 'SQLITE_BUSY_SNAPSHOT', 'SQLITE_LOCKED']) {
  test(`SQLite: a failure with the code ${code} passes`, () => {
    const error = Object.assign(new Error('database is locked'), { code });
    expect(passingFailure(error)).toBe(true);
  });
}

test('SQLite: a real constraint failure from the driver does not pass', async () => {
  const failure = await Effect.runPromise(
    Effect.gen(function* () {
      const db = yield* Database;
      return yield* db
        .transaction((tx) =>
          tx
            .run(sql`insert into sync_counters (organization_id, next_sync_id) values ('org-1', 1)`)
            .pipe(
              Effect.andThen(
                tx.run(
                  sql`insert into sync_counters (organization_id, next_sync_id) values ('org-1', 2)`,
                ),
              ),
            ),
        )
        .pipe(Effect.flip);
    }).pipe(Effect.provide(DatabaseTest())),
  );
  expect(passingFailure(failure)).toBe(false);
});

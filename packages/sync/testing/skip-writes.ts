import type { DrizzleDatabase } from '@repo/sync/service/database';
import { sql } from 'drizzle-orm';
import { Effect } from 'effect';

/**
 * Makes SQLite skip each insert into `table`, using a BEFORE INSERT trigger
 * with `RAISE(IGNORE)`. The statement succeeds and `RETURNING` yields no row,
 * so a test can prove that a repo fails instead of returning its input.
 */
export function skipWrites(db: DrizzleDatabase, table: string) {
  return db
    .run(
      sql.raw(
        `create trigger skip_${table} before insert on ${table} begin select raise(ignore); end`,
      ),
    )
    .pipe(Effect.asVoid);
}

import type { Database as SqliteDatabase } from 'bun:sqlite';

import { drizzle } from 'drizzle-orm/bun-sqlite';
import { migrate } from 'drizzle-orm/bun-sqlite/migrator';

/** Runs the identity package's SQLite migrations on `sqlite`. Idempotent across restarts. */
export function migrateIdentity(sqlite: SqliteDatabase) {
  const migrationsFolder = decodeURIComponent(new URL('migrations', import.meta.url).pathname);
  migrate(drizzle({ client: sqlite }), {
    migrationsFolder,
    migrationsTable: '__migrations_identity',
  });
}

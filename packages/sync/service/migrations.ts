import type { DrizzleDatabase } from '@repo/sync/service/database';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { migrate } from 'drizzle-orm/sqlite-core/effect';

/**
 * Runs the SQLite migrations of one package. Each package keeps its own
 * `repo/migrations/` and its own migrations table. Running inside one SQLite
 * write transaction serializes concurrent startups cleanly without external locks.
 */
export function migratePackage(db: DrizzleDatabase, name: string, folder: URL) {
  const config = {
    migrationsFolder: decodeURIComponent(folder.pathname),
    migrationsTable: `__migrations_${name}`,
  };
  return db.transaction((tx) => migrate(readMigrationFiles(config), tx._.session, config));
}

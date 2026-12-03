import { Database as SqliteDatabase } from 'bun:sqlite';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

const betterAuthTables = ['user', 'session', 'account', 'verification'] as const;

/**
 * Derives the BetterAuth SQLite path beside the app database so BetterAuth
 * transactions and Effect SQLite sync writes never collide on WAL snapshots
 * (`SQLITE_BUSY_SNAPSHOT`). In-memory databases stay `':memory:'`.
 */
export function authDatabasePath(databasePath: string): string {
  if (databasePath === ':memory:') {
    return ':memory:';
  }
  const parsed = path.parse(databasePath);
  return path.join(parsed.dir, `${parsed.name}-auth${parsed.ext || '.sqlite'}`);
}

/**
 * Copies legacy BetterAuth tables (`user`, `session`, `account`, `verification`)
 * from a pre-split `app.sqlite` into its sibling `<name>-auth.sqlite` once on
 * startup so existing users and sessions keep working across deploy.
 */
export function migrateLegacyAuthTables(appDatabasePath: string, authDbPath: string): boolean {
  if (
    appDatabasePath === ':memory:' ||
    authDbPath === ':memory:' ||
    appDatabasePath === authDbPath ||
    existsSync(authDbPath) ||
    !existsSync(appDatabasePath)
  ) {
    return false;
  }

  const legacy = new SqliteDatabase(appDatabasePath, { readonly: true });
  let tableDefs: Array<{ name: string; sql: string }>;
  let indexDefs: Array<{ sql: string }>;
  try {
    const placeholders = betterAuthTables.map(() => '?').join(', ');
    tableDefs = legacy
      .query<{ name: string; sql: string }, Array<string>>(
        `SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name IN (${placeholders}) AND sql IS NOT NULL`,
      )
      .all(...betterAuthTables);
    if (tableDefs.length === 0) {
      return false;
    }
    indexDefs = legacy
      .query<{ sql: string }, Array<string>>(
        `SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name IN (${placeholders}) AND sql IS NOT NULL`,
      )
      .all(...betterAuthTables);
  } finally {
    legacy.close();
  }

  mkdirSync(path.dirname(authDbPath), { recursive: true });
  const tempPath = `${authDbPath}.tmp-${process.pid}`;
  rmSync(tempPath, { force: true });
  const target = new SqliteDatabase(tempPath, { create: true });
  let closed = false;
  try {
    target.run('PRAGMA journal_mode = DELETE');
    target.run('PRAGMA foreign_keys = OFF');
    target.query('ATTACH DATABASE ? AS legacy').run(appDatabasePath);
    target.run('BEGIN IMMEDIATE');
    try {
      for (const { name, sql } of tableDefs) {
        target.run(sql);
        target.run(`INSERT INTO "${name}" SELECT * FROM legacy."${name}"`);
      }
      for (const { sql } of indexDefs) {
        target.run(sql);
      }
      target.run('COMMIT');
    } catch (error) {
      target.run('ROLLBACK');
      throw error;
    } finally {
      target.run('DETACH DATABASE legacy');
    }
    target.close();
    closed = true;
    renameSync(tempPath, authDbPath);
    return true;
  } catch (error) {
    if (!closed) {
      target.close();
    }
    rmSync(tempPath, { force: true });
    throw error;
  }
}

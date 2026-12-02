import type {
  EffectSQLiteBunQueryEffectHKT,
  EffectSQLiteBunRunResult,
} from 'drizzle-orm/effect-sqlite-bun';
import type { SQLiteEffectDatabase } from 'drizzle-orm/sqlite-core/effect';
import { Context } from 'effect';

/**
 * The authority database, as Drizzle sees it. Development, tests and single-node
 * production share one SQLite driver, so each repo is written once. A transaction
 * has the same type.
 */
export type DrizzleDatabase = SQLiteEffectDatabase<
  EffectSQLiteBunQueryEffectHKT,
  EffectSQLiteBunRunResult
>;

/** The authority database. The composition root of the server app selects the file path. */
export class Database extends Context.Service<Database, DrizzleDatabase>()('sync/Database') {}

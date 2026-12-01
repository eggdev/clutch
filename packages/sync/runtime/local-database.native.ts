import { open } from '@op-engineering/op-sqlite';
import { openSqlite } from '@repo/sync/runtime/sqlite';
import { LocalDatabaseError } from '@repo/sync/types/client-database-error';
import { Effect } from 'effect';
import { randomUUID } from 'expo-crypto';

/** Native acquisition closes op-sqlite even when adapter initialization fails. */
export function openLocalDatabase(name: string) {
  return Effect.tryPromise({
    try: async () => {
      const database = open({ name: `${name}.sqlite` });
      try {
        return await openSqlite(
          {
            close: () => {
              database.close();
              return Promise.resolve();
            },
            async run(sql, params) {
              await database.execute(sql, params ? [...params] : undefined);
            },
            async all(sql, params) {
              const result = await database.execute(sql, params ? [...params] : undefined);
              return result.rows;
            },
          },
          name,
          randomUUID,
        );
      } catch (error) {
        database.close();
        throw error;
      }
    },
    catch: (cause) => new LocalDatabaseError({ operation: 'open', cause }),
  });
}

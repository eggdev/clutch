import { loadPool as acquirePool } from '@repo/sync/runtime/boot';
import type { SavedPool as ScopedPool } from '@repo/sync/runtime/boot';
import { Effect, Exit, Scope } from 'effect';

export type SavedPool = Omit<ScopedPool, 'stop'> & { readonly stop: () => Promise<void> };

/** Promise boundary for the adapter conformance scenarios; production uses the scoped Effect. */
export async function loadPool(...args: Parameters<typeof acquirePool>): Promise<SavedPool> {
  const scope = Scope.makeUnsafe();
  try {
    const pool = await Effect.runPromise(
      acquirePool(...args).pipe(Effect.provideService(Scope.Scope, scope)),
    );
    return Object.assign(pool, {
      stop: () => Effect.runPromise(Scope.close(scope, Exit.void)),
    });
  } catch (error) {
    await Effect.runPromise(Scope.close(scope, Exit.void));
    throw error;
  }
}

export async function endSession(
  database: Parameters<typeof acquirePool>[0],
  pool: SavedPool,
  disconnect: () => void,
) {
  disconnect();
  await pool.stop();
  await database.clear();
}

export function followLostDatabase(
  database: Parameters<typeof acquirePool>[0],
  pool: SavedPool,
  disconnect: () => void,
  restart: () => void,
) {
  const stop = database.onLost(() => {
    stop();
    database.keep(pool.queue());
    disconnect();
    void (async () => {
      await pool.stop();
      database.keep(pool.queue());
      restart();
    })();
  });
  return stop;
}

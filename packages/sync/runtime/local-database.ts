import { openIndexedDb } from '@repo/sync/runtime/indexed-db';
import { LocalDatabaseError } from '@repo/sync/types/client-database-error';
import { Effect } from 'effect';

/** IndexedDB acquisition; ClientDatabase.layer releases the handle with its application scope. */
export function openLocalDatabase(name: string) {
  return Effect.tryPromise({
    try: () => openIndexedDb(name),
    catch: (cause) => new LocalDatabaseError({ operation: 'open', cause }),
  });
}

import { LocalDatabaseError } from '@repo/sync/types/client-database-error';
import type { LocalDatabase } from '@repo/sync/types/local-database';
import { Context, Effect, Layer } from 'effect';

/** The platform owns opening its store; the application scope owns its lifetime. */
export class ClientDatabase extends Context.Service<ClientDatabase, LocalDatabase>()(
  'sync/ClientDatabase',
) {
  static layer(open: Effect.Effect<LocalDatabase, LocalDatabaseError>) {
    return Layer.effect(
      ClientDatabase,
      Effect.acquireRelease(open, (database) =>
        Effect.tryPromise({
          try: database.close,
          catch: (cause) => new LocalDatabaseError({ operation: 'close', cause }),
        }).pipe(Effect.orDie),
      ),
    );
  }
}

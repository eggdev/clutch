import type { Contract } from '@repo/sync/contract/define';
import type { SavedPool } from '@repo/sync/runtime/boot';
import { LocalDatabaseError } from '@repo/sync/types/client-database-error';
import type { LocalDatabase } from '@repo/sync/types/local-database';
import { Deferred, Effect, Fiber } from 'effect';

export type SessionEnd = 'ended' | 'lost';

/** The host unmounts writable views before clearing or recovering the database. */
export function clientSession(
  database: LocalDatabase,
  pool: SavedPool,
  options: {
    readonly url: string;
    readonly contracts: ReadonlyArray<Contract>;
    readonly headers?: Readonly<Record<string, string>>;
    readonly connectionReady: Effect.Effect<void>;
  },
) {
  return Effect.gen(function* () {
    const termination = yield* Deferred.make<SessionEnd>();
    const connection = yield* options.connectionReady.pipe(
      Effect.andThen(
        Effect.gen(function* () {
          const { connect } = yield* Effect.promise(() => import('@repo/sync/runtime/transport'));
          yield* connect(pool, {
            ...options,
            onSessionEnded: () => Deferred.doneUnsafe(termination, Effect.succeed('ended')),
          });
        }),
      ),
      Effect.forkScoped,
    );
    const unfollow = yield* Effect.acquireRelease(
      Effect.sync(() =>
        database.onLost(() => {
          database.keep(pool.queue());
          connection.interruptUnsafe();
          Deferred.doneUnsafe(termination, Effect.succeed('lost'));
        }),
      ),
      (detach) => Effect.sync(detach),
    );
    const stop = Effect.sync(unfollow).pipe(
      Effect.andThen(Fiber.interrupt(connection)),
      Effect.andThen(pool.stop),
    );
    yield* Effect.addFinalizer(() => stop);
    return {
      ended: Deferred.await(termination),
      finish: (reason: SessionEnd) =>
        stop.pipe(
          Effect.andThen(
            reason === 'lost'
              ? Effect.sync(() => database.keep(pool.queue()))
              : Effect.tryPromise({
                  try: database.clear,
                  catch: (cause) => new LocalDatabaseError({ operation: 'clear', cause }),
                }),
          ),
        ),
    };
  });
}

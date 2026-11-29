import type { ClientSession } from '@repo/sync/runtime/client-session';
import { Effect } from 'effect';

/** Both hosts retry startup and session clearing with the writable app unmounted. */
export function clientLifetime<
  A extends { session: Pick<ClientSession, 'ended' | 'clear'>; dispose: () => Promise<void> },
  R,
>(
  start: () => Promise<A>,
  mount: (client: A) => Effect.Effect<never, never, R>,
  failure: (reason: string) => Effect.Effect<void, never, R>,
) {
  const retry = <B>(run: () => Promise<B>): Effect.Effect<B, never, R> =>
    Effect.gen(function* () {
      while (true) {
        const result = yield* Effect.tryPromise({ try: run, catch: String }).pipe(Effect.result);
        if (result._tag === 'Success') {
          return result.success;
        }
        yield* failure(result.failure);
      }
    });
  return Effect.scoped(
    Effect.gen(function* () {
      const client = yield* retry(start);
      yield* Effect.addFinalizer(() => Effect.promise(client.dispose));
      yield* Effect.scoped(Effect.raceFirst(mount(client), client.session.ended));
      yield* retry(() => client.session.clear());
    }),
  );
}

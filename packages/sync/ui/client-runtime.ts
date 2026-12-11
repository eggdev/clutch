import type { Replayable } from '@repo/sync/contract/command';
import type { Contract } from '@repo/sync/contract/define';
import type { Stamps } from '@repo/sync/contract/fields';
import { manifestOf } from '@repo/sync/contract/manifest';
import { clearCache, hydrateCache, watchCache } from '@repo/sync/runtime/cache';
import { createPool } from '@repo/sync/runtime/pool';
import { connect } from '@repo/sync/runtime/transport';
import { createReportLog } from '@repo/sync/ui/report-log';
import { Deferred, Effect } from 'effect';
import type { Scope } from 'effect';
import { KeyValueStore } from 'effect/persistence';

export type ClientOptions = {
  readonly url: string;
  readonly connectionReady: Effect.Effect<void>;
  readonly stamps?: Stamps;
  readonly headers?: Readonly<globalThis.Record<string, string>>;
};

/**
 * One scope owns the reactive live-stream sync store, warm `KeyValueStore`
 * read cache, Effect RPC WebSocket transport, reports and session termination.
 */
export function acquireClient(
  contracts: ReadonlyArray<Contract>,
  commands: ReadonlyArray<Replayable>,
  options: ClientOptions,
): Effect.Effect<
  {
    readonly pool: ReturnType<typeof createPool>;
    readonly reports: ReturnType<typeof createReportLog>;
    readonly session: {
      readonly ended: Effect.Effect<'ended'>;
      readonly finish: (reason: 'ended') => Effect.Effect<void>;
    };
  },
  never,
  KeyValueStore.KeyValueStore | Scope.Scope
> {
  return Effect.gen(function* () {
    const reports = createReportLog();
    const { digest } = manifestOf(contracts);
    const pool = createPool(commands, contracts, {
      stamps: options.stamps,
      report: reports.append,
    });
    yield* hydrateCache(pool, digest);
    const kvs = yield* KeyValueStore.KeyValueStore;
    yield* watchCache(pool, digest);

    const ended = yield* Deferred.make<'ended'>();
    const onSessionEnded = () => {
      Deferred.doneUnsafe(ended, Effect.succeed('ended' as const));
    };

    yield* options.connectionReady.pipe(
      Effect.andThen(
        connect(pool, {
          url: options.url,
          onSessionEnded,
          contracts,
          ...(options.headers ? { headers: options.headers } : {}),
        }),
      ),
      Effect.forkScoped,
    );

    return {
      pool,
      reports,
      session: {
        ended: Deferred.await(ended),
        finish: () =>
          Effect.sync(() => {
            pool.clear();
          }).pipe(
            Effect.andThen(
              clearCache().pipe(Effect.provideService(KeyValueStore.KeyValueStore, kvs)),
            ),
          ),
      },
    };
  });
}

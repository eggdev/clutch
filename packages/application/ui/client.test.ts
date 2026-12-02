import { expect, test } from 'bun:test';

import { ClientApplication, clientLifetime } from '@repo/application/ui/client';
import { createPool } from '@repo/sync/runtime/pool';
import { ClientSync } from '@repo/sync/ui/client';
import { createReportLog, ReportLog } from '@repo/sync/ui/report-log';
import { Effect, Layer } from 'effect';
import { KeyValueStore } from 'effect/persistence';

const pool = () => createPool([], { records: [], commands: [] });

test('client application builds cleanly over KeyValueStore and exposes sync and reports', async () => {
  const layer = ClientApplication.layer([], {
    url: 'ws://127.0.0.1:1',
    connectionReady: Effect.never,
  }).pipe(Layer.provide(KeyValueStore.layerMemory));
  const built = await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const client = yield* ClientApplication;
        const sync = yield* ClientSync;
        const reports = yield* ReportLog;
        return {
          samePool: client.pool === sync,
          sameReports: client.reports === reports,
        };
      }).pipe(Effect.provide(layer)),
    ),
  );
  expect(built).toEqual({ samePool: true, sameReports: true });
});

test('session termination unmounts views before clearing and disposing resources', async () => {
  const events: Array<string> = [];
  const model = pool();
  const reports = createReportLog();
  const application = Layer.effect(
    ClientApplication,
    Effect.acquireRelease(
      Effect.succeed({
        pool: model,
        reports,
        session: {
          ended: Effect.succeed('ended' as const),
          finish: () =>
            Effect.sync(() => {
              events.push('clear');
            }),
        },
      }),
      () =>
        Effect.sync(() => {
          events.push('dispose');
        }),
    ),
  ).pipe(Layer.merge(Layer.mergeAll(ClientSync.layer(model), ReportLog.layer(reports))));
  const result = await Effect.runPromise(
    clientLifetime(
      application,
      Effect.acquireRelease(
        Effect.sync(() => {
          events.push('mount');
        }),
        () =>
          Effect.sync(() => {
            events.push('unmount');
          }),
      ).pipe(Effect.andThen(Effect.never)),
      (_, retry) =>
        Effect.sync(() => {
          events.push('retry');
          retry();
        }),
    ),
  );
  expect(result).toBe('ended');
  expect(events).toEqual(['mount', 'unmount', 'clear', 'dispose']);
});

test('startup retry closes each failed scope before showing retry UI', async () => {
  const events: Array<string> = [];
  let attempts = 0;
  const model = pool();
  const reports = createReportLog();
  const application = Layer.effect(
    ClientApplication,
    Effect.gen(function* () {
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          events.push('close');
        }),
      );
      events.push('open');
      if (++attempts === 1) {
        return yield* Effect.fail(new Error('opening failed'));
      }
      return {
        pool: model,
        reports,
        session: { ended: Effect.succeed('ended' as const), finish: () => Effect.void },
      };
    }),
  ).pipe(Layer.merge(Layer.mergeAll(ClientSync.layer(model), ReportLog.layer(reports))));
  expect(
    await Effect.runPromise(
      clientLifetime(application, Effect.never, (_, retry) =>
        Effect.sync(() => {
          events.push('retry');
          retry();
        }),
      ),
    ),
  ).toBe('ended');
  expect(events).toEqual(['open', 'close', 'retry', 'open', 'close']);
});

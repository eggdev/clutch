import { expect, test } from 'bun:test';

import { ClientApplication, clientLifetime } from '@repo/application/ui/client';
import { PoolLoadError } from '@repo/sync/runtime/boot';
import { createPool } from '@repo/sync/runtime/pool';
import { memoryLocalDatabase } from '@repo/sync/testing/local-database';
import { LocalDatabaseError } from '@repo/sync/types/client-database-error';
import { ClientSync } from '@repo/sync/ui/client';
import { ClientDatabase } from '@repo/sync/ui/client-database';
import { createReportLog, ReportLog } from '@repo/sync/ui/report-log';
import { Effect, Layer } from 'effect';

const pool = () => createPool([], { records: [], commands: [] });

test('a failed pool read releases acquired storage and preserves its pending data', async () => {
  const events: Array<string> = [];
  const database = memoryLocalDatabase();
  const layer = ClientApplication.layer([], {
    url: 'ws://127.0.0.1:1',
    connectionReady: Effect.never,
  }).pipe(
    Layer.provide(
      ClientDatabase.layer(
        Effect.succeed({
          ...database,
          read: () => Promise.reject(new Error('read unavailable')),
          close: () => {
            events.push('close');
            return Promise.resolve();
          },
          clear: () => {
            events.push('clear');
            return Promise.resolve();
          },
        }),
      ),
    ),
  );
  const result = await Effect.runPromise(Effect.scoped(Layer.build(layer)).pipe(Effect.result));
  expect(result._tag).toBe('Failure');
  if (result._tag === 'Failure') {
    expect(result.failure).toBeInstanceOf(PoolLoadError);
  }
  expect(events).toEqual(['close']);
});

test('clearing retries with writable views unmounted and disposes before returning', async () => {
  const events: Array<string> = [];
  let attempts = 0;
  const model = pool();
  const reports = createReportLog();
  const application = Layer.effect(
    ClientApplication,
    Effect.acquireRelease(
      Effect.succeed({
        pool: Object.assign(model, { stop: Effect.void }),
        reports,
        session: {
          ended: Effect.succeed('ended' as const),
          finish: () =>
            Effect.suspend(() => {
              events.push('clear');
              return ++attempts === 1
                ? Effect.fail(new LocalDatabaseError({ operation: 'clear', cause: 'unavailable' }))
                : Effect.void;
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
  expect(events).toEqual(['mount', 'unmount', 'clear', 'retry', 'clear', 'dispose']);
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
        pool: Object.assign(model, { stop: Effect.void }),
        reports,
        session: { ended: Effect.succeed('lost' as const), finish: () => Effect.void },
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
  ).toBe('lost');
  expect(events).toEqual(['open', 'close', 'retry', 'open', 'close']);
});

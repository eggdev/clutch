import { expect, test } from 'bun:test';

import { localChange } from '@repo/sync/contract/command';
import { defineContract } from '@repo/sync/contract/define';
import { loadPool } from '@repo/sync/runtime/boot';
import { clientSession } from '@repo/sync/runtime/client-session';
import { memoryLocalDatabase } from '@repo/sync/testing/local-database';
import { testCommand, testModel, testStamps } from '@repo/sync/testing/pool-state';
import { Effect } from 'effect';

const card = testModel('Card', { id: 'string', title: 'string' });
const rename = testCommand('cards/rename', { id: 'string', title: 'string' }, 'local');
const change = localChange(rename, (draft, input) => {
  draft.put(card, input);
});
const contracts = [defineContract('cards', { records: [card], commands: [rename], loads: [] })];

test('closing a client session scope cancels connection readiness and persistence before returning', async () => {
  const database = memoryLocalDatabase();
  const events: Array<string> = [];
  const stoppedPool = await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const pool = yield* loadPool(database, [change], contracts, testStamps());
        yield* clientSession(database, pool, {
          url: 'ws://127.0.0.1:1',
          contracts,
          connectionReady: Effect.acquireRelease(
            Effect.sync(() => {
              events.push('ready');
            }),
            () =>
              Effect.sync(() => {
                events.push('cancel');
              }),
          ).pipe(Effect.andThen(Effect.never), Effect.scoped),
        });
        yield* Effect.yieldNow;
        return pool;
      }),
    ),
  );
  expect(events).toEqual(['ready', 'cancel']);
  const writes = database.writes();
  stoppedPool.run(rename, { id: 'c1', title: 'After disposal' });
  expect(stoppedPool.get(card, 'c1')?.title).toBe('After disposal');
  expect(database.writes()).toBe(writes);
});

test('a lost database keeps the queue immediately and again after stopping the real session', async () => {
  const memory = memoryLocalDatabase();
  let notify: (() => void) | undefined;
  const copies: Array<ReadonlyArray<unknown>> = [];
  const database = {
    ...memory,
    onLost: (listener: () => void) => {
      notify = listener;
      return () => {
        notify = undefined;
      };
    },
    keep: (rows: Parameters<typeof memory.keep>[0]) => {
      copies.push(rows.map((row) => row.input));
    },
  };
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const pool = yield* loadPool(database, [change], contracts, testStamps());
        const session = yield* clientSession(database, pool, {
          url: 'ws://127.0.0.1:1',
          contracts,
          connectionReady: Effect.never,
        });
        pool.run(rename, { id: 'first', title: 'Before loss' });
        notify?.();
        pool.run(rename, { id: 'late', title: 'Before unmount completes' });
        const reason = yield* session.ended;
        expect(reason).toBe('lost');
        yield* session.finish(reason);
      }),
    ),
  );
  expect(copies.map((rows) => rows.length)).toEqual([1, 2]);
  expect(notify).toBeUndefined();
});

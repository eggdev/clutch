import { expect, test } from 'bun:test';

import { SyncRpcs, transactionsPerPush } from '@repo/sync/types/protocol';
import type { SyncMessage } from '@repo/sync/types/protocol';
import { Effect, Exit, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';

import { socketClient, syncUrl, testServer } from '@/test/socket';

/** `count` create-space transactions, with space IDs that start with `prefix`. */
const creates = (prefix: string, count: number) =>
  globalThis.Array.from({ length: count }, (_, index) => ({
    id: `t-${prefix}${index}`,
    command: 'access/create-space',
    input: { id: `${prefix}${index}`, name: `${prefix}${index}`, at: '2026-10-28T12:00:00.000Z' },
  }));

/** The IDs of the spaces in the snapshot of a `Groups` message. */
const spaceIds = (message: SyncMessage | undefined) =>
  message?._tag === 'Groups'
    ? message.backfill.flatMap((delta) =>
        delta.changes.filter((change) => change.model === 'Space').map((change) => change.id),
      )
    : [];

test('the server refuses a push of more transactions than a client sends, and applies none of them', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const url = yield* syncUrl;
      return yield* Effect.gen(function* () {
        const rpc = yield* RpcClient.make(SyncRpcs);
        const tooMany = yield* Effect.exit(
          rpc.Push({ transactions: creates('over-', transactionsPerPush + 1) }),
        );
        const fits = yield* rpc.Push({ transactions: creates('fit-', transactionsPerPush) });
        const [opening] = yield* rpc
          .Pull({ lastSyncId: 0, groups: ['space:general'] })
          .pipe(Stream.take(1), Stream.runCollect);
        return { tooMany, fits, spaces: spaceIds(opening) };
      }).pipe(Effect.scoped, Effect.provide(socketClient(url)));
    }).pipe(Effect.provide(testServer)),
  );
  expect(Exit.isFailure(result.tooMany)).toBe(true);
  expect(result.spaces.filter((id) => id.startsWith('over-'))).toEqual([]);
  // A push of the most that a client sends applies each of its transactions.
  expect(result.fits.map((outcome) => outcome.status)).toEqual(
    globalThis.Array.from({ length: transactionsPerPush }, () => 'accepted'),
  );
  expect(result.spaces.filter((id) => id.startsWith('fit-'))).toHaveLength(transactionsPerPush);
}, 30_000);

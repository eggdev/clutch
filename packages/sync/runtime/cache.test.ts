import { expect, test } from 'bun:test';

import { localChange } from '@repo/sync/contract/command';
import { clearCache, hydrateCache, writeCache } from '@repo/sync/runtime/cache';
import { createPool } from '@repo/sync/runtime/pool';
import { poolState, testCommand, testModel, testStamps } from '@repo/sync/testing/pool-state';
import { syncCacheKey } from '@repo/sync/types/records';
import { Effect } from 'effect';
import { KeyValueStore } from 'effect/persistence';

const card = testModel('Card', { id: 'string', title: 'string' });
const rename = testCommand('cards/rename', { id: 'string', title: 'string' }, 'local');
const renameLocal = localChange(rename, (draft, input) => {
  const current = draft.get(card, input.id);
  if (current) {
    draft.put(card, { ...current, title: input.title });
  }
});
const declared = { records: [card], commands: [rename] };

test('KeyValueStore hydrates confirmed records for the same contract digest and drops prior pending writes', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const first = createPool([renameLocal], declared, { stamps: testStamps() });
      first.load(poolState({ lastSyncId: 4, tables: { Card: [{ id: 'a', title: 'Confirmed' }] } }));
      first.run(rename, { id: 'a', title: 'Optimistic' });
      yield* writeCache(first, 'digest-v1');

      const warm = createPool([renameLocal], declared, { stamps: testStamps() });
      yield* hydrateCache(warm, 'digest-v1');

      const mismatch = createPool([renameLocal], declared, { stamps: testStamps() });
      yield* hydrateCache(mismatch, 'digest-v2');

      yield* clearCache();
      const kvs = yield* KeyValueStore.KeyValueStore;
      const afterClear = yield* kvs.get(syncCacheKey);

      return {
        warmTitle: warm.get(card, 'a')?.title,
        warmSyncId: warm.lastSyncId(),
        warmPending: warm.unsent().length,
        mismatchTitle: mismatch.get(card, 'a')?.title,
        afterClear,
      };
    }).pipe(Effect.provide(KeyValueStore.layerMemory)),
  );

  expect(result).toEqual({
    warmTitle: 'Confirmed',
    warmSyncId: 4,
    warmPending: 0,
    mismatchTitle: undefined,
    afterClear: undefined,
  });
});

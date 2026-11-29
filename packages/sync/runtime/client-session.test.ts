import { expect, test } from 'bun:test';

import { localChange } from '@repo/sync/contract/command';
import { defineContract } from '@repo/sync/contract/define';
import { loadPool } from '@repo/sync/runtime/boot';
import { ClientSession } from '@repo/sync/runtime/client-session';
import { memoryLocalDatabase } from '@repo/sync/testing/local-database';
import { testCommand, testModel, testStamps } from '@repo/sync/testing/pool-state';

test('disposing a client session detaches persistence and database-loss listeners', async () => {
  const card = testModel('Card', { id: 'string', title: 'string' });
  const rename = testCommand('cards/rename', { id: 'string', title: 'string' }, 'local');
  const change = localChange(rename, (draft, input) => {
    draft.put(card, input);
  });
  const contracts = [defineContract('cards', { records: [card], commands: [rename], loads: [] })];
  const database = memoryLocalDatabase();
  const pool = await loadPool(database, [change], contracts, testStamps());
  let restarts = 0;
  const previousFrame = globalThis.requestAnimationFrame;
  const frames: Array<FrameRequestCallback> = [];
  globalThis.requestAnimationFrame = (frame) => frames.push(frame);
  try {
    const session = new ClientSession(
      database,
      pool,
      { url: 'ws://127.0.0.1:1', contracts },
      () => {
        restarts++;
      },
    );
    await session.dispose();
    const writes = database.writes();
    pool.run(rename, { id: 'c1', title: 'After disposal' });
    expect(pool.get(card, 'c1')?.title).toBe('After disposal');
    expect(database.writes()).toBe(writes);
    await database.clear();
    expect(restarts).toBe(0);
    expect(frames).toHaveLength(1);
  } finally {
    globalThis.requestAnimationFrame = previousFrame;
  }
});

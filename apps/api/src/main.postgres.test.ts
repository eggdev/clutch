import { afterEach, expect, test } from 'bun:test';

import { describeOnPostgres, freshDatabase } from '@repo/sync/testing/postgres';
import { Effect } from 'effect';

import { listening, removeFolders, start, visitorView } from '@/test/spawn';

afterEach(removeFolders);

describeOnPostgres('the API in production public mode', (serverUrl) => {
  test('it starts with no Live Actors Layer, serves a visitor, and refuses each tenant-scoped call', async () => {
    const view = await Effect.runPromise(
      Effect.gen(function* () {
        const urlOf = yield* freshDatabase(serverUrl);
        // No APP_ENV, so it runs as production.
        const { child, port } = start({
          DATABASE_URL: urlOf('api'),
          APP_ACCESS: 'public',
        });
        return yield* Effect.promise(async () => {
          try {
            await listening(child, port);
            return await visitorView(port);
          } finally {
            child.kill();
            await child.exited;
          }
        });
      }).pipe(Effect.scoped),
    );
    expect(view).toEqual({ health: 200, access: 'public', socket: 4401, tool: 401, added: false });
  }, 30_000);
});

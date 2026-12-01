import { expect, test } from 'bun:test';

import { Effect } from 'effect';
import { HttpServer } from 'effect/http';

import { testServer } from '@/test/socket';

test('GET /health returns 200', async () => {
  const status = await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.promise(async () => {
        const response = await fetch(new URL('/health', origin));
        await response.text();
        return response.status;
      }),
    ).pipe(Effect.provide(testServer)),
  );
  expect(status).toBe(200);
});

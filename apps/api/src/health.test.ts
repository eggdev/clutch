import { expect, test } from 'bun:test';

import { Effect } from 'effect';
import { HttpServer } from 'effect/http';

import { testServer } from '@/test/socket';

test('GET /health returns 200 and the access mode of the Actors Layer', async () => {
  const status = await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.promise(async () => {
        const response = await fetch(new URL('/health', origin));
        return { status: response.status, body: await response.json() };
      }),
    ).pipe(Effect.provide(testServer)),
  );
  expect(status).toEqual({ status: 200, body: { status: 'ok', access: 'sign-in' } });
});

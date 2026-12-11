import { expect, test } from 'bun:test';

import { devTailnetHost, originAllowed } from '@repo/sync/config/origins';
import { ConfigProvider, Effect, Option } from 'effect';

test('with no SYNC_ORIGINS, only loopback origins may open the socket', () => {
  const none = Option.none<ReadonlyArray<string>>();
  expect(originAllowed('http://localhost:5173', none)).toBe(true);
  expect(originAllowed('http://clutch.localhost:1355', none)).toBe(true);
  expect(originAllowed('http://127.0.0.1:4000', none)).toBe(true);
  expect(originAllowed('https://evil.example', none)).toBe(false);
  expect(originAllowed('http://localhost.evil.example', none)).toBe(false);
  expect(originAllowed('not a url', none)).toBe(false);
});

test('with SYNC_ORIGINS, only the listed origins may open the socket', () => {
  const listed = Option.some(['https://app.example.com']);
  expect(originAllowed('https://app.example.com', listed)).toBe(true);
  expect(originAllowed('http://localhost:5173', listed)).toBe(false);
  expect(originAllowed('https://app.example.com.evil.example', listed)).toBe(false);
});

test('a request with no origin is not from a page, so it passes', () => {
  expect(originAllowed(undefined, Option.none())).toBe(true);
  expect(originAllowed(undefined, Option.some(['https://app.example.com']))).toBe(true);
});

const from = (env: globalThis.Record<string, string>) =>
  Effect.runPromise(
    devTailnetHost.pipe(Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnv({ env })))),
  );

test('development accepts only its own tailnet HTTPS origin at any port', async () => {
  const input = { DEV_TAILNET_HOST: 'My-Machine.example.ts.net.' };
  const host = await from({ ...input, APP_ENV: 'development' });
  expect(host).toBe('my-machine.example.ts.net');
  const allowed = Option.some(['https://clutch.localhost:1355']);
  for (const suffix of ['', ':8443', ':65000']) {
    expect(originAllowed(`https://${host}${suffix}`, allowed, host)).toBe(true);
  }
  for (const origin of [
    'http://my-machine.example.ts.net',
    'https://other.example.ts.net',
    'https://my-machine.example.ts.net.other.example',
    'https://my-machine.example.ts.net:8443/path',
  ]) {
    expect(originAllowed(origin, allowed, host)).toBe(false);
  }
  expect(await from(input)).toBeUndefined();
  expect(await from({ ...input, APP_ENV: 'production' })).toBeUndefined();
  expect(
    await from({ APP_ENV: 'development', DEV_TAILNET_HOST: '*.example.ts.net' }),
  ).toBeUndefined();
});

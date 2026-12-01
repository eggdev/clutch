import { afterEach, expect, test } from 'bun:test';
import path from 'node:path';

import { apiFolder, listening, refusal, removeFolders, start, visitorView } from '@/test/spawn';

afterEach(removeFolders);

test('without APP_ENV the API is production, so it refuses to start without DATABASE_URL', async () => {
  const { code, output } = await refusal({});
  expect(code).not.toBe(0);
  expect(output).toContain('ProductionSetupMissing');
  expect(output).toContain('production needs DATABASE_URL');
}, 20_000);

test('production refuses to start without the Live Actors Layer or public mode, so it never runs ActorsDev', async () => {
  // Nothing listens on port 1. The refusal comes before the API connects.
  const database = { DATABASE_URL: 'postgres://127.0.0.1:1/none' };
  for (const variables of [
    { APP_ENV: 'production' },
    {},
    // A misspelled name leaves APP_ENV unset, and NODE_ENV selects nothing.
    { APP_EN: 'production', NODE_ENV: 'production' },
    // Only the exact APP_ACCESS=public selects public mode.
    { APP_ACCESS: 'sign-in' },
    { APP_ACESS: 'public' },
  ]) {
    const { code, output } = await refusal({ ...database, ...variables });
    expect(code).not.toBe(0);
    expect(output).toContain('ProductionSetupMissing');
    expect(output).toContain('production needs the Live Actors Layer');
  }
}, 40_000);

test('an unknown APP_ENV refuses to start', async () => {
  const { code, output } = await refusal({ APP_ENV: 'prod' });
  expect(code).not.toBe(0);
  expect(output).toContain('APP_ENV');
}, 20_000);

test('an unknown APP_ACCESS refuses to start', async () => {
  const { code, output } = await refusal({
    APP_ENV: 'development',
    APP_ACCESS: 'open',
  });
  expect(code).not.toBe(0);
  expect(output).toContain('APP_ACCESS');
}, 20_000);

test('public mode serves a visitor, and refuses each tenant-scoped load, command and tool call', async () => {
  // Development, so it runs on PGlite. main.postgres.test.ts proves production public mode.
  for (const [variables, expected] of [
    // The control: the development actors let the same requests through.
    [
      { APP_ENV: 'development' },
      { health: 200, access: 'sign-in', socket: 'open', tool: 200, added: true },
    ],
    [
      { APP_ENV: 'development', APP_ACCESS: 'public' },
      { health: 200, access: 'public', socket: 4401, tool: 401, added: false },
    ],
  ] as const) {
    const { child, port } = start(variables);
    try {
      await listening(child, port);
      expect(await visitorView(port)).toEqual(expected);
    } finally {
      child.kill();
      await child.exited;
    }
  }
}, 30_000);

test('the dev target starts development on PGlite, which answers GET /health', async () => {
  // tools/dev.ts runs the `dev` target's command, split on whitespace, with no shell.
  const manifest = await Bun.file(path.join(apiFolder, 'package.json')).json();
  const command: string = manifest.nx.targets.dev.options.command;
  const { child, port } = start({}, command.split(/\s+/u));
  try {
    await listening(child, port);
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    expect(response.status).toBe(200);
  } finally {
    child.kill();
    await child.exited;
  }
}, 20_000);

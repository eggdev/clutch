import { afterEach, expect, test } from 'bun:test';
import path from 'node:path';

import { generalSpaceId } from '@repo/access/contract/access';

import {
  apiFolder,
  callTool,
  listening,
  probeCommand,
  refusal,
  removeFolders,
  start,
  visitThenRead,
  whileRunning,
} from '@/test/spawn';

afterEach(removeFolders);

function cookieFromResponse(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0] ?? '')
    .filter((entry) => entry.length > 0)
    .join('; ');
}

test('without APP_ENV or with misspelled env vars the API starts in production on SQLite and refuses spoofed dev headers', async () => {
  for (const env of [
    {},
    { APP_EN: 'development', NODE_ENV: 'development' },
    { APP_ACESS: 'public' },
    { APP_ACCESS: 'sign-in' },
  ]) {
    expect(await visitThenRead(env)).toEqual({
      health: 200,
      access: 'sign-in',
      socket: 4401,
      tool: 401,
      added: false,
    });
  }
}, 60_000);

test('production BetterAuth supports sign-up, authenticated sync and tools, sign-out socket close, and sign-in', async () => {
  const started = start({ APP_ENV: 'production' }, probeCommand);
  await whileRunning(started, async (port) => {
    const origin = `http://127.0.0.1:${port}`;
    const signUp = await fetch(`${origin}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({
        name: 'Ada Lovelace',
        email: 'ada@clutch.test',
        password: 'correct-horse-battery-staple',
      }),
    });
    expect(signUp.status).toBe(200);
    const cookie = cookieFromResponse(signUp);
    expect(cookie).toContain('better-auth.session_token=');

    const toolCall = await callTool(
      port,
      'probe_add_item',
      { id: 'auth-item', spaceId: generalSpaceId, title: 'Signed-in item' },
      { cookie },
    );
    expect(toolCall.status).toBe(200);

    const socket = new WebSocket(`ws://127.0.0.1:${port}/sync`, { headers: { cookie } });
    const opened = await new Promise<string>((resolve) => {
      socket.addEventListener('open', () => resolve('open'));
      socket.addEventListener('close', (event) => resolve(`closed:${event.code}`));
    });
    expect(opened).toBe('open');

    const closeCode = new Promise<number>((resolve) => {
      socket.addEventListener('close', (event) => resolve(event.code));
    });
    const signOut = await fetch(`${origin}/api/auth/sign-out`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, cookie },
      body: '{}',
    });
    expect(signOut.status).toBe(200);
    expect(await closeCode).toBe(4401);

    const afterSignOut = await callTool(
      port,
      'probe_add_item',
      { id: 'revoked-item', spaceId: generalSpaceId, title: 'Should fail' },
      { cookie },
    );
    expect(afterSignOut.status).toBe(401);

    const signIn = await fetch(`${origin}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({
        email: 'ada@clutch.test',
        password: 'correct-horse-battery-staple',
      }),
    });
    expect(signIn.status).toBe(200);
    const freshCookie = cookieFromResponse(signIn);
    const afterSignIn = await callTool(
      port,
      'probe_items_of_space_get',
      { id: generalSpaceId, record: 'auth-item' },
      { cookie: freshCookie },
    );
    expect(afterSignIn.status).toBe(200);
  });
}, 30_000);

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
  // Control: the development actor's tool call writes the item.
  expect(await visitThenRead({ APP_ENV: 'development' })).toEqual({
    health: 200,
    access: 'sign-in',
    socket: 'open',
    tool: 200,
    added: true,
  });
  // Production public mode: visitor gets 401 and writes nothing.
  expect(await visitThenRead({ APP_ENV: 'production', APP_ACCESS: 'public' })).toEqual({
    health: 200,
    access: 'public',
    socket: 4401,
    tool: 401,
    added: false,
  });
}, 60_000);

test('the dev target starts development on SQLite, which answers GET /health', async () => {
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

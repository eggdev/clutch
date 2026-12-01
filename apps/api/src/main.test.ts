import { afterEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const api = path.join(import.meta.dir, '..');
const folders: Array<string> = [];

afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

/** A free local port: the OS picks one, and the server that held it stops. */
function freePort() {
  const server = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = server;
  void server.stop(true);
  return port;
}

/**
 * Starts the API with `command`, in the API's folder, with only these API
 * variables, over a PGlite folder of its own.
 */
function start(variables: Record<string, string>, command = ['bun', 'src/main.ts']) {
  const folder = mkdtempSync(path.join(tmpdir(), 'clutch-main-'));
  folders.push(folder);
  const env: Record<string, string | undefined> = { ...process.env };
  delete env['APP_ENV'];
  delete env['DATABASE_URL'];
  const port = freePort();
  const child = Bun.spawn(command, {
    cwd: api,
    env: { ...env, PORT: String(port), PGLITE_DIR: path.join(folder, 'pglite'), ...variables },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return { child, port };
}

/** The exit code and output of a start that must fail. */
async function refusal(variables: Record<string, string>) {
  const { child } = start(variables);
  const [code, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { code, output: stdout + stderr };
}

test('without APP_ENV the API is production, so it refuses to start without DATABASE_URL', async () => {
  const { code, output } = await refusal({});
  expect(code).not.toBe(0);
  expect(output).toContain('ProductionSetupMissing');
  expect(output).toContain('production needs DATABASE_URL');
}, 20_000);

test('production refuses to start without the Live Actors Layer, so it never runs ActorsDev', async () => {
  // Nothing listens on port 1. The refusal comes before the API connects.
  const database = { DATABASE_URL: 'postgres://127.0.0.1:1/none' };
  for (const variables of [
    { APP_ENV: 'production' },
    {},
    // A misspelled name leaves APP_ENV unset, and NODE_ENV selects nothing.
    { APP_EN: 'production', NODE_ENV: 'production' },
  ]) {
    const { code, output } = await refusal({ ...database, ...variables });
    expect(code).not.toBe(0);
    expect(output).toContain('ProductionSetupMissing');
    expect(output).toContain('production needs the Live Actors Layer');
  }
}, 30_000);

test('an unknown APP_ENV refuses to start', async () => {
  const { code, output } = await refusal({ APP_ENV: 'prod' });
  expect(code).not.toBe(0);
  expect(output).toContain('APP_ENV');
}, 20_000);

test('the dev target starts development on PGlite, which answers GET /health', async () => {
  // tools/dev.ts runs the `dev` target's command, split on whitespace, with no shell.
  const manifest = await Bun.file(path.join(api, 'package.json')).json();
  const command: string = manifest.nx.targets.dev.options.command;
  const { child, port } = start({}, command.split(/\s+/u));
  try {
    // The server logs its URL once it listens.
    let output = '';
    const decoder = new TextDecoder();
    for await (const chunk of child.stdout) {
      output += decoder.decode(chunk);
      if (output.includes(`Listening on http://[::]:${port}`)) {
        break;
      }
    }
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    expect(response.status).toBe(200);
  } finally {
    child.kill();
    await child.exited;
  }
}, 20_000);

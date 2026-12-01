import { afterEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const main = path.join(import.meta.dir, 'main.ts');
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

/** Starts `main.ts` with only these API variables, over a PGlite folder of its own. */
function start(variables: Record<string, string>) {
  const folder = mkdtempSync(path.join(tmpdir(), 'clutch-main-'));
  folders.push(folder);
  const env: Record<string, string | undefined> = { ...process.env };
  delete env['APP_ENV'];
  delete env['DATABASE_URL'];
  const port = freePort();
  const child = Bun.spawn(['bun', main], {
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

test('production without DATABASE_URL refuses to start and names it', async () => {
  const { code, output } = await refusal({ APP_ENV: 'production' });
  expect(code).not.toBe(0);
  expect(output).toContain('ProductionSetupMissing');
  expect(output).toContain('APP_ENV=production needs DATABASE_URL');
}, 20_000);

test('production refuses to start without the Live Actors Layer, so it never runs ActorsDev', async () => {
  // Nothing listens on port 1. The refusal comes before the API connects.
  const { code, output } = await refusal({
    APP_ENV: 'production',
    DATABASE_URL: 'postgres://127.0.0.1:1/none',
  });
  expect(code).not.toBe(0);
  expect(output).toContain('ProductionSetupMissing');
  expect(output).toContain('needs the Live Actors Layer');
}, 20_000);

test('an unknown APP_ENV refuses to start', async () => {
  const { code, output } = await refusal({ APP_ENV: 'prod' });
  expect(code).not.toBe(0);
  expect(output).toContain('APP_ENV');
}, 20_000);

test('development starts on PGlite and answers GET /health', async () => {
  const { child, port } = start({});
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

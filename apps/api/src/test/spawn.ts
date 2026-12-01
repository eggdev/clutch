import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { generalSpaceId } from '@repo/access/contract/access';

/** The API's folder, where its commands run. */
export const apiFolder = path.join(import.meta.dir, '..', '..');

const folders: Array<string> = [];

/** Deletes the data folders of each API that `start` started. A test file runs it after each test. */
export function removeFolders() {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** A free local port: the OS picks one, and the server that held it stops. */
function freePort() {
  const server = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = server;
  void server.stop(true);
  if (port === undefined) {
    throw new Error('The OS gave no free port.');
  }
  return port;
}

/**
 * Starts the real API with `command`, in the API's folder, with only these
 * API variables, over a PGlite folder of its own.
 */
export function start(variables: Record<string, string>, command = ['bun', 'src/main.ts']) {
  const folder = mkdtempSync(path.join(tmpdir(), 'clutch-main-'));
  folders.push(folder);
  // The API reads only the variables that the test names.
  const { APP_ENV: _env, APP_ACCESS: _access, DATABASE_URL: _url, ...env } = process.env;
  const port = freePort();
  const child = Bun.spawn(command, {
    cwd: apiFolder,
    env: {
      ...env,
      PORT: String(port),
      PGLITE_DIR: path.join(folder, 'pglite'),
      ...variables,
    },
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return { child, port };
}

/** The exit code and output of a start that must fail. */
export async function refusal(variables: Record<string, string>) {
  const { child } = start(variables);
  const [code, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { code, output: stdout + stderr };
}

/** Waits until the API logs that it listens on `port`, which it does once it started. */
export async function listening(child: ReturnType<typeof start>['child'], port: number) {
  let output = '';
  const decoder = new TextDecoder();
  for await (const chunk of child.stdout) {
    output += decoder.decode(chunk);
    if (output.includes(`Listening on http://[::]:${port}`)) {
      return;
    }
  }
  throw new Error(
    `The API stopped before it listened:\n${output}${await new Response(child.stderr).text()}`,
  );
}

/**
 * What a visitor meets on the API at `port`: the status of `GET /health` and
 * the access mode that it reports, the close code of the sync socket (or
 * `open` when it stays open for 2 seconds), and the status of an MCP call to
 * add a note and whether it added one. Each request claims the development
 * actor in its headers, so a Layer that trusted them would let it through.
 */
export async function visitorView(port: number) {
  const claim = {
    'x-dev-user-id': 'user-dev',
    'x-dev-organization-id': 'org-dev',
  };
  const health = await fetch(`http://127.0.0.1:${port}/health`);
  const reported: { access?: string } = JSON.parse(await health.text());
  const socket = new WebSocket(`ws://127.0.0.1:${port}/sync`, {
    headers: claim,
  });
  const closed = await Promise.race([
    new Promise<number>((resolve) => {
      socket.addEventListener('close', (event) => resolve(event.code));
    }),
    Bun.sleep(2000).then(() => 'open' as const),
  ]);
  socket.close();
  const call = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'POST',
    headers: { ...claim, 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'notes_create',
        arguments: { spaceId: generalSpaceId, title: 'A note' },
      },
    }),
  });
  const answer: { result?: { isError?: boolean } } = JSON.parse(call.ok ? await call.text() : '{}');
  const added = answer.result?.isError === false;
  return {
    health: health.status,
    access: reported.access,
    socket: closed,
    tool: call.status,
    added,
  };
}

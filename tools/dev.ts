import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

import { isServerApp } from '@tools/apps';
import {
  acquireLock,
  sweepRuns,
  stopRun,
  readRunRecord,
  saveRunRecord,
  writeRunRecord,
  finishRun,
} from '@tools/dev-run';
import { prepareTailnet, startTailnet } from '@tools/dev-tailnet';
import type { Tailnet } from '@tools/dev-tailnet';
import { devicePortOf, deviceUrl } from '@tools/native/build-machine';

/**
 * The one way to start the dev servers: `mise exec -- bun run dev`. Each app
 * with an Nx `dev` target runs through portless, at a stable name such as
 * `http://<project>.localhost:1355`. A server that already answers is used
 * again, and only a missing one starts. A lock file stops two runs from
 * starting the same server. `--check` prints the state and exits 1 when a
 * server is down. `--stop` stops the servers that a run in this checkout
 * started, and no others. See docs/contributing/setup/local-development.md.
 */

export type DevApp = {
  readonly folder: string;
  readonly name: string;
  readonly command: ReadonlyArray<string>;
  readonly health: string;
};

/** Plain HTTP on port 1355 needs no sudo and no trusted certificate. */
export const portlessDefaults = { PORTLESS_PORT: '1355', PORTLESS_HTTPS: '0' };

/** Reads `--only <folder,...>` when present, or null to select every dev app. */
export function onlyFolders(argv: ReadonlyArray<string>): ReadonlySet<string> | null {
  const index = argv.indexOf('--only');
  const raw = index === -1 ? undefined : argv[index + 1];
  if (!raw) {
    return null;
  }
  const entries = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return entries.length > 0 ? new Set(entries) : null;
}

/**
 * The apps under `apps/` with an Nx `dev` target. The `web` app gets the bare
 * project name. Any other app gets `<app>.<project>`. A server app, tagged
 * `platform:server`, answers `/health`. Any other app answers `/`.
 */
export function devApps(root: string, only: ReadonlySet<string> | null = null): Array<DevApp> {
  const project = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf-8')).name;
  const apps = path.join(root, 'apps');
  if (!existsSync(apps)) {
    return [];
  }
  return readdirSync(apps, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const file = path.join(apps, entry.name, 'package.json');
      if (!existsSync(file)) {
        return [];
      }
      const manifest = JSON.parse(readFileSync(file, 'utf-8'));
      const command: string | undefined = manifest.nx?.targets?.dev?.options?.command;
      if (!command) {
        return [];
      }
      const folder = `apps/${entry.name}`;
      if (only && !only.has(folder)) {
        return [];
      }
      const server = isServerApp(manifest);
      return [
        {
          folder,
          name: entry.name === 'web' ? project : `${entry.name}.${project}`,
          command: command.split(/\s+/u),
          health: server ? '/health' : '/',
        },
      ];
    });
}

/**
 * Whether the app at `url` answers its health path. The request goes to the
 * proxy on 127.0.0.1 with the app's host name, so no DNS lookup is needed.
 */
export async function isUp(url: string, health: string): Promise<boolean> {
  const target = new URL(url);
  try {
    const response = await fetch(`${target.protocol}//127.0.0.1:${target.port}${health}`, {
      // A dev server such as Vite answers `/` only for a request that accepts HTML.
      headers: { host: target.host, accept: 'text/html,application/json' },
      signal: AbortSignal.timeout(2000),
    });
    return response.status >= 200 && response.status < 400;
  } catch {
    return false;
  }
}

function pick(env: NodeJS.ProcessEnv, keys: ReadonlyArray<string>): Record<string, string> {
  return Object.fromEntries(keys.flatMap((key) => (env[key] ? [[key, env[key]]] : [])));
}

const portless = (root: string) => path.join(root, 'node_modules/.bin/portless');
const portlessEnv = () => ({
  ...portlessDefaults,
  ...pick(process.env, Object.keys(portlessDefaults)),
});

/** The URL that portless gives a name, with the worktree prefix it adds in a linked worktree. */
export function urlOf(root: string, name: string): string {
  const run = Bun.spawnSync([portless(root), 'get', name], {
    cwd: root,
    env: { ...process.env, ...portlessEnv() },
  });
  const url = run.stdout.toString().trim();
  if (run.exitCode !== 0 || !URL.canParse(url)) {
    throw new Error(`portless get ${name} failed: ${run.stderr.toString().trim()}`);
  }
  return url;
}

async function waitUntilUp(url: string, health: string, child: Bun.Subprocess): Promise<void> {
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    if (child.exitCode !== null) {
      throw new Error(`${url} stopped while it started (exit ${child.exitCode}).`);
    }
    if (await isUp(url, health)) {
      return;
    }
    await Bun.sleep(500);
  }
  throw new Error(`${url} did not answer ${health} within 120 seconds.`);
}

async function configureTailnet(root: string, apps: ReadonlyArray<DevApp>) {
  const previous = readRunRecord(root).tailnet;
  if (!process.argv.includes('--tailnet') || previous) {
    return previous;
  }
  if (!apps.some((app) => app.folder === 'apps/web')) {
    throw new Error('--tailnet needs apps/web.');
  }
  const endpoint = await prepareTailnet(root);
  // Origins are startup configuration, so enabling a preview restarts owned servers.
  await stopRun(root);
  saveRunRecord(root, { ...readRunRecord(root), tailnet: endpoint });
  return endpoint;
}

function startApp(
  root: string,
  app: DevApp,
  apps: ReadonlyArray<DevApp>,
  urls: Map<string, string>,
  endpoint: Tailnet | undefined,
) {
  const urlFor = (folder: string) =>
    urls.get(apps.find((candidate) => candidate.folder === folder)?.name ?? '');
  // Each client app proxies the sync socket to the API, and the API accepts
  // the origin of each client app. The socket of a native app goes to the
  // API directly and carries the origin of the API itself, so the API
  // accepts its own origin too, also at the device port where a pool device
  // reaches it. See docs/contributing/setup/native.md#the-dev-server-link.
  const api = urlFor('apps/api');
  const origins = [
    ...apps.filter((other) => other.health === '/').map((other) => urls.get(other.name)),
    api,
    ...(api ? [deviceUrl(api, devicePortOf())] : []),
    ...(process.env['SYNC_ORIGINS']?.split(',') ?? []),
    ...(endpoint ? [endpoint.url] : []),
  ].join(',');
  const links = pick(
    { DEV_API_URL: urlFor('apps/api'), SYNC_ORIGINS: origins },
    app.folder === 'apps/api' ? ['SYNC_ORIGINS'] : ['DEV_API_URL', 'SYNC_ORIGINS'],
  );
  return Bun.spawn(
    [
      portless(root),
      'run',
      '--name',
      app.name,
      ...(endpoint && app.folder === 'apps/web'
        ? ['--app-port', new URL(endpoint.target).port]
        : []),
      ...app.command,
    ],
    {
      cwd: path.join(root, app.folder),
      env: { ...process.env, ...portlessEnv(), ...links },
      stdout: 'inherit',
      stderr: 'inherit',
    },
  );
}

async function main(root: string, check: boolean): Promise<number> {
  if (process.argv.includes('--stop')) {
    const release = await acquireLock(path.join(root, '.data/dev.lock'));
    try {
      console.log(
        (await stopRun(root))
          ? 'Stopped the dev servers that this checkout started.'
          : 'No dev run in this checkout. Nothing to stop.',
      );
      return 0;
    } finally {
      release();
    }
  }
  // Fail before starting or stopping anything when Tailscale is unavailable.
  if (process.argv.includes('--tailnet') && !Bun.which('tailscale')) {
    throw new Error('tailscale is not installed; install it before using --tailnet.');
  }
  const apps = devApps(root, onlyFolders(process.argv));
  const urls = new Map(apps.map((app) => [app.name, urlOf(root, app.name)]));
  const state = () =>
    Promise.all(
      apps.map(async (app) => ({ app, up: await isUp(urls.get(app.name) ?? '', app.health) })),
    );
  if (check) {
    const now = await state();
    for (const { app, up } of now) {
      console.log(`${up ? 'up  ' : 'down'}  ${urls.get(app.name)}  (${app.folder})`);
    }
    return now.every(({ up }) => up) ? 0 : 1;
  }
  const release = await acquireLock(path.join(root, '.data/dev.lock'));
  let endpoint: Tailnet | undefined;
  try {
    endpoint = await configureTailnet(root, apps);
  } catch (error) {
    release();
    throw error;
  }
  const children: Array<Bun.Subprocess> = [];
  // A stop signal reaches the servers that this run started, also while they start.
  const stop = () => {
    for (const child of children) {
      child.kill('SIGINT');
    }
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    for (const { app, up } of await state()) {
      const url = urls.get(app.name) ?? '';
      if (up) {
        console.log(`reused   ${url}  (${app.folder})`);
        continue;
      }
      const child = startApp(root, app, apps, urls, endpoint);
      children.push(child);
      writeRunRecord(root, children);
      await waitUntilUp(url, app.health, child);
      writeRunRecord(root, children);
      console.log(`started  ${url}  (${app.folder})`);
    }
    if (endpoint) {
      startTailnet(endpoint);
      console.log(`tailnet  ${endpoint.url}`);
    }
  } catch (error) {
    for (const child of children) {
      child.kill();
    }
    await Promise.all(children.map((child) => child.exited));
    // Preserve ownership of servers reused from earlier runs.
    const record = readRunRecord(root);
    saveRunRecord(root, {
      ...record,
      children: record.children.filter((pid) => !children.some((child) => child.pid === pid)),
    });
    if (readRunRecord(root).children.length === 0) {
      await stopRun(root);
    }
    throw error;
  } finally {
    release();
  }
  if (children.length === 0) {
    console.log('Every dev server already runs. Nothing started.');
    return 0;
  }
  const codes = await Promise.all(children.map((child) => child.exited));
  await finishRun(root, children);
  return codes.find((code) => code !== 0) ?? 0;
}

if (import.meta.main) {
  try {
    if (process.argv.includes('--sweep')) {
      for (const removed of sweepRuns(process.cwd())) {
        console.log(`Removed orphaned dev resources of ${removed}.`);
      }
    } else {
      process.exitCode = await main(process.cwd(), process.argv.includes('--check'));
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

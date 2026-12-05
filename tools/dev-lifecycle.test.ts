import { expect, test } from 'bun:test';
import { chmodSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

import { runRecordPath } from '@tools/dev-run';
import { inRepo } from '@tools/testing/in-repo';

const launcher = path.join(import.meta.dirname, 'dev.ts');
const manifest = (name: string, dev = false) =>
  JSON.stringify({
    name,
    nx: { targets: dev ? { dev: { options: { command: 'fixture' } } } : {} },
  });
const proxy = `#!${process.execPath}
const name = process.argv[process.argv.indexOf('--name') + 1];
const ports = JSON.parse(await Bun.file(new URL('../../ports.json', import.meta.url)).text());
if (process.argv[2] === 'get') console.log('http://' + process.argv[3] + '.localhost:' + ports[process.argv[3]]);
else if (process.argv[2] === 'run') {
  const server = Bun.serve({ port: ports[name], fetch: () => new Response('ok') });
  const stop = () => { server.stop(true); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
`;
const tailscale = `#!${process.execPath}
const file = new URL('./serve.json', import.meta.url);
const args = process.argv.slice(2);
const state = await Bun.file(file).json();
if (args[0] === 'status') console.log(JSON.stringify({ Self: { DNSName: 'fixture.ts.net.' } }));
else if (args[1] === 'status') {
  console.log(JSON.stringify(state));
  if (state.replaceAfterRead) {
    state.Web[state.replaceAfterRead.host].Handlers['/'].Proxy = state.replaceAfterRead.target;
    delete state.replaceAfterRead;
    await Bun.write(file, JSON.stringify(state));
  }
}
else {
  const port = args.find(arg => arg.startsWith('--https=')).split('=')[1];
  const key = 'fixture.ts.net:' + port;
  if (args.at(-1) === 'off') { delete state.Web[key]; delete state.TCP[port]; }
  else { state.Web[key] = { Handlers: { '/': { Proxy: args.at(-1) } } }; state.TCP[port] = { HTTPS: true }; }
  await Bun.write(file, JSON.stringify(state));
}
`;

function command(root: string, env: NodeJS.ProcessEnv, ...args: Array<string>) {
  const child = Bun.spawn([process.execPath, launcher, ...args], {
    cwd: root,
    env,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
}

async function fixture(run: (root: string, env: NodeJS.ProcessEnv) => Promise<void>) {
  const servers = [
    Bun.serve({ port: 0, fetch: () => new Response() }),
    Bun.serve({ port: 0, fetch: () => new Response() }),
  ];
  const ports = { acme: servers[0]?.port, 'api.acme': servers[1]?.port };
  for (const server of servers) {
    server.stop(true);
  }
  await inRepo(
    {
      'package.json': manifest('acme'),
      'apps/api/package.json': manifest('api', true),
      'apps/web/package.json': manifest('web', true),
      'ports.json': JSON.stringify(ports),
      'node_modules/.bin/portless': proxy,
      'bin/tailscale': tailscale,
      'bin/serve.json': JSON.stringify({
        Web: { 'fixture.ts.net:443': { Handlers: { '/': { Proxy: 'http://127.0.0.1:9999' } } } },
        TCP: { '443': { HTTPS: true } },
      }),
    },
    async (root) => {
      chmodSync(path.join(root, 'node_modules/.bin/portless'), 0o755);
      chmodSync(path.join(root, 'bin/tailscale'), 0o755);
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        FORCE_COLOR: '0',
        PORTLESS_HTTPS: '0',
        PATH: `${root}/bin:${process.env['PATH']}`,
      };
      delete env['NO_COLOR'];
      try {
        await run(root, env);
      } finally {
        await command(root, env, '--stop');
      }
    },
  );
}

async function ready(root: string, env: NodeJS.ProcessEnv) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const result = await command(root, env, '--check');
    if (result[0] === 0 && !existsSync(path.join(root, '.data/dev.lock'))) {
      return;
    }
  }
  throw new Error('fixture servers did not start');
}

function record(root: string): {
  children: Array<number>;
  tailnet?: { port: number; target: string; url: string };
} {
  return JSON.parse(readFileSync(runRecordPath(root), 'utf-8'));
}

test('partial restart keeps both runners servers; stop clears all and preserves another checkout', async () => {
  await fixture(async (root, env) => {
    const first = command(root, env);
    await ready(root, env);
    const original = record(root).children;
    const failed = original[0];
    const reused = original[1];
    if (!failed || !reused) {
      throw new Error('missing fixture server');
    }
    process.kill(failed, 'SIGTERM');
    for (let i = 0; i < 80; i++) {
      const result = await command(root, env, '--check');
      if (result[0] !== 0) {
        break;
      }
    }
    const second = command(root, env);
    await ready(root, env);
    expect(record(root).children).toContain(reused);
    expect(record(root).children.length).toBe(3);
    await fixture(async (other, otherEnv) => {
      const foreign = command(other, otherEnv);
      await ready(other, otherEnv);
      const result0 = await command(root, env, '--stop');
      expect(result0[0]).toBe(0);
      const result1 = await command(root, env, '--check');
      expect(result1[0]).toBe(1);
      const result2 = await command(other, otherEnv, '--check');
      expect(result2[0]).toBe(0);
      await command(other, otherEnv, '--stop');
      await foreign;
    });
    await Promise.all([first, second]);
  });
}, 20_000);

test('tailnet records its rule, survives reuse, and stop removes only that endpoint', async () => {
  await fixture(async (root, env) => {
    const running = command(root, env, '--tailnet');
    await ready(root, env);
    const [, output] = await command(root, env, '--tailnet');
    const endpoint = record(root).tailnet;
    if (!endpoint) {
      throw new Error('missing endpoint');
    }
    expect(output).toContain(endpoint.url);
    const file = Bun.file(path.join(root, 'bin/serve.json'));
    const before = await file.json();
    expect(Object.keys(before.Web)).toHaveLength(2);
    const result0 = await command(root, env, '--stop');
    expect(result0[0]).toBe(0);
    const after = await file.json();
    expect(Object.keys(after.Web)).toEqual(['fixture.ts.net:443']);
    await running;
  });
}, 20_000);

test('missing tailscale fails in one line before creating a run record', async () => {
  await fixture(async (root, env) => {
    const [code, , error] = await command(root, { ...env, PATH: '' }, '--tailnet');
    expect(code).toBe(1);
    expect(error.trim()).toBe('tailscale is not installed; install it before using --tailnet.');
    expect(existsSync(runRecordPath(root))).toBe(false);
  });
});

test('a changed Serve target prevents stop and reuse from replacing its owner', async () => {
  await fixture(async (root, env) => {
    const running = command(root, env, '--tailnet');
    await ready(root, env);
    const endpoint = record(root).tailnet;
    if (!endpoint) {
      throw new Error('missing endpoint');
    }
    const file = Bun.file(path.join(root, 'bin/serve.json'));
    const original = await file.text();
    const changed = JSON.parse(original);
    changed.Web[new URL(endpoint.url).host].Handlers['/'].Proxy = 'http://127.0.0.1:9998';
    const racing = {
      ...JSON.parse(original),
      replaceAfterRead: { host: new URL(endpoint.url).host, target: 'http://127.0.0.1:9998' },
    };
    await Bun.write(file, JSON.stringify(racing));
    try {
      const stopped = await command(root, env, '--stop');
      expect(stopped[0]).toBe(1);
      expect(stopped[2]).toContain('changed owner');
      await Bun.write(file, JSON.stringify(racing));
      const reused = await command(root, env, '--tailnet');
      expect(reused[0]).toBe(1);
      expect(await file.json()).toEqual(changed);
      expect(existsSync(runRecordPath(root))).toBe(true);
    } finally {
      await Bun.write(file, original);
      await command(root, env, '--stop');
      await running;
    }
  });
}, 20_000);

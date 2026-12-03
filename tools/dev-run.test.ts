import { expect, test } from 'bun:test';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

import { acquireLock, runRecordPath, saveRunRecord, writeRunRecord } from '@tools/dev-run';
import { inRepo } from '@tools/testing/in-repo';

for (const failure of ['missing tailscale', 'foreign endpoint']) {
  test(`stop kills verified processes before ${failure} and retains only the endpoint`, async () => {
    await inRepo(
      {
        'bin/tailscale': `#!${process.execPath}
${failure === 'missing tailscale' ? "console.error('unavailable'); process.exit(1);" : `console.log(JSON.stringify({ Web: { 'example.test:12345': { Handlers: { '/': { Proxy: 'http://foreign' } } } } }));`}
`,
      },
      async (root) => {
        chmodSync(`${root}/bin/tailscale`, 0o755);
        const git = Bun.which('git');
        if (!git) {
          throw new Error('The ownership test requires git.');
        }
        symlinkSync(git, `${root}/bin/git`);
        const ps = Bun.which('ps');
        if (!ps) {
          throw new Error('The process ownership test requires ps.');
        }
        symlinkSync(ps, `${root}/bin/ps`);
        if (failure === 'missing tailscale') {
          unlinkSync(`${root}/bin/tailscale`);
        }
        const child = Bun.spawn(['sleep', '30']);
        const endpoint = {
          port: 12_345,
          target: 'http://127.0.0.1:1234',
          url: 'https://example.test:12345',
        };
        saveRunRecord(root, { pid: 0, children: [], tailnet: endpoint });
        writeRunRecord(root, [child]);
        try {
          const run = Bun.spawn(
            [
              process.execPath,
              '-e',
              `import { stopRun } from ${JSON.stringify(new URL('dev-run.ts', import.meta.url).pathname)}; await stopRun(${JSON.stringify(root)}, { timeoutMs: 100, identify: () => ${JSON.stringify(`${root}/node_modules/.bin/portless`)} });`,
            ],
            {
              env: { ...process.env, PATH: `${root}/bin` },
              stdout: 'pipe',
              stderr: 'pipe',
            },
          );
          expect(await run.exited).toBe(1);
          expect(await new Response(run.stderr).text()).toContain(
            failure === 'missing tailscale' ? 'not installed' : 'changed owner',
          );
          await child.exited;
          expect(child.signalCode).toBe('SIGTERM');
          expect(JSON.parse(readFileSync(runRecordPath(root), 'utf-8'))).toEqual({
            pid: 0,
            children: [],
            tailnet: endpoint,
          });
        } finally {
          child.kill();
          await child.exited;
        }
      },
    );
  });
}

for (const foreign of [false, true]) {
  test(`sweep deleted checkouts ${foreign ? 'keeps foreign Serve rules and receipt' : 'removes only recorded resources'}`, async () => {
    await inRepo(
      {
        'bin/tailscale': `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args.includes('off')) {
  fs.appendFileSync(process.env.SWEEP_CALLS, args.join(' ') + '\\n');
  fs.writeFileSync(process.env.SWEEP_SERVE, '{}');
} else {
  console.log(fs.readFileSync(process.env.SWEEP_SERVE, 'utf8'));
}
`,
        'serve.json': JSON.stringify({
          Web: {
            'example.test:12345': {
              Handlers: { '/': { Proxy: foreign ? 'http://foreign' : 'http://127.0.0.1:1234' } },
            },
            'foreign.test:45678': { Handlers: { '/': { Proxy: 'http://foreign' } } },
          },
        }),
        'routes/routes.json': JSON.stringify([
          { hostname: 'owned.localhost', port: 1234, pid: 42, registeredAt: 1 },
          { hostname: 'replaced.localhost', port: 5555, pid: 42, registeredAt: 3 },
          { hostname: 'foreign.localhost', port: 4567, pid: 99, registeredAt: 2 },
        ]),
        calls: '',
        'gone/placeholder': '',
        'live/placeholder': '',
      },
      async (root) => {
        chmodSync(`${root}/bin/tailscale`, 0o755);
        expect(Bun.spawnSync(['git', 'init', root]).exitCode).toBe(0);
        const script = `
        import { saveRunRecord, sweepRuns } from ${JSON.stringify(new URL('dev-run.ts', import.meta.url).pathname)};
        import { rmSync, readFileSync, readdirSync } from 'node:fs';
        const root = ${JSON.stringify(root)};
        const endpoint = { port: 12345, target: 'http://127.0.0.1:1234', url: 'https://example.test:12345' };
        saveRunRecord(root + '/gone', { pid: 0, children: [], tailnet: endpoint,
          routes: { file: root + '/routes/routes.json', entries: [
            { hostname: 'owned.localhost', port: 1234, pid: 42, registeredAt: 1 },
            { hostname: 'replaced.localhost', port: 5555, pid: 42, registeredAt: 1 },
          ] } });
        saveRunRecord(root + '/live', { pid: 0, children: [], tailnet: endpoint });
        rmSync(root + '/gone', { recursive: true });
        ${foreign ? "try { sweepRuns(root); throw new Error('expected ownership rejection'); } catch (error) { if (!String(error).includes('changed owner')) throw error; }" : "if (sweepRuns(root).length !== 1 || sweepRuns(root).length !== 0) throw new Error('sweep count');"}
        console.log(JSON.stringify({ routes: JSON.parse(readFileSync(root + '/routes/routes.json', 'utf8')), receipts: readdirSync(root + '/.git/dev-runs').length }));
      `;
        const run = Bun.spawn([process.execPath, '-e', script], {
          env: {
            ...process.env,
            PATH: `${root}/bin:${process.env['PATH']}`,
            SWEEP_SERVE: `${root}/serve.json`,
            SWEEP_CALLS: `${root}/calls`,
          },
          stdout: 'pipe',
          stderr: 'pipe',
        });
        const stdout = await new Response(run.stdout).text();
        const stderr = await new Response(run.stderr).text();
        expect({ code: await run.exited, stderr }).toEqual({ code: 0, stderr: '' });
        const result = JSON.parse(stdout);
        expect(result.receipts).toBe(foreign ? 2 : 1);
        expect(result.routes.map((route: { hostname: string }) => route.hostname)).toEqual(
          foreign
            ? ['owned.localhost', 'replaced.localhost', 'foreign.localhost']
            : ['replaced.localhost', 'foreign.localhost'],
        );
        expect(readFileSync(`${root}/calls`, 'utf-8')).toBe(
          foreign ? '' : 'serve --https=12345 off\n',
        );
      },
    );
  });
}

test('acquireLock waits on fresh empty lock, reclaims stale empty lock, and rethrows non-EEXIST errors', async () => {
  await inRepo({}, async (root) => {
    const lockFile = path.join(root, '.data/dev.lock');
    mkdirSync(path.dirname(lockFile), { recursive: true });

    // Fresh empty lock file: creator has not flushed PID yet, so acquireLock must not unlink it.
    writeFileSync(lockFile, '');
    await expect(acquireLock(lockFile, 80)).rejects.toThrow('initializing');
    expect(existsSync(lockFile)).toBe(true);

    // Backdated empty lock (>1000ms old): treated as stale and reclaimed cleanly.
    const old = new Date(Date.now() - 5000);
    utimesSync(lockFile, old, old);
    const release = await acquireLock(lockFile, 500);
    expect(readFileSync(lockFile, 'utf-8')).toBe(String(process.pid));
    release();
    expect(existsSync(lockFile)).toBe(false);

    // Dead PID lock: reclaimed immediately even with fresh mtime.
    writeFileSync(lockFile, '99999999');
    const releaseDead = await acquireLock(lockFile, 500);
    expect(readFileSync(lockFile, 'utf-8')).toBe(String(process.pid));
    releaseDead();

    // Non-EEXIST filesystem error (read-only directory -> EACCES): rethrown immediately without spinning.
    const readonlyDir = path.join(root, 'readonly');
    mkdirSync(readonlyDir, { recursive: true });
    chmodSync(readonlyDir, 0o555);
    try {
      await expect(acquireLock(path.join(readonlyDir, 'dev.lock'), 5000)).rejects.toThrow();
    } finally {
      chmodSync(readonlyDir, 0o755);
    }
  });
});

test('saveRunRecord uses a PID-qualified temp file and leaves no stray temp files', async () => {
  await inRepo({}, (root) => {
    expect(Bun.spawnSync(['git', 'init', root]).exitCode).toBe(0);
    saveRunRecord(root, { pid: process.pid, children: [] });
    const dir = path.join(root, '.git/dev-runs');
    const files = readdirSync(dir);
    expect(files).toHaveLength(1);
    expect(files[0]?.endsWith('.json')).toBe(true);
    expect(files.some((name) => name.endsWith('.tmp'))).toBe(false);
  });
});

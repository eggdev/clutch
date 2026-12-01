import { expect, test } from 'bun:test';
import { readFileSync, chmodSync, unlinkSync, symlinkSync } from 'node:fs';

import { runRecordPath, saveRunRecord, writeRunRecord } from '@tools/dev-run';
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

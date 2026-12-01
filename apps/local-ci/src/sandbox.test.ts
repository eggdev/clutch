import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { ensureCommit } from '@/sandbox';

const git = async (...args: Array<string>) => {
  const run = Bun.spawn(['git', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const text = await new Response(run.stdout).text();
  expect(await run.exited).toBe(0);
  return text.trim();
};

test('a commit missing from the mirror is fetched before checkout, and a fetch failure is reported', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-mirror-'));
  try {
    const source = path.join(dir, 'source');
    const mirror = path.join(dir, 'mirror');
    await git('init', '--quiet', source);
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '--allow-empty',
      '-qm',
      'first',
    );
    await git('clone', '--bare', '--quiet', source, mirror);
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '--allow-empty',
      '-qm',
      'second',
    );
    const sha = await git('-C', source, 'rev-parse', 'HEAD');
    let fetched = 0;
    const refresh = async () => {
      fetched += 1;
      await git('-C', mirror, 'fetch', '--quiet', source, sha);
    };
    await ensureCommit(mirror, sha, refresh);
    await ensureCommit(mirror, sha, refresh);
    expect(fetched).toBe(1);
    await expect(git('-C', mirror, 'rev-parse', sha)).resolves.toBe(sha);
    await expect(
      ensureCommit(mirror, 'f'.repeat(40), () => Promise.reject(new Error('offline'))),
    ).rejects.toThrow('offline');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

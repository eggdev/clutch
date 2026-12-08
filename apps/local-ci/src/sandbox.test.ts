import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { ensureCommit, sandboxOptions, stickyCaches, stickyRoot } from '@/sandbox';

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

test('non-Docker jobs skip DinD and mount per-repo sticky caches with cache_mode semantics', () => {
  const direct = sandboxOptions({
    repo: 'eggdev/clutch',
    event: 'pull_request',
    needsDocker: false,
    cacheMode: 'read-write',
    cacheBase: '/tmp/lci',
  });
  expect(direct.platformTarget('local-ci-job:1')).toBe('-self-hosted');
  // With --bind, act leaves a self-hosted job's workspace empty.
  expect(direct.actFlags).toEqual([]);
  expect(direct.mounts).not.toContain('--privileged');
  expect(direct.setupScript).not.toContain('dockerd');
  expect(direct.hostDirs).toHaveLength(stickyCaches.length);
  expect(direct.hostDirs[0]).toStartWith(stickyRoot('eggdev/clutch', '/tmp/lci'));
  expect(direct.envs).toContain('BUN_INSTALL_CACHE_DIR=/home/runner/.bun/install/cache');
  expect(direct.envs).toContain('NX_CACHE_DIRECTORY=/home/runner/.cache/nx');
  expect(direct.envs).toContain('CLUTCH_PROOF_CACHE_DIR=/home/runner/.cache/proofs');

  const roPr = sandboxOptions({
    repo: 'eggdev/clutch',
    event: 'pull_request',
    needsDocker: false,
    cacheMode: 'read-only-pr',
    cacheBase: '/tmp/lci',
  });
  expect(roPr.mounts.some((arg) => arg.includes(',readonly'))).toBe(true);
  expect(roPr.setupScript).toContain('/home/runner/.sticky-ro/bun');

  const dind = sandboxOptions({
    repo: 'eggdev/clutch',
    event: 'push',
    needsDocker: true,
    cacheMode: 'off',
    cacheBase: '/tmp/lci',
  });
  expect(dind.platformTarget('local-ci-job:1')).toBe('local-ci-job:1');
  expect(dind.actFlags).toEqual(['--bind']);
  expect(dind.mounts).toContain('--privileged');
  expect(dind.setupScript).toContain('dockerd');
  expect(dind.hostDirs).toEqual([]);
});

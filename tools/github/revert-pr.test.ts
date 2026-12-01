import { expect, test } from 'bun:test';

import { fake } from '@tools/github/fake-run';
import { revert, startRevert } from '@tools/github/revert-pr';
import type { Result } from '@tools/github/stack';

const merged: [string, Partial<Result>] = [
  'gh pr view 42 --repo acme/shop',
  {
    out: JSON.stringify({
      state: 'MERGED',
      mergeCommit: { oid: 'm3rge00' },
      title: 'fix: x',
      baseRefName: 'main',
      labels: [],
    }),
  },
];
const repo: [string, Partial<Result>] = ['gh repo view', { out: 'acme/shop\n' }];
const opened: [string, Partial<Result>] = [
  'gh pr create',
  { out: 'https://github.com/acme/shop/pull/61\n' },
];

test('a revert labels the PR, says why, and opens the revert PR in the session, with no workflow', async () => {
  const gh = fake([
    merged,
    ['git ls-remote', { ok: false }],
    ['git show-ref', { ok: false }],
    opened,
  ]);
  const lines: Array<string> = [];
  const url = await startRevert(gh.run, {
    repo: 'acme/shop',
    pr: '42',
    comment: 'Production failed.',
    log: (line) => lines.push(line),
  });
  expect(url).toBe('https://github.com/acme/shop/pull/61');
  expect(gh.calls).toContain(
    'gh api --method POST repos/acme/shop/issues/42/labels -f labels[]=revert',
  );
  expect(gh.calls).toContain('gh pr comment 42 --repo acme/shop --body Production failed.');
  expect(gh.calls.some((call) => call.includes('git worktree add --quiet -b revert/42'))).toBe(
    true,
  );
  expect(gh.calls.some((call) => call.includes('workflow'))).toBe(false);
});

test('a revert that already started is not labeled again, and its branch is left alone', async () => {
  const gh = fake([
    ['gh api repos/acme/shop/issues/42/labels', { out: 'revert\n' }],
    merged,
    ['git ls-remote', { ok: true }],
  ]);
  const url = await startRevert(gh.run, {
    repo: 'acme/shop',
    pr: '42',
    comment: 'x',
    log: () => {},
  });
  expect(url).toBeUndefined();
  expect(gh.calls.some((call) => call.includes('labels[]=revert'))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('git worktree add'))).toBe(false);
});

test('pr revert reports an open revert PR, and opens one when there is none', async () => {
  const open = fake([
    repo,
    [
      'gh pr list --state open --head revert/42',
      { out: JSON.stringify([{ number: 61, url: 'https://github.com/acme/shop/pull/61' }]) },
    ],
  ]);
  expect(await revert(open.run, '42')).toBe(0);
  expect(open.calls.some((call) => call.startsWith('gh pr create'))).toBe(false);
  const fresh = fake([
    repo,
    ['gh pr list --state open --head revert/42', { out: '[]' }],
    merged,
    ['git ls-remote', { ok: false }],
    ['git show-ref', { ok: false }],
    opened,
  ]);
  expect(await revert(fresh.run, '42')).toBe(0);
  expect(fresh.calls.filter((call) => call.startsWith('gh pr create'))).toHaveLength(1);
  const stale = fake([repo, ['gh pr list --state open --head revert/42', { out: '[]' }], merged]);
  expect(await revert(stale.run, '42')).toBe(1);
});

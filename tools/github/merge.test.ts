import { expect, test } from 'bun:test';

import { fake as judged, head } from '@tools/github/auto-merge-fake';
import {
  agentReview,
  commentsOf,
  fake,
  fakeClock,
  noWrite,
  repoOwner,
  reviewsOf,
  trunk,
} from '@tools/github/fake-run';
import type { Reviewed } from '@tools/github/fake-run';
import { runPr } from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

const headSha = 'a3ad000000000000000000000000000000000000';

/** A merge of PR 17 at `headSha` with one owner finding, and the reviews that the owner has left. */
function mergingWithFinding(reviews: Array<Reviewed>, reviewDecision = '') {
  return fake([
    trunk,
    ['gh pr view 17 --json mergeCommit', { out: 'm3rge' }],
    [
      'gh pr view 17',
      {
        out: JSON.stringify({
          baseRefName: 'main',
          headRefName: 'cl-027',
          headRefOid: headSha,
          reviewDecision,
          mergeStateStatus: 'CLEAN',
          reviewRequests: [],
          latestReviews: [],
        }),
      },
    ],
    ['gh pr list --state open --base cl-027', { out: '[]' }],
    commentsOf(
      '17',
      agentReview(headSha, ['- owner `tools/x.ts:1`: Owner findings: weaker check: a hatch.']),
      '## Review disposition\n- owner tools/x.ts: waits for the owner',
    ),
    reviewsOf('17', ...reviews),
  ]);
}

/** Runs `pr merge` and keeps what it printed. */
async function printing(run: () => Promise<number>) {
  const printed: Array<string> = [];
  const { log } = console;
  console.log = (line: string) => printed.push(line);
  try {
    return { code: await run(), printed };
  } finally {
    console.log = log;
  }
}

test('merge proceeds with an owner finding once the owner approves the current head', async () => {
  const me = await repoOwner();
  const gh = mergingWithFinding([{ login: me, state: 'APPROVED', commit: headSha }]);
  expect(await runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock())).toBe(0);
  expect(gh.calls).toContain('gh pr merge 17 --merge');
});

test('a model owner finding does not refuse the merge', async () => {
  const gh = mergingWithFinding([]);
  expect(await runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock())).toBe(0);
});

test('merge falls back to the stack when GitHub refuses a plain merge for its stack', async () => {
  const gh = fake([
    trunk,
    ['gh pr view 12 --json mergeCommit', { out: 'm3rge' }],
    ['gh pr view 12', { out: '{"baseRefName":"main","headRefName":"cl-024"}' }],
    ['gh pr list --state open --base cl-024', { out: '[]' }],
    ['gh pr merge 12 --merge', { ok: false, err: 'GraphQL: Pull request is part of a stack' }],
  ]);
  expect(await runPr(['merge', '12', '--owner'], gh.run, noWrite, fakeClock())).toBe(0);
  expect(gh.calls).toContain('gh stack merge 12 --merge --yes');
  const refused = fake([
    trunk,
    ['gh pr view 12', { out: '{"baseRefName":"main","headRefName":"cl-024"}' }],
    ['gh pr list --state open --base cl-024', { out: '[]' }],
    ['gh pr merge 12 --merge', { ok: false, err: 'Pull request is not mergeable' }],
  ]);
  await expect(
    runPr(['merge', '12', '--owner'], refused.run, noWrite, fakeClock()),
  ).rejects.toThrow('not mergeable');
});

/** A green, low-risk agent PR 7, judged in the session, with the default branch's clutch.yaml `config`. */
const inSession = (config: string, answers: Array<[string, Partial<Result>]> = []) =>
  judged([
    ...answers,
    ['git show origin/main:clutch.yaml', { out: config }],
    ['gh pr view 7 --json mergeCommit', { out: 'm3rge\n' }],
  ]);

test('merge judges the PR in the session with the default branch settings, merges it, and reports main', async () => {
  const gh = inSession('automerge:\n  mode: on\n  step: medium\n');
  const { code, printed } = await printing(() =>
    runPr(['merge', '7'], gh.run, noWrite, fakeClock()),
  );
  expect(code).toBe(0);
  expect(gh.calls).toContain('git show origin/main:clutch.yaml');
  expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${head}`);
  expect(gh.calls.some((call) => call.includes('workflow') || call.startsWith('gh run'))).toBe(
    false,
  );
  expect(printed).toContain('Merged #7 as m3rge.');
  // Local CI's push mode posts main's statuses. The report never waits for them.
  expect(printed.at(-1)).toStartWith('Local CI on main at mainsha: validate success.');
});

test('merge holds a PR that the default branch settings do not let through, and exits 3', async () => {
  for (const [config, answers] of [
    ['automerge:\n  mode: off\n', []],
    [
      'automerge:\n  mode: on\n  step: medium\n',
      [['gh api repos/eggdev/clutch/pulls/7 --jq .title', { out: 'feat!: drop the flag\n' }]],
    ],
  ] as Array<[string, Array<[string, Partial<Result>]>]>) {
    const gh = inSession(config, answers);
    const { code, printed } = await printing(() =>
      runPr(['merge', '7'], gh.run, noWrite, fakeClock()),
    );
    expect(code).toBe(3);
    expect(printed.join('\n')).toContain('#7 waits for the owner.');
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge of a PR that is already merged reports main, and a failed read of main is only a note', async () => {
  const merged: [string, Partial<Result>] = [
    'gh pr view 17',
    {
      out: JSON.stringify({
        state: 'MERGED',
        mergeCommit: { oid: 'm3rge' },
        baseRefName: 'main',
        headRefName: 'cl-027',
        headRefOid: 'h3ad',
      }),
    },
  ];
  const gh = fake([
    trunk,
    merged,
    ['gh api repos/{owner}/{repo}/commits/main', { ok: false, err: 'HTTP 502' }],
  ]);
  const { code, printed } = await printing(() =>
    runPr(['merge', '17'], gh.run, noWrite, fakeClock()),
  );
  expect(code).toBe(0);
  expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  expect(printed.at(-1)).toStartWith('Could not read local CI on main:');
});

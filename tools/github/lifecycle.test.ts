import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { marker } from '@tools/github/auto-merge-rules';
import { readJobLog } from '@tools/github/failures';
import {
  agentReview,
  commentsOf,
  fake,
  fakeClock,
  noWrite,
  trustReview,
} from '@tools/github/fake-run';
import { logRoot } from '@tools/github/local-ci';
import { runPr } from '@tools/github/pr';
import type { Result } from '@tools/github/stack';
import { prStatus } from '@tools/github/status';

const head = 'abc1234def000000000000000000000000000000';
const check = (name: string, conclusion: string, status = 'COMPLETED') => ({
  __typename: 'CheckRun',
  name,
  status,
  conclusion,
  detailsUrl: `https://github.com/o/r/actions/runs/1/job/${name.length}`,
});
const view = (rollup: Array<object>) => ({
  out: JSON.stringify({
    number: 7,
    url: 'https://github.com/o/r/pull/7',
    state: 'OPEN',
    headRefOid: head,
    baseRefName: 'main',
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    statusCheckRollup: rollup,
  }),
});
const rules: [string, Partial<Result>] = [
  'gh api repos/{owner}/{repo}/rules/branches/main',
  { out: '["validate","agent-review"]' },
];
const comments = (...bodies: Array<string>) => commentsOf('7', ...bodies);

/** Local CI's state folder for each test, so `pr wait` reads its review log there. */
let state = '';
let logs = '';
const saved = process.env['XDG_STATE_HOME'];
beforeEach(async () => {
  state = await mkdtemp(path.join(tmpdir(), 'local-ci-state-'));
  process.env['XDG_STATE_HOME'] = state;
  logs = logRoot();
});
afterEach(async () => {
  if (saved === undefined) {
    delete process.env['XDG_STATE_HOME'];
  } else {
    process.env['XDG_STATE_HOME'] = saved;
  }
  await rm(state, { recursive: true, force: true });
});

test('status reads the checks, the latest review, the dry run and the merge state', async () => {
  const gh = fake([
    ...(await trustReview(logs, { number: '7', head, index: 3 })),
    ['gh pr view 7', view([check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')])],
    rules,
    comments(
      agentReview(head, ['- blocking `a.ts:1`: Rule: a bug.']),
      `${marker(head)}\n**Auto-merge dry run:** this pull request would not auto-merge at abc1234.`,
      agentReview(head),
    ),
  ]);
  const status = await prStatus(gh.run, '7', { logs });
  expect(status).toMatchObject({
    head,
    mergeable: 'MERGEABLE',
    required: [
      { name: 'validate', state: 'pass' },
      { name: 'agent-review', state: 'pass' },
    ],
    agentReview: { blocking: 0 },
    dryRun: 'would not',
    ready: true,
  });
});

test('a review comment without the marker line does not count', async () => {
  const gh = fake([
    ['gh pr view 7', view([check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')])],
    rules,
    comments(`## Agent review\nHead: ${head}\nNo findings.`),
  ]);
  expect(await prStatus(gh.run, '7')).toMatchObject({
    agentReview: { posted: false },
    ready: false,
  });
});

test('a required check that has not started is pending, so the PR is not ready', async () => {
  const gh = fake([['gh pr view 7', view([check('agent-review', 'SUCCESS')])], rules, comments()]);
  const status = await prStatus(gh.run, '7');
  expect(status.required[0]).toMatchObject({ name: 'validate', state: 'pending' });
  expect(status).toMatchObject({ counts: { pending: 1 }, dryRun: null, ready: false });
});

test('wait polls until no check is pending, and stops at the timeout', async () => {
  const pending = view([check('validate', '', 'IN_PROGRESS'), check('agent-review', 'SUCCESS')]);
  const done = view([check('validate', 'FAILURE'), check('agent-review', 'SUCCESS')]);
  const gh = fake([['gh pr view 7', [pending, pending, done]], rules, comments()]);
  const clock = fakeClock();
  expect(await runPr(['wait', '7', '--json'], gh.run, noWrite, clock)).toBe(1);
  expect(clock.slept).toBe(40_000);

  const stuck = fake([['gh pr view 7', pending], rules, comments()]);
  expect(await runPr(['wait', '7', '--timeout', '60s'], stuck.run, noWrite, fakeClock())).toBe(2);
});

const nxLog = [
  '2026-10-30T18:42:59.5Z ##[group]Run bun run validate',
  '2026-10-30T18:43:00.0Z \u001B[32m✔\u001B[39m  nx run clutch:lint',
  '2026-10-30T18:43:10.3Z ##[group]❌ > nx run clutch:check-changeset',
  '2026-10-30T18:43:10.3Z ',
  '2026-10-30T18:43:10.3Z Changeset check failed.',
  '2026-10-30T18:43:10.4Z ##[endgroup]',
  '2026-10-30T18:43:49.2Z Failed tasks:',
  '2026-10-30T18:43:49.2Z ',
  '2026-10-30T18:43:49.2Z - clutch:check-changeset',
  '2026-10-30T18:43:49.2Z ',
  '2026-10-30T18:43:49.2Z  full log: /home/runner/.nx/cache/terminalOutputs/123',
  '2026-10-30T18:43:49.3Z ##[error]Process completed with exit code 130.',
  '2026-10-30T18:43:50.0Z Post job cleanup.',
].join('\n');

test('a job log names the failed step and each failed Nx task with its own output', () => {
  const read = readJobLog(nxLog);
  expect(read.step).toBe('bun run validate');
  expect(read.tasks).toEqual([
    { name: 'clutch:check-changeset', output: 'Changeset check failed.' },
  ]);
  expect(read.tail).toContain('##[error]Process completed with exit code 130.');
  expect(read.tail).not.toContain('\u001B[');
  expect(read.tail).not.toContain('Post job cleanup');
});

test('failures reads the log of each failed job only', async () => {
  const gh = fake([
    ['gh pr view 7', view([check('validate', 'FAILURE'), check('agent-review', 'SUCCESS')])],
    rules,
    comments(),
    ['gh api repos/{owner}/{repo}/actions/jobs/8/logs', { out: nxLog }],
  ]);
  const logged: Array<string> = [];
  const original = console.log;
  console.log = (text: string) => logged.push(text);
  try {
    expect(await runPr(['failures', '7'], gh.run, noWrite)).toBe(0);
  } finally {
    console.log = original;
  }
  expect(gh.calls.filter((call) => call.includes('/logs'))).toEqual([
    'gh api repos/{owner}/{repo}/actions/jobs/8/logs --allow-escape-sequences',
  ]);
  expect(logged.join('\n')).toContain(
    '-- Nx task clutch:check-changeset failed:\nChangeset check failed.',
  );
});

const pull7: [string, Partial<Result>] = [
  'gh pr view 7',
  {
    out: JSON.stringify({
      number: 7,
      url: 'https://github.com/o/r/pull/7',
      title: 'feat: x (CL-117)',
      body: '',
      headRefName: 'clutch/cl-117-pr-lifecycle',
      baseRefName: 'main',
    }),
  },
];
const tracked = (status: string, pr = ''): [string, Partial<Result>] => [
  'bun tools/clutch.ts issues --json',
  {
    out: JSON.stringify({
      issues: [{ id: 'CL-117', status, pr, file: '.clutch/issues/CL-117.md' }],
    }),
  },
];

test('ready marks the issue done through tools/clutch.ts, and commits only the issue file', async () => {
  const gh = fake([
    pull7,
    ['git branch --show-current', { out: 'clutch/cl-117-pr-lifecycle\n' }],
    tracked('in_progress'),
  ]);
  expect(await runPr(['ready', 'CL-117', '7'], gh.run, noWrite)).toBe(0);
  expect(gh.calls.slice(-4)).toEqual([
    'bun tools/clutch.ts issues set CL-117 done --pr https://github.com/o/r/pull/7',
    'git add .clutch/issues/CL-117.md',
    'git commit --quiet --message chore(tracker): mark CL-117 done -- .clutch/issues/CL-117.md',
    'git push origin HEAD',
  ]);
  // The release regenerates the tracker on the default branch, never a PR.
  expect(gh.calls).not.toContain('bun tools/clutch.ts issues --write');
});

test('ready makes no commit and no push when the issue is already done with this link', async () => {
  const gh = fake([
    pull7,
    ['git branch --show-current', { out: 'clutch/cl-117-pr-lifecycle\n' }],
    tracked('done', 'https://github.com/o/r/pull/7'),
  ]);
  expect(await runPr(['ready', 'CL-117', '7'], gh.run, noWrite)).toBe(0);
  expect(gh.calls.some((call) => call.includes(' issues set '))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('git commit'))).toBe(false);
  expect(gh.calls.some((call) => call.startsWith('git push'))).toBe(false);
});

test('failures reports a job log that GitHub no longer has', async () => {
  const gh = fake([
    ['gh pr view 7', view([check('validate', 'CANCELLED'), check('agent-review', 'SUCCESS')])],
    rules,
    comments(),
    ['gh api repos/{owner}/{repo}/actions/jobs/8/logs', { ok: false, err: 'gh: HTTP 404' }],
  ]);
  const logged: Array<string> = [];
  const original = console.log;
  console.log = (text: string) => logged.push(text);
  try {
    expect(await runPr(['failures', '7'], gh.run, noWrite)).toBe(0);
  } finally {
    console.log = original;
  }
  expect(logged.join('\n')).toContain('The log is not available: gh: HTTP 404');
});
test('failures reports a job that never started, with its annotation', async () => {
  const gh = fake([
    ['gh pr view 7', view([check('validate', 'CANCELLED'), check('agent-review', 'SUCCESS')])],
    rules,
    comments(),
    ['gh api repos/{owner}/{repo}/actions/jobs/8/logs', { ok: false, err: 'gh: HTTP 404' }],
    [
      'gh api repos/{owner}/{repo}/check-runs/8/annotations',
      { out: 'The job was not started because recent account payments have failed.\n' },
    ],
  ]);
  const logged: Array<string> = [];
  const original = console.log;
  console.log = (text: string) => logged.push(text);
  try {
    expect(await runPr(['failures', '7'], gh.run, noWrite)).toBe(0);
  } finally {
    console.log = original;
  }
  expect(logged.join('\n')).toContain(
    'The log is not available: gh: HTTP 404\nAnnotations:\nThe job was not started because recent account payments have failed.',
  );
});

test('wait keeps waiting while GitHub still shows an older head than the checkout', async () => {
  const old = {
    ...JSON.parse(view([check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')]).out),
    headRefName: 'clutch/cl-122-x',
  };
  const newer = 'ee99990000000000000000000000000000000000';
  const fresh = { ...old, headRefOid: newer };
  const gh = fake([
    ...(await trustReview(logs, { number: '7', head: newer, index: 2 })),
    ['gh pr view 7', [{ out: JSON.stringify(old) }, { out: JSON.stringify(fresh) }]],
    rules,
    comments(agentReview(head), agentReview(newer)),
    ['git branch --show-current', { out: 'clutch/cl-122-x\n' }],
    ['git rev-parse HEAD', { out: `${newer}\n` }],
  ]);
  const clock = fakeClock();
  const original = console.log;
  console.log = () => {};
  try {
    expect(await runPr(['wait', '7'], gh.run, noWrite, clock)).toBe(0);
  } finally {
    console.log = original;
  }
  // The first poll saw the old head, so wait slept once before it trusted the checks.
  expect(clock.slept).toBe(20_000);
});

test('a required code-owner review keeps a green PR from ready', async () => {
  const blocked = {
    ...JSON.parse(view([check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')]).out),
    reviewDecision: 'REVIEW_REQUIRED',
  };
  const gh = fake([
    ['gh pr view 7', { out: JSON.stringify(blocked) }],
    rules,
    comments(agentReview(head)),
  ]);
  expect(await prStatus(gh.run, '7')).toMatchObject({ review: 'REVIEW_REQUIRED', ready: false });
});

test('status counts the owner findings of the review list, and they hold nothing', async () => {
  const gh = fake([
    ...(await trustReview(logs, { number: '7', head })),
    ['gh pr view 7', view([check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')])],
    rules,
    comments(
      agentReview(head, [
        '- owner `a.ts:1`: Owner findings: weaker check: x.',
        '- owner `b.ts:2`: Owner findings: hard core: y.',
      ]),
    ),
  ]);
  expect(await prStatus(gh.run, '7', { logs })).toMatchObject({
    agentReview: { blocking: 0, owner: 2 },
    ready: true,
  });
});

test('a merge state that a rule blocks keeps a green PR from ready', async () => {
  const blocked = {
    ...JSON.parse(view([check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')]).out),
    mergeStateStatus: 'BLOCKED',
  };
  const gh = fake([
    ['gh pr view 7', { out: JSON.stringify(blocked) }],
    rules,
    comments(agentReview(head)),
  ]);
  expect(await prStatus(gh.run, '7')).toMatchObject({ review: 'BLOCKED by a rule', ready: false });
});

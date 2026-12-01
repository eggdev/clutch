import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  agentReview,
  commentUrl,
  commentsOf,
  fake,
  repoOwner,
  sampleFindings,
  trustReview,
} from '@tools/github/fake-run';
import type { Result } from '@tools/github/stack';
import { prStatus, renderStatus } from '@tools/github/status';

const head170 = 'b924d28d357299b47f332fd6882223100f741985';
const headOld170 = 'ad839414e71e9450f483c7d73a5d3f76eb7e50df';

const check = (name: string, conclusion: string, status = 'COMPLETED') => ({
  __typename: 'CheckRun',
  name,
  status,
  conclusion,
  detailsUrl: `https://github.com/eggdev/clutch/actions/runs/1/job/${name.length}`,
});

/** A commit status, as local CI posts one for each check. */
const local = (context: string, state: string) => ({ __typename: 'StatusContext', context, state });

const view = (sha: string, rollup: Array<object>): Partial<Result> => ({
  out: JSON.stringify({
    number: 7,
    url: 'https://github.com/eggdev/clutch/pull/7',
    state: 'OPEN',
    headRefOid: sha,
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

let logs = '';
beforeEach(async () => {
  logs = await mkdtemp(path.join(tmpdir(), 'local-ci-logs-'));
});
afterEach(() => rm(logs, { recursive: true, force: true }));

const green = (sha = head170) =>
  view(sha, [local('validate', 'SUCCESS'), local('agent-review', 'SUCCESS')]);

/** PR 7 at `head170` with `bodies` as its comments, and `trust` as the records of the review. */
const reviewed = (bodies: Array<string>, trust: Array<[string, Partial<Result>]>) =>
  fake([...trust, ['gh pr view 7', green()], rules, comments(...bodies)]);

test('a trusted review of the head with no findings is posted, has no blocking finding and is ready', async () => {
  const gh = reviewed(
    [agentReview(head170)],
    await trustReview(logs, { number: '7', head: head170 }),
  );
  const status = await prStatus(gh.run, '7', { logs });
  expect(status).toMatchObject({
    agentReview: { posted: true, blocking: 0, owner: 0 },
    counts: { pass: 2, fail: 0, pending: 0 },
    ready: true,
  });
  expect(renderStatus(status)).toContain('Agent review: 0 blocking.');
  expect(renderStatus(status)).toContain('Ready to merge: yes');
});

test('the review counts its blocking and owner findings from the findings list', async () => {
  const trust = await trustReview(logs, { number: '7', head: head170, blocking: 1 });
  const gh = reviewed([agentReview(head170, sampleFindings)], trust);
  const status = await prStatus(gh.run, '7', { logs });
  expect(status.agentReview).toEqual({ posted: true, blocking: 1, owner: 1 });
  expect(renderStatus(status)).toContain('Agent review: 1 blocking, 1 owner.');
});

test('only the latest review of this head counts, never an older head or an unmarked comment', async () => {
  const quoted = `## Agent review\nHead: ${head170}\nNo findings.`;
  const trust = await trustReview(logs, { number: '7', head: head170, index: 2 });
  const old = await prStatus(
    reviewed([agentReview(headOld170, sampleFindings), quoted], trust).run,
    '7',
    { logs },
  );
  expect(old).toMatchObject({ agentReview: { posted: false, blocking: null }, ready: false });
  expect(renderStatus(old)).toContain(
    `Agent review: no trusted review: no review of ${head170.slice(0, 7)} from eggdev.`,
  );
  const latest = await prStatus(
    reviewed([agentReview(head170, sampleFindings), agentReview(head170)], trust).run,
    '7',
    { logs },
  );
  expect(latest.agentReview).toEqual({ posted: true, blocking: 0, owner: 0 });
});

test('a review is not trusted unless its author, its status and the local CI log agree', async () => {
  const trust = await trustReview(logs, { number: '7', head: head170 });
  const problemOf = async (gh: ReturnType<typeof fake>, root = logs) => {
    const status = await prStatus(gh.run, '7', { logs: root });
    expect(status.ready).toBe(false);
    return status.agentReview.problem;
  };
  // Another login posted it, such as a person who pasted a review.
  const pasted = fake([
    ...trust,
    ['gh pr view 7', green()],
    rules,
    [
      'gh api --paginate repos/{owner}/{repo}/issues/7/comments',
      {
        out: JSON.stringify({
          id: 1,
          url: commentUrl('7', 1),
          body: agentReview(head170),
          login: 'someone',
        }),
      },
    ],
  ]);
  expect(await problemOf(pasted)).toBe(`no review of ${head170.slice(0, 7)} from eggdev`);
  // The status names another blocking count, or another comment.
  const otherCount = await trustReview(logs, { number: '7', head: head170, blocking: 2 });
  expect(await problemOf(reviewed([agentReview(head170)], otherCount))).toContain(
    'the agent-review status says 2 blocking',
  );
  const otherComment = await trustReview(logs, { number: '7', head: head170, index: 9 });
  expect(await problemOf(reviewed([agentReview(head170)], otherComment))).toContain(
    commentUrl('7', 9),
  );
  // No status at all, or no local CI log of the review on this machine.
  const noStatus = trust.filter(([prefix]) => !prefix.includes('/statuses'));
  expect(await problemOf(reviewed([agentReview(head170)], noStatus))).toBe(
    `no finished agent-review status from eggdev on ${head170.slice(0, 7)}`,
  );
  const elsewhere = await mkdtemp(path.join(tmpdir(), 'no-logs-'));
  expect(await problemOf(reviewed([agentReview(head170)], trust), elsewhere)).toBe(
    `local CI on this machine has no finished review of ${head170.slice(0, 7)}`,
  );
  await rm(elsewhere, { recursive: true, force: true });
});

test('a malformed review is never trusted, as with a finding that has no rule', async () => {
  const trust = await trustReview(logs, { number: '7', head: head170 });
  const broken = agentReview(head170, ['- blocking `a.ts:1`: Broken authorization']);
  const status = await prStatus(reviewed([broken], trust).run, '7', { logs });
  expect(status).toMatchObject({ agentReview: { posted: false }, ready: false });
  expect(status.agentReview.problem).toBe(
    'its review comment is malformed: this line is not a finding: - blocking `a.ts:1`: Broken authorization',
  );
});

test('a failed or pending local CI status counts like a check run', async () => {
  const gh = reviewed(
    [agentReview(head170)],
    [
      ...(await trustReview(logs, { number: '7', head: head170 })),
      [
        'gh pr view 7',
        view(head170, [local('validate', 'FAILURE'), local('agent-review', 'PENDING')]),
      ],
    ],
  );
  const status = await prStatus(gh.run, '7', { logs });
  expect(status.counts).toEqual({ pass: 0, fail: 1, pending: 1 });
  expect(status.ready).toBe(false);
});

/** A PR 7 whose diff changes contract.json and whose snapshot names Note.title, with the owner's reviews `reviews`. */
const broken = async (reviews: string) =>
  fake([
    ...(await trustReview(logs, { number: '7', head: head170 })),
    [
      'gh pr view 7',
      view(head170, [check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')]),
    ],
    rules,
    comments(agentReview(head170)),
    [
      'gh api --paginate repos/{owner}/{repo}/pulls/7/files',
      { out: JSON.stringify({ filename: 'contract.json', patch: '' }) },
    ],
    ['gh api repos/{owner}/{repo}/contents/contract.json', { out: '{"breaks":["Note.title"]}' }],
    ['gh api --paginate repos/{owner}/{repo}/pulls/7/reviews', { out: reviews }],
  ]);

test('a PR that names a contract break is not ready, and pr status names the break', async () => {
  const gh = await broken('');
  const status = await prStatus(gh.run, '7', { logs });
  expect(status).toMatchObject({ contractBreaks: ['Note.title'], ready: false });
  expect(renderStatus(status)).toContain(
    'Contract breaks: Note.title. The owner agrees to a break.',
  );
  expect(gh.calls.find((call) => call.includes('/pulls/7/reviews'))).toContain(
    `select(.user.login == "${await repoOwner()}"`,
  );
});

test("the owner's approval of the head makes a PR with a contract break ready", async () => {
  const approved = await broken(`APPROVED\t${head170}`);
  expect(await prStatus(approved.run, '7', { logs })).toMatchObject({
    contractBreaks: ['Note.title'],
    ready: true,
  });
  const older = await broken(`APPROVED\t${headOld170}`);
  expect(await prStatus(older.run, '7', { logs })).toMatchObject({ ready: false });
});

test('a major change is not ready, and pr status names why', async () => {
  const gh = fake([
    [
      'gh pr view 7',
      view(head170, [check('validate', 'SUCCESS'), check('agent-review', 'SUCCESS')]),
    ],
    rules,
    comments(agentReview(head170)),
    ['gh api repos/{owner}/{repo}/pulls/7 --jq .title', { out: 'feat!: drop the old flag\n' }],
    ['gh api --paginate repos/{owner}/{repo}/pulls/7/reviews', { out: '' }],
  ]);
  const status = await prStatus(gh.run, '7');
  expect(status).toMatchObject({ major: ['its title has "!" before the colon'], ready: false });
  expect(renderStatus(status)).toContain(
    'Major change: its title has "!" before the colon. The owner signs off a major change.',
  );
});

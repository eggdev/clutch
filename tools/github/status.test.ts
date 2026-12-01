import { expect, test } from 'bun:test';

import { agentReview, commentsOf, fake, repoOwner, sampleFindings } from '@tools/github/fake-run';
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

test('a review of the head with no findings is posted, has no blocking finding and is ready', async () => {
  const gh = fake([
    [
      'gh pr view 7',
      view(head170, [local('validate', 'SUCCESS'), local('agent-review', 'SUCCESS')]),
    ],
    rules,
    comments(agentReview(head170)),
  ]);
  const status = await prStatus(gh.run, '7');
  expect(status).toMatchObject({
    agentReview: { posted: true, blocking: 0, owner: 0 },
    counts: { pass: 2, fail: 0, pending: 0 },
    ready: true,
  });
  expect(renderStatus(status)).toContain('Agent review: 0 blocking.');
  expect(renderStatus(status)).toContain('Ready to merge: yes');
});

test('the review counts its blocking and owner findings from the findings list', async () => {
  const gh = fake([
    [
      'gh pr view 7',
      view(head170, [local('validate', 'SUCCESS'), local('agent-review', 'SUCCESS')]),
    ],
    rules,
    comments(agentReview(head170, sampleFindings)),
  ]);
  const status = await prStatus(gh.run, '7');
  expect(status.agentReview).toEqual({ posted: true, blocking: 1, owner: 1 });
  expect(renderStatus(status)).toContain('Agent review: 1 blocking, 1 owner.');
});

test('only the latest review of this head counts, never an older head or an unmarked comment', async () => {
  const quoted = `## Agent review
Head: ${head170}
- blocking \`a.ts:1\`: Rule: quoted by a person.`;
  const gh = fake([
    [
      'gh pr view 7',
      view(head170, [local('validate', 'SUCCESS'), local('agent-review', 'SUCCESS')]),
    ],
    rules,
    comments(agentReview(headOld170, sampleFindings), quoted),
  ]);
  const status = await prStatus(gh.run, '7');
  expect(status).toMatchObject({ agentReview: { posted: false, blocking: null }, ready: false });
  expect(renderStatus(status)).toContain('Agent review: no review yet.');
  const again = fake([
    [
      'gh pr view 7',
      view(head170, [local('validate', 'SUCCESS'), local('agent-review', 'SUCCESS')]),
    ],
    rules,
    comments(agentReview(head170, sampleFindings), agentReview(head170)),
  ]);
  const latest = await prStatus(again.run, '7');
  expect(latest.agentReview).toEqual({
    posted: true,
    blocking: 0,
    owner: 0,
  });
});

test('a failed or pending local CI status counts like a check run', async () => {
  const gh = fake([
    [
      'gh pr view 7',
      view(head170, [local('validate', 'FAILURE'), local('agent-review', 'PENDING')]),
    ],
    rules,
    comments(agentReview(head170)),
  ]);
  const status = await prStatus(gh.run, '7');
  expect(status.counts).toEqual({ pass: 0, fail: 1, pending: 1 });
  expect(status.ready).toBe(false);
});

/** A PR 7 whose diff changes contract.json and whose snapshot names Note.title, with the owner's reviews `reviews`. */
const broken = (reviews: string) =>
  fake([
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
  const gh = broken('');
  const status = await prStatus(gh.run, '7');
  expect(status).toMatchObject({ contractBreaks: ['Note.title'], ready: false });
  expect(renderStatus(status)).toContain(
    'Contract breaks: Note.title. The owner agrees to a break.',
  );
  expect(gh.calls.find((call) => call.includes('/pulls/7/reviews'))).toContain(
    `select(.user.login == "${await repoOwner()}"`,
  );
});

test("the owner's approval of the head makes a PR with a contract break ready", async () => {
  expect(await prStatus(broken(`APPROVED\t${head170}`).run, '7')).toMatchObject({
    contractBreaks: ['Note.title'],
    ready: true,
  });
  expect(await prStatus(broken(`APPROVED\t${headOld170}`).run, '7')).toMatchObject({
    ready: false,
  });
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

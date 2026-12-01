import { expect, test } from 'bun:test';

import { fake as judged, head } from '@tools/github/auto-merge-fake';
import { fake, fakeClock, noWrite, repoOwner, reviewsOf, trunk } from '@tools/github/fake-run';
import type { Reviewed } from '@tools/github/fake-run';
import { runPr } from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

const headSha = 'a3ad000000000000000000000000000000000000';

/** PR `number` as every `gh pr view` reads it: open, mergeable, at `sha`. */
const openPr = (number: string, sha: string, fields: object = {}): [string, Partial<Result>] => [
  `gh pr view ${number}`,
  {
    out: JSON.stringify({
      number: Number(number),
      url: `https://github.com/acme/shop/pull/${number}`,
      state: 'OPEN',
      baseRefName: 'main',
      headRefName: 'cl-027',
      headRefOid: sha,
      mergeable: 'MERGEABLE',
      mergeStateStatus: 'CLEAN',
      reviewDecision: '',
      reviewRequests: [],
      latestReviews: [],
      statusCheckRollup: [],
      ...fields,
    }),
  },
];

/** The local CI login's statuses of the required check `validate` on `sha`, as the judge reads them. */
const trusted = (sha: string, state = 'success'): Array<[string, Partial<Result>]> => [
  ['gh repo view --json nameWithOwner', { out: 'acme/shop\n' }],
  ['gh api user', { out: 'eggdev\n' }],
  ['gh api repos/acme/shop/rules/branches/main', { out: '["validate"]' }],
  [
    `gh api --paginate repos/acme/shop/commits/${sha}/statuses`,
    { out: JSON.stringify({ id: 1, context: 'validate', state, creator: 'eggdev' }) },
  ],
];

/** A merge of PR 17 at `headSha`, and the reviews that the owner has left. */
function mergingWithFinding(
  reviews: Array<Reviewed>,
  first: Array<[string, Partial<Result>]> = [],
) {
  return fake([
    ...first,
    ...trusted(headSha),
    trunk,
    ['gh pr view 17 --json mergeCommit', { out: 'm3rge' }],
    openPr('17', headSha),
    ['gh pr list --state open --base cl-027', { out: '[]' }],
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

test('merge on the owner word pins the judged head, and needs trusted green statuses', async () => {
  const me = await repoOwner();
  const gh = mergingWithFinding([{ login: me, state: 'APPROVED', commit: headSha }]);
  expect(await runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock())).toBe(0);
  expect(gh.calls).toContain(`gh pr merge 17 --merge --match-head-commit ${headSha}`);
  const red = mergingWithFinding([], trusted(headSha, 'failure'));
  await expect(runPr(['merge', '17', '--owner'], red.run, noWrite, fakeClock())).rejects.toThrow(
    'no passing local CI status for validate (failure)',
  );
  expect(red.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});

test('merge refuses a PR that is not ready, with or without --owner', async () => {
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = mergingWithFinding([], [openPr('17', headSha, { mergeable: 'CONFLICTING' })]);
    await expect(runPr(args, gh.run, noWrite, fakeClock())).rejects.toThrow(
      '#17 is not ready to merge. Read `bun run pr status 17`.',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge refuses a PR whose head has no trusted agent review, with or without --owner', async () => {
  const reviewing = [
    openPr('17', headSha, {
      statusCheckRollup: [
        { __typename: 'StatusContext', context: 'agent-review', state: 'SUCCESS' },
      ],
    }),
  ] as Array<[string, Partial<Result>]>;
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = mergingWithFinding([], reviewing);
    await expect(runPr(args, gh.run, noWrite, fakeClock())).rejects.toThrow(
      '#17 is not ready to merge.',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge runs only from a clean checkout at the default branch tip', async () => {
  for (const answers of [
    [['git rev-parse HEAD', { out: 'pr-branch-sha\n' }]],
    [['git status --porcelain', { out: ' M tools/github/auto-merge.ts\n' }]],
  ] as Array<Array<[string, Partial<Result>]>>) {
    const gh = mergingWithFinding([], answers);
    await expect(runPr(['merge', '17'], gh.run, noWrite, fakeClock())).rejects.toThrow(
      'run it from a clean checkout at origin/main: git switch --detach origin/main',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
  // Local friction notes are not code, so they do not stop the merge.
  const notes = mergingWithFinding(
    [],
    [['git status --porcelain', { out: ' M .clutch/friction.jsonl\n' }]],
  );
  expect(await runPr(['merge', '17', '--owner'], notes.run, noWrite, fakeClock())).toBe(0);
});

test('the bottom of a stack merges plainly at its pinned head, as #371 did under #376', async () => {
  const gh = mergingWithFinding(
    [],
    [['gh pr list --state open --base cl-027', { out: '[{"number":18}]' }]],
  );
  expect(await runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock())).toBe(0);
  expect(gh.calls).toContain(`gh pr merge 17 --merge --match-head-commit ${headSha}`);
  expect(gh.calls.some((call) => call.startsWith('gh stack'))).toBe(false);
});

test('merge refuses a PR in the middle of a stack, or one GitHub refuses for its stack', async () => {
  const bottomFirst =
    'Merge the bottom PR of the stack first; GitHub retargets the next one to main.';
  const middle = mergingWithFinding([], [openPr('17', headSha, { baseRefName: 'cl-026' })]);
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    await expect(runPr(args, middle.run, noWrite, fakeClock())).rejects.toThrow(
      `#17 is stacked on cl-026. ${bottomFirst}`,
    );
  }
  const refused = mergingWithFinding(
    [],
    [['gh pr merge 17 --merge', { ok: false, err: 'GraphQL: Pull request is part of a stack' }]],
  );
  await expect(
    runPr(['merge', '17', '--owner'], refused.run, noWrite, fakeClock()),
  ).rejects.toThrow(`GitHub refuses #17 as part of a stack. ${bottomFirst}`);
  for (const gh of [middle, refused]) {
    expect(gh.calls.some((call) => call.startsWith('gh stack'))).toBe(false);
  }
  const broken = mergingWithFinding(
    [],
    [['gh pr merge 17 --merge', { ok: false, err: 'Pull request is not mergeable' }]],
  );
  await expect(runPr(['merge', '17', '--owner'], broken.run, noWrite, fakeClock())).rejects.toThrow(
    'not mergeable',
  );
});

/** A green, low-risk agent PR 7, judged in the session, with the default branch's clutch.yaml `config`. */
const inSession = (config: string, answers: Array<[string, Partial<Result>]> = []) =>
  judged([
    ...answers,
    ['git show origin/main:clutch.yaml', { out: config }],
    ['gh pr view 7 --json mergeCommit', { out: 'm3rge\n' }],
    openPr('7', head, {
      number: 7,
      headRefName: 'clutch/cl-123-docs',
      author: { login: 'eggdev', is_bot: false },
      isDraft: false,
    }),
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
    // The owner opened the PR, so GitHub forbids their approval: the owner's word in the thread lifts it.
    expect(printed.join('\n')).toContain('run `bun run pr merge 7 --owner`');
    expect(printed.join('\n')).not.toContain('approve link');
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

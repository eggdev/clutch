import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { fake as judged, head } from '@tools/github/auto-merge-fake';
import {
  agentReview,
  commentsOf,
  fake,
  fakeClock,
  fakeShip,
  noWrite,
  repoOwner,
  trunk,
} from '@tools/github/fake-run';
import { headSha, mergingWithFinding, openPr, statusesOf, trusted } from '@tools/github/merge-fake';
import { runPr } from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

/** An empty local CI state folder, so no test reads this machine's job logs. */
let stateDir = '';
const saved = process.env['XDG_STATE_HOME'];
beforeEach(async () => {
  stateDir = await mkdtemp(path.join(tmpdir(), 'local-ci-state-'));
  process.env['XDG_STATE_HOME'] = stateDir;
});
afterEach(async () => {
  if (saved === undefined) {
    delete process.env['XDG_STATE_HOME'];
  } else {
    process.env['XDG_STATE_HOME'] = saved;
  }
  await rm(stateDir, { recursive: true, force: true });
});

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
  expect(
    await runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock(), fakeShip().after),
  ).toBe(0);
  expect(gh.calls).toContain(`gh pr merge 17 --merge --match-head-commit ${headSha}`);
  const red = mergingWithFinding([], trusted(headSha, 'failure'));
  await expect(
    runPr(['merge', '17', '--owner'], red.run, noWrite, fakeClock(), fakeShip().after),
  ).rejects.toThrow('no passing local CI status for validate (failure)');
  expect(red.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});

test('merge refuses a PR that is not ready, with or without --owner', async () => {
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = mergingWithFinding([], [openPr('17', headSha, { mergeable: 'CONFLICTING' })]);
    await expect(runPr(args, gh.run, noWrite, fakeClock(), fakeShip().after)).rejects.toThrow(
      '#17 is not ready to merge. Read `bun run pr status 17`.',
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
    await expect(
      runPr(['merge', '17'], gh.run, noWrite, fakeClock(), fakeShip().after),
    ).rejects.toThrow(
      'run it from a clean checkout at origin/main: git switch --detach origin/main',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
  // Local friction notes are not code, so they do not stop the merge.
  const notes = mergingWithFinding(
    [],
    [['git status --porcelain', { out: ' M .clutch/friction.jsonl\n' }]],
  );
  expect(
    await runPr(['merge', '17', '--owner'], notes.run, noWrite, fakeClock(), fakeShip().after),
  ).toBe(0);
});

test('a PR on the trunk with a PR above it merges plainly at its pinned head, with no stack merge', async () => {
  const gh = mergingWithFinding(
    [],
    [['gh pr list --state open --base cl-027', { out: '[{"number":18}]' }]],
  );
  expect(
    await runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock(), fakeShip().after),
  ).toBe(0);
  expect(gh.calls).toContain(`gh pr merge 17 --merge --match-head-commit ${headSha}`);
  expect(gh.calls.some((call) => call.startsWith('gh stack'))).toBe(false);
});

test('merge refuses a PR in the middle of a stack, or one GitHub refuses for its stack', async () => {
  const middle = mergingWithFinding([], [openPr('17', headSha, { baseRefName: 'cl-026' })]);
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    await expect(runPr(args, middle.run, noWrite, fakeClock(), fakeShip().after)).rejects.toThrow(
      '#17 is stacked on cl-026. Merge the PR of cl-026 first, then point #17 at main with `gh pr edit 17 --base main`.',
    );
  }
  const refused = mergingWithFinding(
    [],
    [['gh pr merge 17 --merge', { ok: false, err: 'GraphQL: Pull request is part of a stack' }]],
  );
  await expect(
    runPr(['merge', '17', '--owner'], refused.run, noWrite, fakeClock(), fakeShip().after),
  ).rejects.toThrow(
    'GitHub refuses #17 as part of a stack: it merges each PR of a linked stack, the bottom one too, only through its asynchronous merge API, which does not pin the checked head. Unlink the stack with `gh stack unstack` on one of its branches, then merge its PRs from the bottom up. After each merge, point the next PR at main with `gh pr edit <next> --base main`.',
  );
  for (const gh of [middle, refused]) {
    expect(gh.calls.some((call) => call.startsWith('gh stack'))).toBe(false);
  }
  const broken = mergingWithFinding(
    [],
    [['gh pr merge 17 --merge', { ok: false, err: 'Pull request is not mergeable' }]],
  );
  await expect(
    runPr(['merge', '17', '--owner'], broken.run, noWrite, fakeClock(), fakeShip().after),
  ).rejects.toThrow('not mergeable');
});

/**
 * The checkout at main's tip before the merge, and main's tip after it: the
 * release commit, or a newer merge, sits on top of the merge commit m3rge.
 */
const tipMoves: Array<[string, Partial<Result> | Array<Partial<Result>>]> = [
  ['git rev-parse HEAD', { out: 'mainbase\n' }],
  ['git rev-parse origin/main', [{ out: 'mainbase\n' }, { out: 't1p\n' }]],
];

/** A green, low-risk agent PR 7, judged in the session, with the default branch's clutch.yaml `config`. */
const inSession = (
  config: string,
  answers: Array<[string, Partial<Result> | Array<Partial<Result>>]> = [],
) =>
  judged([
    ...answers,
    ['git show origin/main:clutch.yaml', { out: config }],
    ['gh pr view 7 --json mergeCommit', { out: 'm3rge\n' }],
    [
      `gh api --paginate repos/eggdev/clutch/commits/${head}/statuses`,
      { out: statusesOf('success', '7') },
    ],
    commentsOf('7', agentReview(head)),
    openPr('7', head, {
      number: 7,
      headRefName: 'clutch/cl-123-docs',
      author: { login: 'eggdev', is_bot: false },
      isDraft: false,
    }),
  ]);

test('merge judges the PR in the session with the default branch settings, merges it, and reports main', async () => {
  const gh = inSession('automerge:\n  mode: on\n  step: medium\n', tipMoves);
  const ship = fakeShip({ outcome: 'released' });
  const { code, printed } = await printing(() =>
    runPr(['merge', '7'], gh.run, noWrite, fakeClock(), ship.after),
  );
  expect(code).toBe(0);
  // The release, then the deploy of main's tip after it, never the older merge commit.
  expect(ship.calls).toEqual(['release', 'deploy t1p']);
  const merged = printed.indexOf('Merged #7 as m3rge.');
  expect(printed.slice(merged + 1, merged + 3)).toEqual(['release: released', 'deploy: 0']);
  expect(gh.calls).toContain('git show origin/main:clutch.yaml');
  expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${head}`);
  expect(gh.calls.some((call) => call.includes('workflow') || call.startsWith('gh run'))).toBe(
    false,
  );
  expect(printed).toContain('Merged #7 as m3rge.');
  // Local CI's push mode posts main's statuses. The report never waits for them.
  expect(printed.at(-1)).toStartWith('Local CI on main at mainsha: validate success.');
});

test('under Sprig, merge skips the release and the deploy, and says the promoter ships main', async () => {
  const gh = inSession(
    'automerge:\n  mode: on\n  step: medium\nsprig:\n  land: medium\n  verified: green\n',
    tipMoves,
  );
  const ship = fakeShip({ outcome: 'released' });
  const { code, printed } = await printing(() =>
    runPr(['merge', '7'], gh.run, noWrite, fakeClock(), ship.after),
  );
  expect(code).toBe(0);
  expect(ship.calls).toEqual([]);
  expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${head}`);
  const merged = printed.indexOf('Merged #7 as m3rge.');
  expect(printed[merged + 1]).toBe(
    'Sprig is on: the promoter verifies main, moves `green` to it, then releases and deploys it. This merge does not release or deploy.',
  );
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
    const ship = fakeShip();
    const { code, printed } = await printing(() =>
      runPr(['merge', '7'], gh.run, noWrite, fakeClock(), ship.after),
    );
    expect(code).toBe(3);
    expect(ship.calls).toEqual([]);
    expect(printed.join('\n')).toContain('#7 waits for the owner.');
    // The owner opened the PR, so GitHub forbids their approval: the owner's word in the thread lifts it.
    expect(printed.join('\n')).toContain('run `bun run pr merge 7 --owner`');
    expect(printed.join('\n')).not.toContain('approve link');
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge refuses a PR that is already merged, and never releases or deploys outside its own merge', async () => {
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
  const gh = fake([trunk, merged]);
  const ship = fakeShip();
  const { code, printed } = await printing(() =>
    runPr(['merge', '17'], gh.run, noWrite, fakeClock(), ship.after),
  );
  expect(code).toBe(1);
  expect(printed).toEqual([
    '#17 is already merged. To publish, run `bun run release`; to deploy main, run `bun tools/deploy.ts deploy`.',
  ]);
  expect(ship.calls).toEqual([]);
  expect(gh.calls.some((call) => call.startsWith('gh pr merge') || call.startsWith('git'))).toBe(
    false,
  );
});

test('a failed read of main after the merge is only a note', async () => {
  const gh = mergingWithFinding(
    [],
    [['gh api repos/acme/shop/commits/main', { ok: false, err: 'HTTP 502' }]],
  );
  const { code, printed } = await printing(() =>
    runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock(), fakeShip().after),
  );
  expect(code).toBe(0);
  expect(printed.at(-1)).toStartWith('Could not read local CI on main:');
});

test('a failed release or deploy after the merge exits 1, still runs the other step, and says what to run by hand', async () => {
  for (const options of [
    { throws: 'release' },
    { outcome: 'raced' },
    { throws: 'deploy' },
    { code: 1 },
  ] as Array<Parameters<typeof fakeShip>[0]>) {
    const gh = inSession('automerge:\n  mode: on\n  step: medium\n', tipMoves);
    const ship = fakeShip(options);
    const { code, printed } = await printing(() =>
      runPr(['merge', '7'], gh.run, noWrite, fakeClock(), ship.after),
    );
    expect(code).toBe(1);
    expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${head}`);
    expect(ship.calls).toEqual(['release', 'deploy t1p']);
    const text = printed.join('\n');
    if (options?.throws) {
      expect(text).toContain(`The ${options.throws} failed: the`);
    }
    expect(text).toContain(
      'The PR is merged. Fix what the lines above name. To publish, run `bun run release`; to deploy main, run `bun tools/deploy.ts deploy`.',
    );
    // main is still reported after a failed step.
    expect(printed.at(-1)).toStartWith('Local CI on main at mainsha:');
  }
});

test('pr merge without release and deploy steps never publishes, and exits 1', async () => {
  const gh = inSession('automerge:\n  mode: on\n  step: medium\n');
  const { code, printed } = await printing(() =>
    runPr(['merge', '7'], gh.run, noWrite, fakeClock()),
  );
  expect(code).toBe(1);
  expect(printed).toContain('The release failed: this run of pr merge has no release step');
  expect(printed).toContain('The deploy failed: this run of pr merge has no deploy step');
});

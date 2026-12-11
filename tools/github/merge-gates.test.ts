import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as FakeRun from '@tools/github/fake-run';
import * as MergeFake from '@tools/github/merge-fake';
import * as Pr from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

/**
 * The gates that `pr merge` names on their own: a finished agent review of
 * the head, and the screens and the direction of a change that a user can see.
 */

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

test('merge refuses a PR whose head has no trusted agent review, with or without --owner', async () => {
  // Astra's case: a trusted validate only, no agent-review context or comment.
  const bare: [string, Partial<Result>][] = [
    [
      `gh api --paginate repos/acme/shop/commits/${MergeFake.headSha}/statuses`,
      { out: JSON.stringify({ id: 1, context: 'validate', state: 'success', creator: 'eggdev' }) },
    ],
    FakeRun.commentsOf('17'),
  ];
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = MergeFake.mergingWithFinding([], bare);
    await expect(
      Pr.runPr(args, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), FakeRun.fakeShip().after),
    ).rejects.toThrow(
      '#17 has no finished agent review of a3ad000: no review of a3ad000 from eggdev. Run `local-ci rerun acme/shop#17 agent-review` on the local CI host.',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
  // The rerun names the repository on any GitHub host.
  const enterprise = MergeFake.mergingWithFinding(
    [],
    [
      ...bare,
      MergeFake.openPr('17', MergeFake.headSha, {
        url: 'https://github.example.com/acme/shop/pull/17',
      }),
    ],
  );
  await expect(
    Pr.runPr(
      ['merge', '17'],
      enterprise.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  ).rejects.toThrow('Run `local-ci rerun acme/shop#17 agent-review` on the local CI host.');
});

test('merge refuses a head whose agent review ended in an error, as #411 and #413 did, even on the owner word', async () => {
  // Local CI posted an error status and no comment, because the host CLI was logged out.
  const errored: [string, Partial<Result>][] = [
    [
      `gh api --paginate repos/acme/shop/commits/${MergeFake.headSha}/statuses`,
      {
        out: [
          { id: 1, context: 'validate', state: 'success', creator: 'eggdev' },
          {
            id: 2,
            context: 'agent-review',
            state: 'error',
            description: 'Agent review CLI failed; check host login',
            creator: 'eggdev',
          },
        ]
          .map((status) => JSON.stringify(status))
          .join('\n'),
      },
    ],
    FakeRun.commentsOf('17'),
  ];
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = MergeFake.mergingWithFinding([], errored);
    await expect(
      Pr.runPr(args, gh.run, FakeRun.noWrite, FakeRun.fakeClock(), FakeRun.fakeShip().after),
    ).rejects.toThrow(
      '#17 has no finished agent review of a3ad000: agent-review is error on a3ad000: Agent review CLI failed; check host login. Run `local-ci rerun acme/shop#17 agent-review` on the local CI host.',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge refuses a head whose agent review has a blocking finding', async () => {
  const blocked: [string, Partial<Result>][] = [
    [
      `gh api --paginate repos/acme/shop/commits/${MergeFake.headSha}/statuses`,
      {
        out: [
          { id: 1, context: 'validate', state: 'success', creator: 'eggdev' },
          {
            id: 2,
            context: 'agent-review',
            state: 'failure',
            description: `1 blocking findings; ${FakeRun.commentUrl('17', 1)}`,
            creator: 'eggdev',
          },
        ]
          .map((status) => JSON.stringify(status))
          .join('\n'),
      },
    ],
    // The disposition says fixed, but the review of this head still finds it.
    FakeRun.commentsOf(
      '17',
      FakeRun.agentReview(MergeFake.headSha, [FakeRun.sampleFindings[0] ?? '']),
      '## Review disposition\n\n- blocking `tools/github/merge.ts`: fixed in abc1234',
    ),
  ];
  const gh = MergeFake.mergingWithFinding([], blocked);
  await expect(
    Pr.runPr(
      ['merge', '17', '--owner'],
      gh.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  ).rejects.toThrow(
    'The agent review of a3ad000 has 1 blocking finding(s). Fix each one and push, and local CI reviews the new head.',
  );
  expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});

/** The files of PR 17: one that a user sees, under a feature's web folder. */
const visibleFiles: [string, Partial<Result>] = [
  'gh api --paginate repos/{owner}/{repo}/pulls/17/files',
  { out: JSON.stringify({ filename: 'features/notes/web/notes-screen.ts', patch: '+a' }) },
];

const shotUrl = (sha: string) =>
  `https://github.com/acme/shop/raw/${sha}/${MergeFake.headSha.slice(0, 12)}/notes/home-mobile-light.png`;

test('merge refuses a user-visible change whose body shows no screens of its head, even on the owner word', async () => {
  const evidence = 'e'.repeat(40);
  const stale = 'b'.repeat(40);
  for (const body of [
    '## Intent\n\nA change.\n\n## Screens\n\n`bun run pr shots` fills this section.\n',
    `## Screens\n\n<!-- clutch-screens head=${stale} evidence=${evidence} -->\n![home](${shotUrl(evidence)})\n`,
  ]) {
    const gh = MergeFake.mergingWithFinding(
      [],
      [visibleFiles, MergeFake.openPr('17', MergeFake.headSha, { body })],
    );
    await expect(
      Pr.runPr(
        ['merge', '17', '--owner'],
        gh.run,
        FakeRun.noWrite,
        FakeRun.fakeClock(),
        FakeRun.fakeShip().after,
      ),
    ).rejects.toThrow(
      '#17 changes files that a user can see (features/notes/web/notes-screen.ts), and',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge takes a user-visible change with screens of its head, or a reason it shows nothing', async () => {
  const evidence = 'e'.repeat(40);
  for (const body of [
    `## Intent\n\nroutine: a copy fix\n\n## Screens\n\n<!-- clutch-screens head=${MergeFake.headSha} evidence=${evidence} -->\n| Phone, light | New screen | ![home](${shotUrl(evidence)}) |\n`,
    '## Screens\n\nScreens: none (the rename keeps every label)\n',
  ]) {
    const gh = MergeFake.mergingWithFinding(
      [],
      [visibleFiles, MergeFake.openPr('17', MergeFake.headSha, { body })],
    );
    expect(
      await Pr.runPr(
        ['merge', '17', '--owner'],
        gh.run,
        FakeRun.noWrite,
        FakeRun.fakeClock(),
        FakeRun.fakeShip().after,
      ),
    ).toBe(0);
    expect(gh.calls).toContain(`gh pr merge 17 --merge --match-head-commit ${MergeFake.headSha}`);
  }
});

test('merge refuses a user-visible change whose Intent names no direction, even on the owner word', async () => {
  const evidence = 'e'.repeat(40);
  const body = `## Intent\n\nA new screen.\n\n## Screens\n\n<!-- clutch-screens head=${MergeFake.headSha} evidence=${evidence} -->\n![home](${shotUrl(evidence)})\n`;
  const gh = MergeFake.mergingWithFinding(
    [],
    [visibleFiles, MergeFake.openPr('17', MergeFake.headSha, { body })],
  );
  await expect(
    Pr.runPr(
      ['merge', '17', '--owner'],
      gh.run,
      FakeRun.noWrite,
      FakeRun.fakeClock(),
      FakeRun.fakeShip().after,
    ),
  ).rejects.toThrow('and its ## Intent section names no direction.');
  expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});

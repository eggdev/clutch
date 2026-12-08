import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  agentReview,
  commentUrl,
  commentsOf,
  fakeClock,
  fakeShip,
  noWrite,
  sampleFindings,
} from '@tools/github/fake-run';
import { headSha, mergingWithFinding, openPr } from '@tools/github/merge-fake';
import { runPr } from '@tools/github/pr';
import type { Result } from '@tools/github/stack';

/** The gate that `pr merge` names on its own: a finished agent review of the head. */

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
  const bare: Array<[string, Partial<Result>]> = [
    [
      `gh api --paginate repos/acme/shop/commits/${headSha}/statuses`,
      { out: JSON.stringify({ id: 1, context: 'validate', state: 'success', creator: 'eggdev' }) },
    ],
    commentsOf('17'),
  ];
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = mergingWithFinding([], bare);
    await expect(runPr(args, gh.run, noWrite, fakeClock(), fakeShip().after)).rejects.toThrow(
      '#17 has no finished agent review of a3ad000: no review of a3ad000 from eggdev. Run `local-ci rerun acme/shop#17 agent-review` on the local CI host.',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
  // The rerun names the repository on any GitHub host.
  const enterprise = mergingWithFinding(
    [],
    [...bare, openPr('17', headSha, { url: 'https://github.example.com/acme/shop/pull/17' })],
  );
  await expect(
    runPr(['merge', '17'], enterprise.run, noWrite, fakeClock(), fakeShip().after),
  ).rejects.toThrow('Run `local-ci rerun acme/shop#17 agent-review` on the local CI host.');
});

test('merge refuses a head whose agent review ended in an error, as #411 and #413 did, even on the owner word', async () => {
  // Local CI posted an error status and no comment, because the host CLI was logged out.
  const errored: Array<[string, Partial<Result>]> = [
    [
      `gh api --paginate repos/acme/shop/commits/${headSha}/statuses`,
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
    commentsOf('17'),
  ];
  for (const args of [
    ['merge', '17'],
    ['merge', '17', '--owner'],
  ]) {
    const gh = mergingWithFinding([], errored);
    await expect(runPr(args, gh.run, noWrite, fakeClock(), fakeShip().after)).rejects.toThrow(
      '#17 has no finished agent review of a3ad000: agent-review is error on a3ad000: Agent review CLI failed; check host login. Run `local-ci rerun acme/shop#17 agent-review` on the local CI host.',
    );
    expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
  }
});

test('merge refuses a head whose agent review has a blocking finding', async () => {
  const blocked: Array<[string, Partial<Result>]> = [
    [
      `gh api --paginate repos/acme/shop/commits/${headSha}/statuses`,
      {
        out: [
          { id: 1, context: 'validate', state: 'success', creator: 'eggdev' },
          {
            id: 2,
            context: 'agent-review',
            state: 'failure',
            description: `1 blocking findings; ${commentUrl('17', 1)}`,
            creator: 'eggdev',
          },
        ]
          .map((status) => JSON.stringify(status))
          .join('\n'),
      },
    ],
    // The disposition says fixed, but the review of this head still finds it.
    commentsOf(
      '17',
      agentReview(headSha, [sampleFindings[0] ?? '']),
      '## Review disposition\n\n- blocking `tools/github/merge.ts`: fixed in abc1234',
    ),
  ];
  const gh = mergingWithFinding([], blocked);
  await expect(
    runPr(['merge', '17', '--owner'], gh.run, noWrite, fakeClock(), fakeShip().after),
  ).rejects.toThrow(
    'The agent review of a3ad000 has 1 blocking finding(s). Fix each one and push, and local CI reviews the new head.',
  );
  expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});

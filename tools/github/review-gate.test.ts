import { expect, test } from 'bun:test';

import * as AutoMergeFake from '@tools/github/auto-merge-fake';
import * as FakeRun from '@tools/github/fake-run';
import * as MergeFake from '@tools/github/merge-fake';
import * as MergeGates from '@tools/github/merge-gates';
import * as Pr from '@tools/github/pr';
import * as ReviewGate from '@tools/github/review-gate';
import * as Status from '@tools/github/status';

test('agentReviewGate defaults to enforce, accepts off and rejects invalid modes', () => {
  expect(ReviewGate.agentReviewGate('')).toBe('enforce');
  expect(ReviewGate.agentReviewGate('automerge:\n  mode: on\n')).toBe('enforce');
  expect(ReviewGate.agentReviewGate('agent_review:\n  gate: enforce\n')).toBe('enforce');
  expect(ReviewGate.agentReviewGate('agent_review:\n  gate: off\n')).toBe('off');
  expect(() => ReviewGate.agentReviewGate('agent_review:\n  gate: observe\n')).toThrow(
    'agent_review.gate in clutch.yaml is "observe". Use off, enforce.',
  );
});

test('reviewGateOf reads origin/<base>:clutch.yaml and defaults to enforce when missing', async () => {
  const off = FakeRun.fake([
    ['git show origin/main:clutch.yaml', { out: 'agent_review:\n  gate: off\n' }],
  ]);
  expect(await ReviewGate.reviewGateOf(off.run, 'main')).toBe('off');
  const missing = FakeRun.fake([
    ['git show origin/main:clutch.yaml', { ok: false, err: 'missing' }],
  ]);
  expect(await ReviewGate.reviewGateOf(missing.run, 'main')).toBe('enforce');
});

test('gateChecks leaves agent-review out of the gate when agent_review.gate is off', () => {
  const checks = [
    { name: 'validate', state: 'pass' as const, url: '' },
    { name: 'agent-review', state: 'fail' as const, url: '' },
  ];
  expect(
    Status.gateChecks(checks, ['validate'], 'enforce').gate.map((check) => check.name),
  ).toEqual(['validate', 'agent-review']);
  expect(Status.gateChecks(checks, ['validate'], 'off').gate.map((check) => check.name)).toEqual([
    'validate',
  ]);
});

test('prStatus and reviewRefusal pass without an agent review when agent_review.gate is off', async () => {
  const gh = FakeRun.fake([
    ['git show origin/main:clutch.yaml', { out: 'agent_review:\n  gate: off\n' }],
    [
      'gh pr view 7',
      {
        out: JSON.stringify({
          number: 7,
          url: 'https://github.com/eggdev/clutch/pull/7',
          state: 'OPEN',
          headRefOid: AutoMergeFake.head,
          headRefName: 'clutch/cl-123-docs',
          baseRefName: 'main',
          mergeable: 'MERGEABLE',
          mergeStateStatus: 'CLEAN',
          reviewDecision: '',
          statusCheckRollup: [
            { name: 'validate', status: 'COMPLETED', conclusion: 'SUCCESS' },
            { context: 'agent-review', state: 'ERROR' },
          ],
          body: '',
        }),
      },
    ],
    ['gh api repos/{owner}/{repo}/rules/branches/main', { out: '["validate"]' }],
    ['gh api --paginate repos/{owner}/{repo}/issues/7/comments', { out: '' }],
    ['gh api --paginate repos/{owner}/{repo}/pulls/7/files', { out: '' }],
  ]);
  const status = await Status.prStatus(gh.run, '7');
  expect(status.agentReview).toEqual({ gate: 'off', posted: false, blocking: 0, owner: 0 });
  expect(status.counts).toEqual({ pass: 1, fail: 0, pending: 0 });
  expect(status.ready).toBe(true);
  expect(MergeGates.reviewRefusal('7', status)).toBeNull();
  expect(Status.renderStatus(status)).toContain('Agent review: off (gate off).');
  expect(Status.renderStatus(status)).toContain('Ready to merge: yes');
});

test('pr merge succeeds without an agent review when origin/main sets agent_review.gate: off', async () => {
  const config = 'automerge:\n  mode: on\n  step: medium\nagent_review:\n  gate: off\n';
  const gh = AutoMergeFake.fake([
    ['git show origin/main:clutch.yaml', { out: config }],
    ['gh pr view 7 --json mergeCommit', { out: 'm3rge\n' }],
    [
      `gh api --paginate repos/eggdev/clutch/commits/${AutoMergeFake.head}/statuses`,
      { out: JSON.stringify({ id: 1, context: 'validate', state: 'success', creator: 'eggdev' }) },
    ],
    ['gh api --paginate repos/{owner}/{repo}/issues/7/comments', { out: '' }],
    MergeFake.openPr('7', AutoMergeFake.head, {
      number: 7,
      headRefName: 'clutch/cl-123-docs',
      author: { login: 'eggdev', is_bot: false },
      isDraft: false,
      statusCheckRollup: [
        { name: 'validate', status: 'COMPLETED', conclusion: 'SUCCESS' },
        { context: 'agent-review', state: 'ERROR' },
      ],
    }),
  ]);
  const ship = FakeRun.fakeShip({ outcome: 'released' });
  const { code, printed } = await MergeFake.printing(() =>
    Pr.runPr(['merge', '7'], gh.run, FakeRun.noWrite, FakeRun.fakeClock(), ship.after),
  );
  expect(code).toBe(0);
  expect(printed).toContain('Merged #7 as m3rge.');
});

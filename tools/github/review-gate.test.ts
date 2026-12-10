import { expect, test } from 'bun:test';

import { fake as judged, head } from '@tools/github/auto-merge-fake';
import { fake, fakeClock, fakeShip, noWrite } from '@tools/github/fake-run';
import { openPr, printing } from '@tools/github/merge-fake';
import { reviewRefusal } from '@tools/github/merge-gates';
import { runPr } from '@tools/github/pr';
import { agentReviewGate, reviewGateOf } from '@tools/github/review-gate';
import { gateChecks, prStatus, renderStatus } from '@tools/github/status';

test('agentReviewGate defaults to enforce, accepts off and rejects invalid modes', () => {
  expect(agentReviewGate('')).toBe('enforce');
  expect(agentReviewGate('automerge:\n  mode: on\n')).toBe('enforce');
  expect(agentReviewGate('agent_review:\n  gate: enforce\n')).toBe('enforce');
  expect(agentReviewGate('agent_review:\n  gate: off\n')).toBe('off');
  expect(() => agentReviewGate('agent_review:\n  gate: observe\n')).toThrow(
    'agent_review.gate in clutch.yaml is "observe". Use off, enforce.',
  );
});

test('reviewGateOf reads origin/<base>:clutch.yaml and defaults to enforce when missing', async () => {
  const off = fake([['git show origin/main:clutch.yaml', { out: 'agent_review:\n  gate: off\n' }]]);
  expect(await reviewGateOf(off.run, 'main')).toBe('off');
  const missing = fake([['git show origin/main:clutch.yaml', { ok: false, err: 'missing' }]]);
  expect(await reviewGateOf(missing.run, 'main')).toBe('enforce');
});

test('gateChecks leaves agent-review out of the gate when agent_review.gate is off', () => {
  const checks = [
    { name: 'validate', state: 'pass' as const, url: '' },
    { name: 'agent-review', state: 'fail' as const, url: '' },
  ];
  expect(gateChecks(checks, ['validate'], 'enforce').gate.map((check) => check.name)).toEqual([
    'validate',
    'agent-review',
  ]);
  expect(gateChecks(checks, ['validate'], 'off').gate.map((check) => check.name)).toEqual([
    'validate',
  ]);
});

test('prStatus and reviewRefusal pass without an agent review when agent_review.gate is off', async () => {
  const gh = fake([
    ['git show origin/main:clutch.yaml', { out: 'agent_review:\n  gate: off\n' }],
    [
      'gh pr view 7',
      {
        out: JSON.stringify({
          number: 7,
          url: 'https://github.com/eggdev/clutch/pull/7',
          state: 'OPEN',
          headRefOid: head,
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
  const status = await prStatus(gh.run, '7');
  expect(status.agentReview).toEqual({ gate: 'off', posted: false, blocking: 0, owner: 0 });
  expect(status.counts).toEqual({ pass: 1, fail: 0, pending: 0 });
  expect(status.ready).toBe(true);
  expect(reviewRefusal('7', status)).toBeNull();
  expect(renderStatus(status)).toContain('Agent review: off (gate off).');
  expect(renderStatus(status)).toContain('Ready to merge: yes');
});

test('pr merge succeeds without an agent review when origin/main sets agent_review.gate: off', async () => {
  const config = 'automerge:\n  mode: on\n  step: medium\nagent_review:\n  gate: off\n';
  const gh = judged([
    ['git show origin/main:clutch.yaml', { out: config }],
    ['gh pr view 7 --json mergeCommit', { out: 'm3rge\n' }],
    [
      `gh api --paginate repos/eggdev/clutch/commits/${head}/statuses`,
      { out: JSON.stringify({ id: 1, context: 'validate', state: 'success', creator: 'eggdev' }) },
    ],
    ['gh api --paginate repos/{owner}/{repo}/issues/7/comments', { out: '' }],
    openPr('7', head, {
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
  const ship = fakeShip({ outcome: 'released' });
  const { code, printed } = await printing(() =>
    runPr(['merge', '7'], gh.run, noWrite, fakeClock(), ship.after),
  );
  expect(code).toBe(0);
  expect(printed).toContain('Merged #7 as m3rge.');
});

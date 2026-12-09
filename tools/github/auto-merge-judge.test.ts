import { expect, test } from 'bun:test';

import { trunkConfig } from '@tools/github/auto-merge';
import {
  app,
  ciUser,
  comments,
  decide,
  facts,
  fake,
  head,
  merges,
} from '@tools/github/auto-merge-fake';
import { blockers, dryRunComment, steps } from '@tools/github/auto-merge-rules';
import type { Result } from '@tools/github/stack';

test('a person-opened PR on a feature branch is refused and never commented', async () => {
  const person = fake([], { headRefName: 'feature/x' });
  expect(await decide(person, { mode: 'dry-run', step: 'medium' })).toEqual([
    'Not judged: A person opened this pull request from a branch that is not an agent branch. Open it from a `clutch/cl-NNN-<slug>` branch with `bun run pr open`.',
  ]);
  expect([...merges(person.calls), ...comments(person.calls)]).toEqual([]);
});

test('a bot-authored PR on a feature branch merges at the step low like an agent PR', async () => {
  const gh = fake([], { headRefName: 'feature/x', author: app });
  expect(await decide(gh, { mode: 'on', step: 'low' })).toEqual([
    'Would auto-merge at the step low.\nMerged.',
  ]);
  expect(merges(gh.calls)).toEqual([`gh pr merge 7 --merge --match-head-commit ${head}`]);
});

/** A check run that fails validate on the default branch's head, `mainsha`. */
const redMain: [string, Partial<Result>] = [
  'gh api --paginate repos/eggdev/clutch/commits/mainsha',
  {
    out: JSON.stringify({
      id: 9,
      context: 'validate',
      state: 'failure',
      creator: 'eggdev',
    }),
  },
];

test('a revert of an auto-merged PR merges at every step while main is red', async () => {
  const gh = fake(
    [['gh api --paginate repos/eggdev/clutch/issues/5/comments', { out: '901\n' }], redMain],
    { headRefName: 'revert/5', author: app },
  );
  expect(await decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would auto-merge at the step bots.\nMerged.',
  ]);
  expect(merges(gh.calls)).toEqual([`gh pr merge 7 --merge --match-head-commit ${head}`]);
});

test('a revert PR that the local CI login opened is judged as a revert, and one from another person is not', async () => {
  const mine = fake(
    [['gh api --paginate repos/eggdev/clutch/issues/5/comments', { out: '901\n' }]],
    { headRefName: 'revert/5', author: { login: ciUser, is_bot: false } },
  );
  expect(await decide(mine, { mode: 'on', step: 'medium' })).toEqual([
    'Would auto-merge at the step medium.\nMerged.',
  ]);
  const other = fake([], { headRefName: 'revert/5', author: { login: 'mallory', is_bot: false } });
  expect(await decide(other, { mode: 'on', step: 'medium' })).toEqual([
    'Not judged: The author of the revert branch is not a bot.',
  ]);
});

test('a revert of a PR that a person merged waits for a person', async () => {
  const gh = fake([], { headRefName: 'revert/5', author: app });
  expect(await decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- #5 was not merged by auto-merge, so a person merges its revert.',
  ]);
  expect(merges(gh.calls)).toEqual([]);
  expect(comments(gh.calls)).toEqual([]);
});

test('a revert whose own risk tier is high does not merge, even of an auto-merged PR', async () => {
  const gh = fake(
    [
      ['gh api --paginate repos/eggdev/clutch/issues/5/comments', { out: '901\n' }],
      ['bun tools/clutch.ts risk', { out: '{"tier":"high"}' }],
    ],
    { headRefName: 'revert/5', author: app },
  );
  expect(await decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- The risk tier is high, not low or medium.',
  ]);
  expect(merges(gh.calls)).toEqual([]);
});

test('a revert skips the red-main reason but keeps its other reasons', () => {
  const reverting = { headRefName: 'revert/5', author: app };
  expect(blockers(facts({ mainRed: ['validate'] }, reverting), 'bots')).toEqual([]);
  expect(
    blockers(
      facts({ mainRed: ['validate'], weakerJourneys: ['It lowers a budget.'] }, reverting),
      'bots',
    ),
  ).toEqual(['A journey gets weaker, so the owner decides: It lowers a budget.']);
  expect(
    blockers(facts({ mainRed: ['validate'], checks: { validate: 'pending' } }, reverting), 'bots'),
  ).toEqual(['The required check validate is pending.']);
});

test('on at the last step posts no dry-run comment', async () => {
  const gh = fake([['bun tools/clutch.ts risk', { out: '{"tier":"high"}' }]]);
  expect(await decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- The risk tier is high, not low or medium.\nNo dry-run comment: the step medium is the last.',
  ]);
  expect(comments(gh.calls)).toEqual([]);
  expect(merges(gh.calls)).toEqual([]);
});

test('a medium gardening PR may merge at the step bots', async () => {
  const gh = fake([['bun tools/clutch.ts risk', { out: '{"tier":"medium"}' }]], {
    headRefName: 'gardening/friction-1',
    author: app,
  });
  expect(await decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would auto-merge at the step bots.\nMerged.',
  ]);
  expect(merges(gh.calls)).toHaveLength(1);
});

test('a high gardening PR is refused, as not low or medium', async () => {
  const gh = fake([['bun tools/clutch.ts risk', { out: '{"tier":"high"}' }]], {
    headRefName: 'gardening/friction-1',
    author: app,
  });
  expect(await decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    "Would not auto-merge at the step bots:\n- The gardening PR's risk tier is high, not low or medium.",
  ]);
  expect(merges(gh.calls)).toEqual([]);
});

test('a named contract break holds a PR at any tier for the owner, and the owner approval lifts it', () => {
  const reason = 'The contract snapshot names the break Note.title. The owner agrees to a break.';
  for (const step of steps) {
    const broken = facts({
      tier: step === 'bots' ? 'one-way-door' : 'low',
      breaks: ['Note.title'],
    });
    expect(blockers(broken, step)).toContain(reason);
    expect(blockers({ ...broken, ownerApproved: true }, step)).toEqual([]);
  }
  expect(blockers(facts({ breaks: [] }), 'low')).toEqual([]);
  expect(
    dryRunComment(facts({ breaks: ['Note.title'], ownerApproved: true }), [], 'low'),
  ).toContain('- Contract breaks the owner agreed to: `Note.title`');
});

test('a major change holds a PR at any tier for the owner, and the owner approval lifts it', () => {
  const why = 'its title has "!" before the colon';
  const reason = `The change is major: ${why}. The owner signs off a major change.`;
  for (const step of steps) {
    const major = facts({ tier: step === 'bots' ? 'one-way-door' : 'low', major: [why] });
    expect(blockers(major, step)).toContain(reason);
    expect(blockers({ ...major, ownerApproved: true }, step)).toEqual([]);
  }
  expect(blockers(facts({ major: [] }), 'low')).toEqual([]);
  expect(dryRunComment(facts({ major: [why], ownerApproved: true }), [], 'low')).toContain(
    `- Major change the owner approved: ${why}`,
  );
});

// Guards the revert of #282, which held a medium PR that changed a check script
// unless its issue named the file. The judge reads the tier, not the file, so
// such a PR merges at the step medium.
test('a medium PR that changes a check script merges with no guardrail hold', async () => {
  const gh = fake(
    [
      ['bun tools/clutch.ts risk', { out: '{"tier":"medium"}' }],
      [
        'gh api --paginate repos/eggdev/clutch/pulls/7/files',
        { out: JSON.stringify({ filename: 'tools/check-scope.ts', patch: '-a\n+b' }) },
      ],
    ],
    { headRefName: 'clutch/cl-123-check-scope', author: app },
  );
  expect(await decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would auto-merge at the step medium.\nMerged.',
  ]);
  expect(merges(gh.calls)).toEqual([`gh pr merge 7 --merge --match-head-commit ${head}`]);
});

test('a failed or running native journey holds, and a skipped one does not', () => {
  expect(blockers(facts({ native: { 'native-ios': 'skipped' } }), 'medium')).toEqual([]);
  expect(blockers(facts({ native: { 'native-ios': 'failure' } }), 'medium')).toEqual([
    'The native journey native-ios is failure.',
  ]);
});

test('a check that runs only after the merge holds merges while it is red on main', async () => {
  const gh = fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/commits/mainsha',
        {
          out: [
            { id: 8, context: 'validate', state: 'success', creator: 'eggdev' },
            { id: 9, context: 'journeys', state: 'failure', creator: 'eggdev' },
          ]
            .map((status) => JSON.stringify(status))
            .join('\n'),
        },
      ],
    ],
    { headRefName: 'gardening/2026-11-02', author: app },
  );
  const [line] = await decide(gh, { mode: 'on', step: 'bots', mainChecks: ['journeys'] });
  expect(line).toContain('The check journeys is red on main.');
  expect(merges(gh.calls)).toEqual([]);
  // Without journeys in sprig.main_checks, only the required checks hold merges.
  const plain = fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/commits/mainsha',
        {
          out: JSON.stringify({ id: 9, context: 'journeys', state: 'failure', creator: 'eggdev' }),
        },
      ],
    ],
    { headRefName: 'gardening/2026-11-02', author: app },
  );
  const [merged] = await decide(plain, { mode: 'on', step: 'bots' });
  expect(merged).not.toContain('is red on main');
});

test('the judge reads sprig.main_checks from the default branch with its automerge settings', async () => {
  const gh = fake([
    [
      'git show origin/main:clutch.yaml',
      {
        out: 'automerge:\n  mode: on\n  step: low\nsprig:\n  land: medium\n  main_checks: [journeys, sast]\n',
      },
    ],
  ]);
  expect(await trunkConfig(gh.run, 'main')).toEqual({
    mode: 'on',
    step: 'low',
    mainChecks: ['journeys', 'sast'],
  });
});

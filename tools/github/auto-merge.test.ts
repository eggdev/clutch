import { expect, test } from 'bun:test';

import {
  agent,
  app,
  comments,
  decide,
  facts,
  fake,
  head,
  merges,
} from '@tools/github/auto-merge-fake';
import {
  blockers,
  dryRunComment,
  enabledMarker,
  isAgentPr,
  isScheduledBranch,
  marker,
  nextStep,
  noVerdictYet,
  reactionRequest,
} from '@tools/github/auto-merge-rules';

test('each step takes the PRs of the steps before it', () => {
  const renovate = facts({ tier: 'one-way-door' }, { headRefName: 'renovate/x', author: app });
  const low = facts();
  const medium = facts({ tier: 'medium' });
  const high = facts({ tier: 'high' });
  expect([renovate, low, medium, high].map((item) => blockers(item, 'bots').length === 0)).toEqual([
    true,
    false,
    false,
    false,
  ]);
  expect([renovate, low, medium, high].map((item) => blockers(item, 'low').length === 0)).toEqual([
    true,
    true,
    false,
    false,
  ]);
  expect(
    [renovate, low, medium, high].map((item) => blockers(item, 'medium').length === 0),
  ).toEqual([true, true, true, false]);
  expect(blockers(low, 'bots')).toEqual([
    'Agent PRs auto-merge from the step low. The step is bots.',
  ]);
  expect(blockers(high, 'medium')).toEqual(['The risk tier is high, not low or medium.']);
  expect(nextStep('bots')).toBe('low');
  expect(nextStep('medium')).toBe('medium');
});

test('a bot branch needs a bot author and a diff that passes the bot rule', () => {
  expect(blockers(facts({}, { headRefName: 'renovate/x', author: agent }), 'medium')).toEqual([
    'The author of the renovate branch is not a bot.',
  ]);
  expect(blockers(facts({}, { headRefName: 'revert/5', author: agent }), 'medium')).toEqual([
    'The author of the revert branch is not a bot.',
  ]);
  expect(
    blockers(
      facts(
        { botProblems: ['tools/x.ts is not a dependency file.'] },
        { headRefName: 'renovate/x', author: app },
      ),
      'bots',
    ),
  ).toEqual(['tools/x.ts is not a dependency file.']);
});

test('a bot-authored PR on any branch is an agent PR, and a clutch/cl- branch still is', () => {
  const botOpened = facts({}, { headRefName: 'feature/x', author: app });
  expect(isAgentPr(botOpened.pr)).toBe(true);
  expect(blockers(botOpened, 'low')).toEqual([]);
  expect(blockers(botOpened, 'bots')).toEqual([
    'Agent PRs auto-merge from the step low. The step is bots.',
  ]);
  expect(isAgentPr(facts().pr)).toBe(true);
});

test('a person-opened PR is refused, whatever its branch', () => {
  const person = blockers(facts({}, { headRefName: 'feature/x' }), 'medium');
  expect(person).toEqual([
    'A person opened this pull request from a branch that is not an agent branch. Open it from a `clutch/cl-NNN-<slug>` branch with `bun run pr open`.',
  ]);
  expect(isAgentPr(facts({}, { headRefName: 'feature/x' }).pr)).toBe(false);
});

test('a project branchPrefix and security/ maintenance branches count as agent PRs without clutch/cl-', () => {
  const shopPr = facts({ branchPrefix: 'shop/shop-' }, { headRefName: 'shop/shop-101-cart' });
  expect(isAgentPr(shopPr.pr, 'shop/shop-')).toBe(true);
  expect(blockers(shopPr, 'low')).toEqual([]);
  expect(isAgentPr(facts({}, { headRefName: 'clutch/cl-101-cart' }).pr, 'shop/shop-')).toBe(false);
  expect(
    blockers(facts({ branchPrefix: 'shop/shop-' }, { headRefName: 'feature/x' }), 'medium'),
  ).toEqual([
    'A person opened this pull request from a branch that is not an agent branch. Open it from a `shop/shop-NNN-<slug>` branch with `bun run pr open`.',
  ]);
  const securityPr = facts(
    { branchPrefix: 'shop/shop-' },
    { headRefName: 'security/2026-12-02-deps' },
  );
  expect(isAgentPr(securityPr.pr, 'shop/shop-')).toBe(true);
  expect(blockers(securityPr, 'low')).toEqual([]);
});

test('a scheduled security or gardening PR is recognized, and a gardening PR still meets the bot rule', () => {
  const session = { login: 'clutch-ci', is_bot: false };
  const gardening = { headRefName: 'gardening/2026-12-02', author: session };
  // The local CI login of a scheduled session may open a gardening PR, as it may a revert.
  expect(blockers(facts({ trusted: 'clutch-ci' }, gardening), 'bots')).toEqual([]);
  expect(
    blockers(
      facts({ trusted: 'clutch-ci', botProblems: ['It adds a review rule.'] }, gardening),
      'medium',
    ),
  ).toEqual(['It adds a review rule.']);
  // Any other person, or an undated gardening branch, is still held.
  expect(
    blockers(facts({ trusted: 'clutch-ci' }, { ...gardening, author: agent }), 'bots'),
  ).toEqual(['The author of the gardening branch is not a bot.']);
  expect(
    blockers(
      facts({ trusted: 'clutch-ci' }, { headRefName: 'gardening/tidy', author: session }),
      'bots',
    ),
  ).toEqual(['The author of the gardening branch is not a bot.']);
  // A bot's gardening PR passes as before.
  expect(blockers(facts({}, { headRefName: 'gardening/2026-12-02', author: app }), 'bots')).toEqual(
    [],
  );
  expect(isScheduledBranch('security/2026-12-02')).toBe(true);
  expect(isScheduledBranch('gardening/2026-12-02-docs')).toBe(true);
  expect(isScheduledBranch('gardening/tidy')).toBe(false);
  expect(isScheduledBranch('security/20261202')).toBe(false);
});

test('every failed condition gives its own reason, and a red main blocks everything', () => {
  expect(
    blockers(
      facts(
        {
          tier: 'medium',
          checks: { validate: 'failure', 'agent-review': 'missing' },
          mainRed: ['validate'],
        },
        { isDraft: true, baseRefName: 'clutch/cl-122-lower' },
      ),
      'low',
    ),
  ).toEqual([
    'The pull request is a draft.',
    'The base is clutch/cl-122-lower, not main. A stacked PR waits.',
    'The risk tier is medium, not low.',
    'The required check validate is failure.',
    'The required check agent-review is missing.',
    'The required check validate is red on main. Nothing merges until it is green.',
  ]);
});

test('each dry-run comment carries the marker, the verdict, the step and the reaction request', () => {
  const would = dryRunComment(facts(), [], 'low');
  expect(would.startsWith(marker(head))).toBe(true);
  expect(would).toContain('this pull request would auto-merge at a1b2c3d.\n\nAt the step `low`:');
  expect(would.split('\n').at(-1)).toBe(reactionRequest);
  const wouldNot = dryRunComment(facts(), ['The risk tier is medium, not low.'], 'low');
  expect(wouldNot).toContain('would not auto-merge at a1b2c3d.');
  expect(wouldNot).toContain('- The risk tier is medium, not low.');
  expect(wouldNot.startsWith(marker(head))).toBe(true);
  expect(wouldNot.split('\n').at(-1)).toBe(reactionRequest);
});

test('no verdict while a required check runs or for a draft or a non-agent branch', () => {
  expect(noVerdictYet(facts())).toBeUndefined();
  // A finished check, even a failed or skipped one, is no reason to wait.
  expect(
    noVerdictYet(facts({ checks: { validate: 'failure', 'agent-review': 'skipped' } })),
  ).toBeUndefined();
  expect(noVerdictYet(facts({ checks: { validate: 'pending', 'agent-review': 'missing' } }))).toBe(
    'Waiting for validate, agent-review to finish.',
  );
  expect(noVerdictYet(facts({}, { isDraft: true }))).toBe(
    'The pull request is not an open, ready agent PR.',
  );
  expect(noVerdictYet(facts({}, { headRefName: 'fix/typo' }))).toBe(
    'The pull request is not an open, ready agent PR.',
  );
});

test('on at the step bots queues a Renovate PR with a version-only diff, and says so once', async () => {
  const renovate = { headRefName: 'renovate/all-minor', author: app };
  const gh = fake([['bun tools/clutch.ts risk', { out: '{"tier":"one-way-door"}' }]], renovate);
  expect(await decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would auto-merge at the step bots.\nMerged.',
  ]);
  expect(merges(gh.calls)).toEqual([`gh pr merge 7 --merge --match-head-commit ${head}`]);
  expect(comments(gh.calls)).toHaveLength(1);
  expect(comments(gh.calls)[0]).toContain(enabledMarker('bots', head));
  const again = fake(
    [
      ['bun tools/clutch.ts risk', { out: '{"tier":"one-way-door"}' }],
      [
        'gh api --paginate repos/eggdev/clutch/issues/7/comments',
        { out: enabledMarker('bots', head) },
      ],
    ],
    renovate,
  );
  await decide(again, { mode: 'on', step: 'bots' });
  expect(comments(again.calls)).toEqual([]);
});

test('on never queues a Renovate PR that changes more than versions', async () => {
  const gh = fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/pulls/7/files',
        { out: JSON.stringify({ filename: 'tools/x.ts', patch: '+x' }) },
      ],
    ],
    { headRefName: 'renovate/all-minor', author: app },
  );
  expect(await decide(gh, { mode: 'on', step: 'medium' })).toEqual([
    'Would not auto-merge at the step medium:\n- tools/x.ts is not a dependency file.',
  ]);
  expect(merges(gh.calls)).toEqual([]);
});

test('on never queues while a required check is red on main', async () => {
  const gh = fake(
    [
      [
        'gh api --paginate repos/eggdev/clutch/commits/mainsha',
        {
          out: JSON.stringify({
            id: 9,
            context: 'validate',
            state: 'failure',
            creator: 'eggdev',
          }),
        },
      ],
    ],
    { headRefName: 'gardening/2026-11-02', author: app },
  );
  const [line] = await decide(gh, { mode: 'on', step: 'bots' });
  expect(line).toContain('The required check validate is red on main.');
  expect(merges(gh.calls)).toEqual([]);
});

test('on at the step bots leaves an agent PR to a person, and comments the low verdict', async () => {
  const gh = fake();
  expect(await decide(gh, { mode: 'on', step: 'bots' })).toEqual([
    'Would not auto-merge at the step bots:\n- Agent PRs auto-merge from the step low. The step is bots.\nPosted the dry-run comment for the step low.',
  ]);
  expect(merges(gh.calls)).toEqual([]);
  expect(comments(gh.calls)[0]).toContain('this pull request would auto-merge at a1b2c3d.');
  expect(comments(gh.calls)[0]).toContain('At the step `low`:');
});

test('on at the step low queues a low-risk agent PR, and medium takes a medium one', async () => {
  const low = fake();
  await decide(low, { mode: 'on', step: 'low' });
  expect(merges(low.calls)).toEqual([`gh pr merge 7 --merge --match-head-commit ${head}`]);
  const medium = fake([['bun tools/clutch.ts risk', { out: '{"tier":"medium"}' }]]);
  await decide(medium, { mode: 'on', step: 'low' });
  expect(merges(medium.calls)).toEqual([]);
  await decide(medium, { mode: 'on', step: 'medium' });
  expect(merges(medium.calls)).toEqual([`gh pr merge 7 --merge --match-head-commit ${head}`]);
});

test('a deleted journey holds a green PR, and a model finding does not', async () => {
  const held = fake([
    ['git merge-base', { out: 'b4se\n' }],
    ['git diff --name-status', { out: 'D\tfeatures/a/journeys/b.pw.ts\n' }],
  ]);
  const lines = await decide(held, { mode: 'on', step: 'medium' });
  expect(merges(held.calls)).toEqual([]);
  expect(lines[0]).toContain('A journey gets weaker, so the owner decides');
  const flagged = fake([
    [
      'gh api --paginate repos/eggdev/clutch/issues/7/comments',
      {
        out: JSON.stringify({
          id: 9,
          url: 'https://github.com/eggdev/clutch/pull/7#issuecomment-9',
          body: `## Agent review\n<!-- clutch-agent-review -->\nHead: ${head}\n- owner \`tools/file-size-budgets.json:3\`: Owner findings: weaker check: It lowers a budget.`,
        }),
      },
    ],
  ]);
  await decide(flagged, { mode: 'on', step: 'medium' });
  expect(merges(flagged.calls)).toHaveLength(1);
});

test('dry-run comments the verdict at its step, once per head, and merges nothing', async () => {
  const gh = fake();
  expect(await decide(gh, { mode: 'dry-run', step: 'low' })).toEqual([
    'Would auto-merge at the step low.\nPosted the dry-run comment for the step low.',
  ]);
  expect(merges(gh.calls)).toEqual([]);
  const seen = fake([
    ['gh api --paginate repos/eggdev/clutch/issues/7/comments', { out: marker(head) }],
  ]);
  expect(await decide(seen, { mode: 'dry-run', step: 'low' })).toEqual([
    'Would auto-merge at the step low.\nThe dry-run comment for this head is already there.',
  ]);
});

test('a moved head or off mode acts on nothing', async () => {
  const moved = fake([], { headRefOid: 'ffff' });
  expect(await decide(moved, { mode: 'on', step: 'medium' })).toEqual([
    `The head moved from ${head} to ffff. Judge the new head.`,
  ]);
  expect(moved.calls.some((call) => call.startsWith('bun tools/clutch.ts risk'))).toBe(false);
  const off = fake();
  expect(await decide(off, { mode: 'off', step: 'medium' })).toEqual([
    'Would auto-merge at the step medium.',
  ]);
  expect([...merges(off.calls), ...comments(off.calls)]).toEqual([]);
});

test('the enabled marker keeps the form that clutch metrics reads', () => {
  // apps/cli/src/metrics/pulls.ts matches this form to count merges by step. Change both together.
  for (const step of ['bots', 'low', 'medium'] as const) {
    expect(enabledMarker(step, 'a1b2c3d4e5f6')).toMatch(
      /^<!-- automerge-enabled:(bots|low|medium):[0-9a-f]+ -->$/u,
    );
  }
});

test('no dry-run comment while a required check is still running', async () => {
  const running = fake([
    [
      'gh api --paginate repos/eggdev/clutch/commits/a1b2',
      {
        out: JSON.stringify({
          id: 1,
          context: 'validate',
          state: 'pending',
          creator: 'eggdev',
        }),
      },
    ],
  ]);
  const [line] = await decide(running, { mode: 'dry-run', step: 'low' });
  expect(line).toContain('- The required check validate is pending.');
  expect(line).toEndWith('No dry-run comment: Waiting for validate to finish.');
  expect([...merges(running.calls), ...comments(running.calls)]).toEqual([]);
});

test('a same-named status from another login is no proof, so local CI decides', async () => {
  const spoofed = fake([
    [
      'gh api --paginate repos/eggdev/clutch/commits/a1b2',
      {
        out: [
          {
            id: 1,
            context: 'validate',
            state: 'failure',
            creator: 'eggdev',
          },
          { id: 9, context: 'validate', state: 'success', creator: 'someone-else' },
          {
            id: 3,
            context: 'agent-review',
            state: 'success',
            creator: 'eggdev',
          },
        ]
          .map((line) => JSON.stringify(line))
          .join('\n'),
      },
    ],
  ]);
  const [line] = await decide(spoofed, { mode: 'on', step: 'low' });
  expect(line).toContain('- The required check validate is failure.');
  expect(merges(spoofed.calls)).toEqual([]);
});

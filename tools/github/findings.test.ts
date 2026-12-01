import { expect, test } from 'bun:test';

import { parseReview } from '@tools/github/agent-review';
import type { AgentReview } from '@tools/github/agent-review';
import { agentReview, commentsOf, fake, fakeClock, noWrite, trunk } from '@tools/github/fake-run';
import {
  dispositionHeading,
  findingsOf,
  latestDisposition,
  prFindings,
  renderFindings,
  unanswered,
} from '@tools/github/findings';
import { runPr } from '@tools/github/pr';

const head = 'a3ad000000000000000000000000000000000000';
const old = 'bbd1111000000000000000000000000000000000';

/** The review of the earlier head and of the head, as local agent review posts them. */
const bodies = [
  agentReview(old, [
    '- blocking `docs/a.md:3`: Docs move with the behavior: docs did not move. Add the page.',
    '- owner `tools/x.ts:9`: Owner findings: weaker check: a new escape hatch.',
  ]),
  agentReview(head, [
    '- owner `tools/x.ts:10`: Owner findings: weaker check: still a hatch.',
    '- note `ci.yml:1`: A changed guardrail file: stronger.',
  ]),
];

const reviews = bodies.map((body, index) => parseReview(body, index + 1)) as Array<AgentReview>;

test('a review comment parses by its marker and head line, and anything else is no review', () => {
  expect(reviews[1]).toEqual({
    id: 2,
    url: '',
    author: '',
    head,
    findings: [
      {
        level: 'owner',
        path: 'tools/x.ts',
        line: 10,
        rule: 'Owner findings',
        message: 'weaker check: still a hatch.',
      },
      {
        level: 'note',
        path: 'ci.yml',
        line: 1,
        rule: 'A changed guardrail file',
        message: 'stronger.',
      },
    ],
  });
  expect(parseReview(agentReview(head))?.findings).toEqual([]);
  // The posted comment escapes punctuation as HTML entities, as on #377.
  const escaped = parseReview(
    agentReview(head, [
      '- owner `a.ts:60`: Owner findings: hard core&#58; the gate&#39;s proof&#44; weaker.',
    ]),
  );
  expect(escaped?.findings[0]).toMatchObject({
    rule: 'Owner findings',
    message: "hard core: the gate's proof, weaker.",
  });
  expect(parseReview(`## Agent review\nHead: ${head}\n- note \`a:1\`: R: m`)).toBeNull();
  // A one-line summary may come first, as local CI writes it.
  const summed = parseReview(
    agentReview(head, ['', 'The PR is fine&#46;', '', '- note `a.ts:2`: Rule: small.']),
  );
  expect(summed?.malformed).toBeUndefined();
  expect(summed?.findings).toHaveLength(1);
});

test('a marked comment in any other shape is malformed, so no reader trusts it', () => {
  const malformed = (lines: Array<string>, body = agentReview(head, lines)) =>
    parseReview(body)?.malformed;
  // The case from review: a finding with no rule separator.
  expect(malformed(['- blocking `a.ts:1`: Broken authorization'])).toBe(
    'this line is not a finding: - blocking `a.ts:1`: Broken authorization',
  );
  expect(malformed(['- note `a.ts:2`: Rule: fine.', 'And one more thing.'])).toBe(
    'this line is not a finding: And one more thing.',
  );
  expect(malformed(['- blocking `a.ts:1`: Rule: a bug.', 'No findings.'])).toBe(
    'it says "No findings." after other lines',
  );
  expect(malformed([], `## Agent review\n<!-- clutch-agent-review -->\nHead: ${head}`)).toBe(
    'it has no findings list and no "No findings." line',
  );
  expect(malformed([], '## Agent review\n<!-- clutch-agent-review -->\nHead: abc1234')).toBe(
    'line 3 is not "Head: <sha>"',
  );
});

test('findings group by file and level, across heads, and keep earlier heads', () => {
  const found = findingsOf(reviews, head, '');
  expect(found.map((item) => [item.level, item.path, item.heads, item.current])).toEqual([
    ['blocking', 'docs/a.md', [old], false],
    ['owner', 'tools/x.ts', [old, head], true],
    ['note', 'ci.yml', [head], true],
  ]);
  expect(found[0]?.summary).toBe('Docs move with the behavior: docs did not move.');
  expect(unanswered(found)).toHaveLength(3);
});

test('a disposition line answers a finding by its path and level', () => {
  const disposition = latestDisposition([
    `${dispositionHeading}\n\n- blocking docs/a.md: an old answer`,
    'an unrelated comment',
    `${dispositionHeading}\n\n- blocking \`docs/a.md\`: fixed in abc1234\n- owner \`tools/x.ts\`: waits for the owner: approve the hatch\n- note ci.yml mentioned with its level`,
  ]);
  const found = findingsOf(reviews, head, disposition);
  expect(found.map((item) => item.disposition)).toEqual([
    '- blocking `docs/a.md`: fixed in abc1234',
    '- owner `tools/x.ts`: waits for the owner: approve the hatch',
    '- note ci.yml mentioned with its level',
  ]);
  expect(
    findingsOf(reviews, head, `${dispositionHeading}\n- ci.yml: ok`)[2]?.disposition,
  ).toBeNull();
});

const blockingAnswer = (line: string) =>
  findingsOf(reviews, head, `${dispositionHeading}\n${line}`)[0]?.disposition ?? null;

test('only a fix answers a blocking finding', () => {
  expect(blockingAnswer('- blocking docs/a.md: not fixed: it is fine')).toBeNull();
  expect(blockingAnswer('- blocking docs/a.md: waits for the owner')).toBeNull();
  expect(blockingAnswer('- blocking docs/a.md: not fixed in this PR')).toBeNull();
  expect(blockingAnswer('- blocking docs/a.md: fixed in abc1234')).toBe(
    '- blocking docs/a.md: fixed in abc1234',
  );
});

test('the report names each finding, and gives a template for the unanswered ones', () => {
  const text = renderFindings(findingsOf(reviews, head, ''));
  expect(text).toContain(
    '- blocking docs/a.md (only on bbd1111): Docs move with the behavior: docs did not move.',
  );
  expect(text).toContain('NO FIX: a blocking finding is answered only by "fixed in <sha>"');
  expect(text).toContain('NO DISPOSITION');
  expect(text).toContain('- blocking `docs/a.md`: fixed in <sha>\n');
  expect(text).toContain('3 finding(s) have no disposition.');
  expect(text).toContain('- owner `tools/x.ts`: fixed in <sha>');
  expect(renderFindings([])).toBe('Agent review left no finding on this PR.');
});

/** `gh` for PR 17 with the reviews above, then `notes`, as its PR comments. */
function prWith(notes: Array<string>) {
  return fake([
    ['gh api user', { out: 'eggdev\n' }],
    trunk,
    ['gh pr view 17 --json headRefOid', { out: `${head}\n` }],
    commentsOf('17', ...bodies, ...notes),
  ]);
}

test('pr findings --check fails until each finding has a disposition', async () => {
  expect(await prFindings(prWith([]).run, '17')).toHaveLength(3);
  expect(await runPr(['findings', '17', '--check'], prWith([]).run, noWrite, fakeClock())).toBe(1);
  const answered = `${dispositionHeading}\n- blocking docs/a.md: fixed in abc\n- owner tools/x.ts: waits for the owner\n- note ci.yml: no action, it says the check got stronger`;
  expect(
    await runPr(['findings', '17', '--check'], prWith([answered]).run, noWrite, fakeClock()),
  ).toBe(0);
  expect(await runPr(['findings', '17'], prWith([]).run, noWrite, fakeClock())).toBe(0);
});

test('merge refuses a PR with a finding that has no disposition, and names the command', async () => {
  const gh = fake([
    trunk,
    [
      'gh pr view 17 --json baseRefName',
      {
        out: JSON.stringify({
          baseRefName: 'main',
          headRefName: 'cl-1',
          headRefOid: head,
          reviewDecision: '',
          mergeStateStatus: 'CLEAN',
          reviewRequests: [],
          latestReviews: [],
        }),
      },
    ],
    ['gh pr view 17 --json headRefOid', { out: `${head}\n` }],
    commentsOf('17', ...bodies),
    ['gh api user', { out: 'eggdev\n' }],
  ]);
  const refusal = runPr(['merge', '17'], gh.run, noWrite, fakeClock());
  await expect(refusal).rejects.toThrow('#17 has 3 agent review finding(s) with no disposition');
  await expect(runPr(['merge', '17'], gh.run, noWrite, fakeClock())).rejects.toThrow(
    'bun run pr findings 17',
  );
  expect(gh.calls.some((call) => call.startsWith('gh pr merge'))).toBe(false);
});

test('pr findings refuses a malformed review, which may hide a finding', async () => {
  const gh = prWith([agentReview(head, ['- blocking `a.ts:1`: Broken authorization'])]);
  await expect(prFindings(gh.run, '17')).rejects.toThrow(
    'is malformed: this line is not a finding: - blocking `a.ts:1`: Broken authorization',
  );
});

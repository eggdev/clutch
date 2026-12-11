import { expect, test } from 'bun:test';

import * as GithubAgentReview from '@tools/github/agent-review';
import type { AgentReview } from '@tools/github/agent-review';
import * as FakeRun from '@tools/github/fake-run';
import * as OwnerFindingsDigest from '@tools/github/owner-findings-digest';
import type { Merged, Pull } from '@tools/github/owner-findings-digest';
import type { Run } from '@tools/github/stack';

const repo = 'acme/tools';
const head1 = 'c0ffee0000000000000000000000000000000001';

const pull = (number: number, mergedAt: string, title = `PR ${number}`): Pull => ({
  number,
  title,
  url: `https://github.com/${repo}/pull/${number}`,
  headRefOid: head1,
  mergedAt,
});

const review = (head: string, findings: string[], id = 1) =>
  GithubAgentReview.parseReview(
    FakeRun.agentReview(head, findings),
    id,
    `https://github.com/${repo}/pull/1#issuecomment-${id}`,
  ) as AgentReview;

test('findingsOf keeps only the owner findings of the latest review of the head', () => {
  const reviews = [
    review(head1, ['- owner `tools/old.ts:1`: Owner findings: weaker check: replaced.'], 1),
    review(head1, FakeRun.sampleFindings, 2),
    review('d00d000000000000000000000000000000000002', FakeRun.sampleFindings, 3),
  ];
  expect(OwnerFindingsDigest.findingsOf(pull(1, '2026-11-10T09:00:00Z'), reviews)).toEqual([
    {
      path: 'tools/file-size-budgets.json',
      line: 7,
      text: 'Owner findings: weaker check: the budget of merge.ts rises.',
      url: `https://github.com/${repo}/pull/1#issuecomment-2`,
    },
  ]);
  expect(OwnerFindingsDigest.findingsOf(pull(1, '2026-11-10T09:00:00Z'), reviews.slice(2))).toEqual(
    [],
  );
});

test('the section lists two pull requests newest first, with escaped pipes, a cut text and a null line', () => {
  const long = 'x'.repeat(250);
  const merged: Merged[] = [
    {
      pull: pull(254, '2026-11-10T09:00:00Z', 'feat: older'),
      findings: [
        {
          path: 'tools/z.ts',
          line: 3,
          text: `owner: ${long}`,
          url: `https://github.com/${repo}/pull/254#discussion_r9`,
        },
      ],
    },
    {
      pull: pull(255, '2026-11-11T09:00:00Z', 'fix: a | b'),
      findings: [
        {
          path: 'tools/x.ts',
          line: 12,
          text: 'owner, weaker check (review.md, Owner findings 2). The budget rises.',
          url: `https://github.com/${repo}/pull/255#discussion_r1`,
        },
        {
          path: 'docs/y.md',
          line: null,
          text: 'owner: a | b',
          url: `https://github.com/${repo}/pull/255#discussion_r2`,
        },
      ],
    },
  ];
  expect(OwnerFindingsDigest.renderSection(merged, 7)).toBe(
    [
      '### Owner findings',
      '',
      '3 owner finding(s) of agent review, on 2 pull request(s) that merged in the last 7 days. No finding held its pull request.',
      '',
      '| Pull request | File | Finding |',
      '| --- | --- | --- |',
      `| [#255](https://github.com/${repo}/pull/255) fix: a \\| b | \`tools/x.ts:12\` | [owner, weaker check (review.md, Owner findings 2). The budget rises.](https://github.com/${repo}/pull/255#discussion_r1) |`,
      `| [#255](https://github.com/${repo}/pull/255) fix: a \\| b | \`docs/y.md\` | [owner: a \\| b](https://github.com/${repo}/pull/255#discussion_r2) |`,
      `| [#254](https://github.com/${repo}/pull/254) feat: older | \`tools/z.ts:3\` | [owner: ${'x'.repeat(193)}](https://github.com/${repo}/pull/254#discussion_r9) |`,
    ].join('\n'),
  );
});

test('a link inside a finding keeps only its words, and a bracket that is left is escaped', () => {
  const text = OwnerFindingsDigest.renderSection(
    [
      {
        pull: pull(9, '2026-11-10T09:00:00Z'),
        findings: [
          {
            path: 'a.yml',
            line: 1,
            text: 'owner (weaker check): see [Owner findings](docs/review.md#owner-findings) and a[0].',
            url: 'https://github.com/acme/tools/pull/9#discussion_r1',
          },
        ],
      },
    ],
    7,
  );
  expect(text).toContain(
    '| [owner (weaker check): see Owner findings and a\\[0\\].](https://github.com/acme/tools/pull/9#discussion_r1) |',
  );
});

test('the section shows maxRows rows and counts the findings past them', () => {
  const findings = Array.from({ length: OwnerFindingsDigest.maxRows + 3 }, (_, index) => ({
    path: `tools/f${index}.ts`,
    line: index,
    text: `owner: finding ${index}`,
    url: `https://github.com/${repo}/pull/9#discussion_r${index}`,
  }));
  const text = OwnerFindingsDigest.renderSection(
    [{ pull: pull(9, '2026-11-10T09:00:00Z'), findings }],
    7,
  );
  expect(text.split('\n').filter((line) => line.startsWith('| [#9]'))).toHaveLength(
    OwnerFindingsDigest.maxRows,
  );
  expect(text).toContain(`3 more finding(s) not shown.`);
});

test('the section says so when no pull request has a finding', () => {
  const expected =
    '### Owner findings\n\nNo owner finding on a pull request that merged in the last 7 days.';
  expect(OwnerFindingsDigest.renderSection([], 7)).toBe(expected);
  expect(
    OwnerFindingsDigest.renderSection([{ pull: pull(3, '2026-11-10T09:00:00Z'), findings: [] }], 7),
  ).toBe(expected);
});

test('readOwnerFindings asks the repository given by --repo, with the date of today minus days', async () => {
  const calls: string[] = [];
  const run: Run = (command) => {
    calls.push(command.join(' '));
    let out = '';
    if (command[1] === 'pr') {
      out = JSON.stringify([pull(12, '2026-11-10T09:00:00Z')]);
    } else if (command.join(' ').startsWith('gh api user')) {
      out = 'eggdev\n';
    } else if (command.some((arg) => arg.includes('/comments?'))) {
      out = JSON.stringify({
        id: 1,
        url: 'https://github.com/acme/shop/pull/12#issuecomment-1',
        body: FakeRun.agentReview(head1, FakeRun.sampleFindings),
        login: 'eggdev',
      });
    }
    return Promise.resolve({ ok: true, out, err: '' });
  };
  const merged = await OwnerFindingsDigest.readOwnerFindings(
    run,
    'acme/shop',
    7,
    new Date('2026-11-12T10:00:00Z'),
  );
  expect(merged).toHaveLength(1);
  expect(merged[0]?.findings).toHaveLength(1);
  expect(calls.some((call) => call.includes('--search merged:>=2026-11-05'))).toBe(true);
  expect(
    calls.some((call) => call.includes('repos/acme/shop/issues/12/comments?per_page=100')),
  ).toBe(true);
  expect(calls.some((call) => call.includes('{owner}'))).toBe(false);
});

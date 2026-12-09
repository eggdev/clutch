import { expect, test } from 'bun:test';

import { mergeJudged } from '@tools/github/auto-merge-enable';
import { comments, decide, fake, head, merges } from '@tools/github/auto-merge-fake';

const stacked =
  'GraphQL: This pull request is part of a stack and must be merged using the asynchronous merge REST API.';
const pinned = `gh pr merge 7 --merge --match-head-commit ${head}`;
const judged = { number: '7', head, branch: 'clutch/cl-123-docs', trunk: 'main' };
const quiet = () => {};
/** No call merges around the pin: no asynchronous merge API and no `gh stack`. */
const unpinned = (calls: Array<string>) =>
  calls.some((call) => call.includes('merge-async') || call.startsWith('gh stack'));

/** A green agent PR 7 at the bottom of the linked stack 458, with PR 8 on its branch. */
const bottomOfStack = (second?: { ok: boolean; err: string }) =>
  fake([
    ['gh pr merge', [{ ok: false, err: stacked }, second ?? { ok: true }]],
    ['gh api repos/eggdev/clutch/pulls/7 --jq .stack.number', { out: '458\n' }],
    ['gh pr list --state open --base clutch/cl-123-docs', { out: '[{"number":8}]' }],
  ]);

test('a PR at the bottom of a linked stack is unlinked, merged at the judged head, and the next PR points at main', async () => {
  const gh = bottomOfStack();
  const lines: Array<string> = [];
  await mergeJudged(gh.run, 'eggdev/clutch', judged, 'medium', (line) => lines.push(line));
  expect(merges(gh.calls)).toEqual([pinned, pinned]);
  expect(gh.calls).toContain('gh api --method POST repos/eggdev/clutch/stacks/458/unstack');
  expect(gh.calls).toContain('gh pr edit 8 --base main');
  expect(unpinned(gh.calls)).toBe(false);
  expect(comments(gh.calls)).toHaveLength(1);
  expect(lines).toEqual([
    'Unlinked GitHub stack 458, so #7 merges plainly at its checked head.',
    'Pointed #8 at main.',
  ]);
});

test('the judge in on mode merges the bottom of a linked stack the same way', async () => {
  const gh = bottomOfStack();
  const lines = await decide(gh, { mode: 'on', step: 'medium' });
  expect(merges(gh.calls)).toEqual([pinned, pinned]);
  expect(gh.calls).toContain('gh pr edit 8 --base main');
  expect(lines.at(-1)).toEndWith('Merged.');
});

test('a refusal after the unlink, or a stack refusal with no stack, fails with no unpinned merge', async () => {
  const moved = bottomOfStack({ ok: false, err: 'Head branch was modified' });
  await expect(mergeJudged(moved.run, 'eggdev/clutch', judged, 'medium', quiet)).rejects.toThrow(
    'gh pr merge 7 failed: Head branch was modified',
  );
  expect(moved.calls.some((call) => call.startsWith('gh pr edit'))).toBe(false);
  const lost = fake([['gh pr merge', { ok: false, err: stacked }]]);
  await expect(mergeJudged(lost.run, 'eggdev/clutch', judged, 'medium', quiet)).rejects.toThrow(
    'GitHub refuses #7 as part of a stack, but reports no stack on it.',
  );
  expect(merges(lost.calls)).toEqual([pinned]);
  for (const gh of [moved, lost]) {
    expect(unpinned(gh.calls)).toBe(false);
    expect(comments(gh.calls)).toEqual([]);
  }
});

test('a PR outside a stack merges at the judged head and never calls the asynchronous merge API', async () => {
  const gh = fake();
  await mergeJudged(gh.run, 'eggdev/clutch', judged, 'medium', quiet);
  expect(merges(gh.calls)).toEqual([pinned]);
  expect(gh.calls.some((call) => call.includes('stacks'))).toBe(false);
  expect(unpinned(gh.calls)).toBe(false);
});

test('any other refusal fails the merge, so the run shows it', async () => {
  const gh = fake([['gh pr merge', { ok: false, err: 'Pull request is not mergeable' }]]);
  await expect(mergeJudged(gh.run, 'eggdev/clutch', judged, 'medium', quiet)).rejects.toThrow(
    'Pull request is not mergeable',
  );
  expect(merges(gh.calls)).toEqual([pinned]);
});

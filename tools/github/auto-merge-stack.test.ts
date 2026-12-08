import { expect, test } from 'bun:test';

import { mergeJudged } from '@tools/github/auto-merge-enable';
import { fake, head } from '@tools/github/auto-merge-fake';

const stacked =
  'GraphQL: This pull request is part of a stack and must be merged using the asynchronous merge REST API.';

test('a PR that GitHub refuses for its stack is refused, with no unpinned merge', async () => {
  const gh = fake([['gh pr merge', { ok: false, err: stacked }]]);
  await expect(mergeJudged(gh.run, 'eggdev/clutch', '7', head, 'medium')).rejects.toThrow(
    'Unlink the stack with `gh stack unstack` on one of its branches, then merge its PRs from the bottom up. After each merge, point the next PR at <default branch> with `gh pr edit <next> --base <default branch>`.',
  );
  expect(gh.calls.some((call) => call.includes('merge-async') || call.startsWith('gh stack'))).toBe(
    false,
  );
});

test('a PR outside a stack merges at the judged head and never calls the asynchronous merge API', async () => {
  const gh = fake();
  await mergeJudged(gh.run, 'eggdev/clutch', '7', head, 'medium');
  expect(gh.calls.some((call) => call.includes('merge-async'))).toBe(false);
  expect(gh.calls).toContain(`gh pr merge 7 --merge --match-head-commit ${head}`);
});

test('any other refusal fails the merge, so the run shows it', async () => {
  const gh = fake([['gh pr merge', { ok: false, err: 'Pull request is not mergeable' }]]);
  await expect(mergeJudged(gh.run, 'eggdev/clutch', '7', head, 'medium')).rejects.toThrow(
    'Pull request is not mergeable',
  );
  expect(gh.calls.some((call) => call.includes('merge-async'))).toBe(false);
});

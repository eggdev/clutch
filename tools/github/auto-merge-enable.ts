import { enabledMarker } from '@tools/github/auto-merge-rules';
import type { Step } from '@tools/github/auto-merge-rules';
import { gh } from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/** Whether a comment on the PR holds `text`, such as a verdict marker. */
export async function hasMarker(run: Run, repo: string, pr: string, text: string) {
  const out = await gh(
    run,
    'api',
    '--paginate',
    `repos/${repo}/issues/${pr}/comments`,
    '--jq',
    '.[].body',
  );
  return out.includes(text);
}

/** What GitHub answers when a PR is in a stack, which only the asynchronous merge API merges. */
const stackRefusal = /part of a stack/u;

/**
 * Merges PR `pr` with a merge commit at `sha`, the commit that was judged, as
 * the session's `gh` user, and says so once in a comment with the step.
 * `--match-head-commit` makes GitHub refuse when the head moved since the
 * decision. GitHub merges a PR in a stack only through the asynchronous merge
 * API. The verdict already found every required check green, so such a PR
 * merges through that API, still only at `sha`.
 */
export async function mergeJudged(run: Run, repo: string, pr: string, sha: string, step: Step) {
  const merged = await run(['gh', 'pr', 'merge', pr, '--merge', '--match-head-commit', sha]);
  if (!merged.ok) {
    if (!stackRefusal.test(merged.err || merged.out)) {
      throw new Error(`gh pr merge ${pr} failed: ${merged.err || merged.out}`);
    }
    await gh(
      run,
      'api',
      '--method',
      'PUT',
      `repos/${repo}/pulls/${pr}/merge-async`,
      '-f',
      'merge_method=merge',
      '-f',
      `sha=${sha}`,
    );
  }
  if (!(await hasMarker(run, repo, pr, enabledMarker(step, sha)))) {
    const body = `${enabledMarker(step, sha)}\n**Auto-merge:** merged at ${sha.slice(0, 7)}, at the step \`${step}\`, with every required check green.`;
    await gh(run, 'pr', 'comment', pr, '--body', body);
  }
}

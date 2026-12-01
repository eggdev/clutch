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

/** What GitHub answers when it will not merge a PR on its own because of its stack. */
const stackRefusal = /part of a stack/u;

/**
 * Merges PR `pr` with a merge commit at `sha`, the commit that was judged, as
 * the session's `gh` user, and says so once in a comment with the step.
 * `--match-head-commit` makes GitHub refuse when the head moved since the
 * decision. A stack merge would not keep that pin, so a PR that GitHub
 * refuses for its stack is refused here too.
 */
export async function mergeJudged(run: Run, repo: string, pr: string, sha: string, step: Step) {
  const merged = await run(['gh', 'pr', 'merge', pr, '--merge', '--match-head-commit', sha]);
  if (!merged.ok) {
    throw new Error(
      stackRefusal.test(merged.err || merged.out)
        ? `GitHub refuses #${pr} as part of a stack. Merge the bottom PR of the stack first; GitHub retargets the next one to the default branch.`
        : `gh pr merge ${pr} failed: ${merged.err || merged.out}`,
    );
  }
  if (!(await hasMarker(run, repo, pr, enabledMarker(step, sha)))) {
    const body = `${enabledMarker(step, sha)}\n**Auto-merge:** merged at ${sha.slice(0, 7)}, at the step \`${step}\`, with every required check green.`;
    await gh(run, 'pr', 'comment', pr, '--body', body);
  }
}

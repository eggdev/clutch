import { isAgentPr } from '@tools/github/auto-merge-rules';
import type { Pr } from '@tools/github/auto-merge-rules';
import { must } from '@tools/github/github';
import { autoMerged, runRevert, targetOf } from '@tools/github/revert';
import type { Run } from '@tools/github/stack';
import { Option } from 'effect';

/**
 * Starting the revert of a merged pull request, with the session's own `gh`
 * login. `bun run pr revert <number>` starts one by hand, and `tools/deploy.ts
 * prove` starts one when production fails its core journeys twice after a
 * deploy. The revert itself runs in tools/github/revert.ts. See
 * docs/contributing/operations/rollback.md#revert-a-merged-pull-request.
 */

/** The release commit that the release pushes after each merge. */
const releaseCommit = /^chore\(release\)/u;

export type Pull = Pick<Pr, 'headRefName' | 'author'> & { title?: string };

/** The head branch, the author and the title of `pr`. */
export async function pullOf(run: Run, repo: string, pr: string) {
  const out = await must(run, [
    'gh',
    'api',
    `repos/${repo}/pulls/${pr}`,
    '--jq',
    '{headRefName: .head.ref, title: .title, author: {login: .user.login, is_bot: (.user.type == "Bot")}}',
  ]);
  return JSON.parse(out) as Pull;
}

/**
 * Whether an automatic revert may revert `pr`: auto-merge merged it, or it is
 * an agent's PR. An agent's branch is `clutch/cl-NNN-<slug>`, which only an
 * agent's task makes. The judge's own rule decides who is an agent, so the two
 * cannot disagree.
 */
export async function revertable(run: Run, repo: string, pr: string, pull?: Pull) {
  return (await autoMerged(run, repo, pr)) || isAgentPr(pull ?? (await pullOf(run, repo, pr)));
}

/**
 * The merged PR whose merge commit is `sha`, or the merge before it when `sha`
 * is the release commit, which CI and the deploy also run on. `pr` is empty
 * when the commit is not the merge of a PR.
 */
export async function mergedPr(run: Run, repo: string, sha: string) {
  const commit = JSON.parse(
    await must(run, [
      'gh',
      'api',
      `repos/${repo}/commits/${sha}`,
      '--jq',
      '{message: .commit.message, parents: [.parents[].sha]}',
    ]),
  ) as { message: string; parents: Array<string> };
  const merge =
    releaseCommit.test(commit.message) && commit.parents.length === 1
      ? Option.getOrThrow(Option.fromUndefinedOr(commit.parents[0]))
      : sha;
  const pr = await must(run, [
    'gh',
    'api',
    `repos/${repo}/commits/${merge}/pulls`,
    '--jq',
    `[.[] | select(.merged_at != null and .merge_commit_sha == "${merge}")][0].number // empty`,
  ]);
  return { merge, pr };
}

/** Whether `pr` already carries the `revert` label, so its revert already started. */
export async function revertStarted(run: Run, repo: string, pr: string) {
  const labels = await must(run, [
    'gh',
    'api',
    `repos/${repo}/issues/${pr}/labels`,
    '--jq',
    '.[].name',
  ]);
  return labels.split('\n').includes('revert');
}

/**
 * Labels `pr` `revert`, says why on it, and opens its revert PR. A revert that
 * already started is not labeled again, and its revert branch is left alone.
 * Returns the revert PR's link, or nothing when no new PR opened.
 */
export async function startRevert(
  run: Run,
  options: {
    repo: string;
    pr: string;
    /** The comment on the PR: why it is reverted. */
    comment: string;
    log: (text: string) => void;
  },
) {
  const { repo, pr, comment, log } = options;
  if (!(await revertStarted(run, repo, pr))) {
    // The color and description match apps/cli/src/labels/compute.ts.
    await run([
      'gh',
      'label',
      'create',
      'revert',
      '--force',
      '--repo',
      repo,
      '--color',
      'e99695',
      '--description',
      'Revert this merged PR: bun run pr revert opens the revert PR',
    ]);
    // The REST issues endpoint adds a label to a PR. `gh pr edit` fails on
    // Projects (classic), which GitHub is retiring, so it does not add labels.
    await must(run, [
      'gh',
      'api',
      '--method',
      'POST',
      `repos/${repo}/issues/${pr}/labels`,
      '-f',
      'labels[]=revert',
    ]);
    await must(run, ['gh', 'pr', 'comment', pr, '--repo', repo, '--body', comment]);
  }
  const { code, url } = await runRevert(run, repo, await targetOf(run, repo, pr), { log });
  if (code !== 0) {
    throw new Error(`The revert of #${pr} did not open a PR. Read the lines above.`);
  }
  return url;
}

/**
 * `pr revert <number>`: opens the revert PR of a merged PR from the default
 * branch, in a temporary worktree. The session then drives that PR to the
 * merge like any other. An open revert PR is reported, and no second one opens.
 */
export async function revert(run: Run, number: string) {
  const repo = await must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  const branch = `revert/${number}`;
  const listed = JSON.parse(
    (await must(run, [
      'gh',
      'pr',
      'list',
      '--state',
      'open',
      '--head',
      branch,
      '--json',
      'number,url',
    ])) || '[]',
  ) as Array<{ number: number; url: string }>;
  const open = listed[0];
  const url =
    open?.url ??
    (await startRevert(run, {
      repo,
      pr: number,
      comment: 'The session that owns this change started its revert with `bun run pr revert`.',
      log: console.log,
    }));
  if (!url) {
    console.log(`${branch} exists with no open PR. Delete the branch or open its PR by hand.`);
    return 1;
  }
  console.log(
    `${open ? `The revert of #${number} already started. ` : ''}The revert PR is ${url}. Babysit it, then run \`bun run pr merge ${url.split('/').at(-1)}\`.`,
  );
  return 0;
}

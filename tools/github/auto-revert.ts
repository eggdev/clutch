import { must } from '@tools/github/github';
import * as moved from '@tools/github/revert-pr';
import type { Run } from '@tools/github/stack';

/**
 * A shim for tools/deploy.ts until its rewrite lands. The helpers moved to
 * tools/github/revert-pr.ts, and `startRevert` there runs the revert in the
 * session. This copy of `startRevert` keeps the old Revert workflow dispatch
 * only for `deploy.ts prove`. Delete this file when deploy.ts imports from
 * revert-pr.ts.
 */
export type Pull = moved.Pull;
export const mergedPr: typeof moved.mergedPr = (...args) => moved.mergedPr(...args);
export const pullOf: typeof moved.pullOf = (...args) => moved.pullOf(...args);
export const revertStarted: typeof moved.revertStarted = (...args) => moved.revertStarted(...args);
export const revertable: typeof moved.revertable = (...args) => moved.revertable(...args);

/** Labels `pr` `revert` and starts the Revert workflow of a deploy run. */
export async function startRevert(
  run: Run,
  options: {
    repo: string;
    pr: string;
    branch: string;
    /** The comment on the PR: why it is reverted. */
    comment: string;
    /** The log line once the revert started. */
    started: string;
    log: (text: string) => void;
  },
) {
  const { repo, pr, branch, comment, started, log } = options;
  if (await revertStarted(run, repo, pr)) {
    log(`The revert of #${pr} already started. Drive its revert PR, revert/${pr}, to the merge.`);
    return;
  }
  // The label may be missing before the Labels workflow has run. Creating it
  // needs the Issues permission, which this job does not grant. So a failure is
  // not fatal: the add below fails if the label still does not exist. The color
  // and description match apps/cli/src/labels/compute.ts.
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
    'Revert this merged PR: the Revert workflow opens the revert PR',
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
  await must(run, [
    'gh',
    'workflow',
    'run',
    'revert.yml',
    '--repo',
    repo,
    '--ref',
    branch,
    '-f',
    `pr=${pr}`,
  ]);
  await must(run, ['gh', 'pr', 'comment', pr, '--repo', repo, '--body', comment]);
  log(started);
}

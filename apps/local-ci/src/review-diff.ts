import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import type { AgentReviewConfig } from '@/config';
import { loadConfig, paths } from '@/config';
import { reviewDiff } from '@/review';
import { prepareScreens } from '@/review-screens';

/**
 * The agent review of one diff, outside the local CI service, with the host's
 * logged-in agent. `bun run pr land` runs it on the merge commit that a Sprig
 * landing would push (tools/github/land.ts). It runs the same review core as
 * the PR review of local CI, and prints the review as JSON on stdout. The
 * agent command and its timeout come from `agent_review` of the repository in
 * local CI's config, when the host has one, and otherwise from the default
 * Claude CLI. On a failure it prints the reason and the log file on stderr,
 * and exits 1.
 *
 *     bun apps/local-ci/src/review-diff.ts --git-dir DIR --base SHA --head SHA
 *       --subject TEXT [--repo OWNER/NAME] [--branch NAME]
 */

/** `agent_review` of `repo` in local CI's config. Empty when the host has no config. */
export function hostReviewConfig(repo: string | undefined): AgentReviewConfig {
  if (!repo || !existsSync(path.join(paths.config, 'config.yaml'))) {
    return {};
  }
  return loadConfig().repos[repo]?.agent_review ?? {};
}

export async function main(args: Array<string>) {
  const { values } = parseArgs({
    args,
    options: {
      'git-dir': { type: 'string' },
      base: { type: 'string' },
      head: { type: 'string' },
      subject: { type: 'string' },
      repo: { type: 'string' },
      branch: { type: 'string' },
    },
  });
  const { base, head, subject } = values;
  const gitDir = values['git-dir'];
  if (!gitDir || !base || !head || !subject) {
    console.error('Usage: review-diff --git-dir DIR --base SHA --head SHA --subject TEXT');
    return 2;
  }
  const work = await mkdtemp(path.join(os.tmpdir(), 'local-ci-review-'));
  const logFile = path.join(paths.state, 'logs', 'reviews', `${head}.log`);
  try {
    const review = await reviewDiff({
      gitDir,
      base,
      head,
      work,
      subject,
      config: hostReviewConfig(values.repo),
      signal: new AbortController().signal,
      logFile,
      screens: (files) =>
        prepareScreens({
          mirror: gitDir,
          base,
          head,
          branch: values.branch,
          files,
          work,
          // A landing has no screens evidence ref: the visible-change gate keeps it in a PR.
          fetchEvidence: () => Promise.resolve('missing'),
        }),
    });
    console.log(JSON.stringify(review));
    return 0;
  } catch (error) {
    console.error(`${error instanceof Error ? error.message : String(error)} (log: ${logFile})`);
    return 1;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  process.exit(await main(process.argv.slice(2)));
}

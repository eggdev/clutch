#!/usr/bin/env bun
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import type { AgentReviewConfig } from '@/config';
import * as Config from '@/config';
import * as Review from '@/review';
import * as ReviewScreens from '@/review-screens';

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
  if (!repo || !existsSync(path.join(Config.paths.config, 'config.yaml'))) {
    return {};
  }
  return Config.loadConfig().repos[repo]?.agent_review ?? {};
}

/** The full commit id that `name` resolves to in `gitDir`, or null. */
function commitOf(gitDir: string, name: string) {
  const resolved = Bun.spawnSync(
    ['git', '--git-dir', gitDir, 'rev-parse', '--verify', '--quiet', `${name}^{commit}`],
    { stderr: 'ignore' },
  );
  return resolved.exitCode === 0 ? resolved.stdout.toString().trim() : null;
}

export async function main(args: string[]) {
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
  const { subject } = values;
  const gitDir = values['git-dir'];
  if (!gitDir || !values.base || !values.head || !subject) {
    console.error('Usage: review-diff --git-dir DIR --base SHA --head SHA --subject TEXT');
    return 2;
  }
  // A name such as HEAD can mean another commit in `gitDir`, and an empty diff
  // reviews clean, so the review takes commit ids and refuses an empty diff.
  const base = commitOf(gitDir, values.base);
  const head = commitOf(gitDir, values.head);
  if (!base || !head) {
    console.error(`${values.base} or ${values.head} names no commit in ${gitDir}.`);
    return 1;
  }
  if (Bun.spawnSync(['git', '--git-dir', gitDir, 'diff', '--quiet', base, head]).exitCode === 0) {
    console.error(
      `${base} and ${head} have no change between them, so there is nothing to review.`,
    );
    return 1;
  }
  const work = await mkdtemp(path.join(os.tmpdir(), 'local-ci-review-'));
  const logFile = path.join(Config.paths.state, 'logs', 'reviews', `${head}.log`);
  try {
    const review = await Review.reviewDiff({
      gitDir,
      base,
      head,
      work,
      subject,
      config: hostReviewConfig(values.repo),
      signal: new AbortController().signal,
      logFile,
      screens: (files) =>
        ReviewScreens.prepareScreens({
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

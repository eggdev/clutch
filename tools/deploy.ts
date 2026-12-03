import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { lock, stateDir } from '@tools/deploy-lock';
import { defaultBranch, must } from '@tools/github/github';
import { ask } from '@tools/github/needs-owner';
import type { Result, Run as GitHubRun } from '@tools/github/stack';
import { parse } from 'yaml';

/**
 * Deploys a green commit of `main` and proves it, from this machine.
 * `deploy:` in clutch.yaml names the command, the production URL and, when
 * production can report it, the URL of its deployed revision:
 *
 * - `deploy` deploys the tip of the remote default branch, and refuses any
 *   other commit, so it never rolls back newer work. It checks the tip
 *   out in a temporary worktree, runs the command there, waits for `revision`
 *   when set, runs optional `verify` command, and runs the core journeys on
 *   production, once more on a failure. One deploy runs at a time on the
 *   machine. It posts the result as the `deploy` commit status, for people to
 *   read. When the deploy or its proof fails, it opens one question for the
 *   owner that names the commit. It reverts nothing: the owner reverts with
 *   `bun run pr revert <number>`.
 * - `verify` runs only the post-deploy proof against the tip of the remote
 *   default branch, without re-running `deploy.command`.
 * - `check` fails a project past kickoff with a shippable app and no deploy.
 *
 * See docs/principles/proof-gates-code.md#a-gate-with-no-proof-fails.
 */
export type Deploy = {
  command: Array<string>;
  url: string;
  /** A URL whose body is the commit that production runs, or JSON `{ revision }`, such as `/health`. */
  revision?: string;
  /** Optional custom post-deploy check run with `DEPLOY_URL` and `DEPLOY_SHA` before journeys. */
  verify?: Array<string>;
  /** Seconds to poll `revision` while a rollout warms up (default 0: check once). */
  waitSeconds?: number;
};

/** Optional timing overrides for post-deploy polling (used in tests). */
export type TimingOptions = {
  /** Milliseconds between revision polls (default 3000). */
  pollMs?: number;
};

/** The GitHub helpers' runner, which can also run a command in `cwd`. */
type Run = (
  command: Array<string>,
  options?: Parameters<GitHubRun>[1] & { cwd?: string },
) => Promise<Result>;

export function deployOf(root: string) {
  const file = path.join(root, 'clutch.yaml');
  if (!existsSync(file)) {
    return null;
  }
  return (parse(readFileSync(file, 'utf-8')) as { deploy?: Deploy } | null)?.deploy ?? null;
}

/** The problem with a project past kickoff that ships an app and names no deploy, or null. */
export function deployProblem(root: string) {
  if (existsSync(path.join(root, 'KICKOFF.md')) || deployOf(root)) {
    return null;
  }
  const apps = path.join(root, 'apps');
  const shippable =
    existsSync(apps) &&
    readdirSync(apps).some((name) => {
      const manifest = path.join(apps, name, 'package.json');
      if (!existsSync(manifest)) {
        return false;
      }
      const tags = (
        JSON.parse(readFileSync(manifest, 'utf-8')) as { nx?: { tags?: Array<string> } }
      ).nx?.tags;
      return !tags?.includes('platform:cli') && !tags?.includes('platform:native');
    });
  return shippable
    ? 'clutch.yaml names no `deploy:`, so nothing puts this project in production. Name its command and url.'
    : null;
}

/** The commit status that shows the result of each deploy. It is for people to read and decides nothing. */
export const deployContext = 'deploy';

/** Posts the `deploy` commit status of `sha`. */
async function postStatus(
  run: Run,
  repo: string,
  sha: string,
  state: 'success' | 'failure',
  description: string,
) {
  await must(run, [
    'gh',
    'api',
    '--method',
    'POST',
    `repos/${repo}/statuses/${sha}`,
    '-f',
    `state=${state}`,
    '-f',
    `context=${deployContext}`,
    '-f',
    `description=${description}`,
  ]);
}

const body = (sha: string, url: string, failure: string, output: string) => `## Goal

Production at ${url} failed after the deploy of ${sha}: ${failure}

## Options

A. Revert the PR of the merge with \`bun run pr revert <number>\`. B. Fix forward on a new PR.

## What each option changes for users

A restores the last good build. B leaves the failure live until the fix ships.

## My pick

A, because users are on a broken build.

${output.slice(-1500)}
`;

/** Reads a commit SHA from plain text or JSON `{ revision }`, such as `GET /health`. */
function extractRevision(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{')) {
    return trimmed;
  }
  try {
    const parsed = JSON.parse(trimmed) as { revision?: unknown };
    return typeof parsed?.revision === 'string' ? parsed.revision.trim() : trimmed;
  } catch {
    return trimmed;
  }
}

/** One attempt to confirm that `url` reports `sha`. Returns null on match, else the reason. */
async function checkRevisionOnce(url: string, sha: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const reported = extractRevision(await response.text());
    return response.ok && reported.length >= 7 && sha.startsWith(reported)
      ? null
      : `${url} reports ${JSON.stringify(reported.slice(0, 80))}, not ${sha}.`;
  } catch (error) {
    return `${url} could not be read: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Whether production reports `sha` at the revision URL, polling up to
 * `waitSeconds` when set. With no revision URL, the journeys alone prove it.
 */
async function reportsRevision(config: Deploy, sha: string, pollMs = 3000) {
  if (!config.revision) {
    return null;
  }
  const deadline = Date.now() + Math.max(0, config.waitSeconds ?? 0) * 1000;
  for (;;) {
    const problem = await checkRevisionOnce(config.revision, sha);
    if (problem === null || Date.now() >= deadline) {
      return problem;
    }
    await Bun.sleep(Math.min(pollMs, Math.max(1, deadline - Date.now())));
  }
}

/** Runs `command` once, retrying once on failure. */
async function runWithRetry(
  run: Run,
  command: Array<string>,
  options: { cwd: string; env?: Record<string, string> },
) {
  const call =
    options.env === undefined ? { cwd: options.cwd } : { cwd: options.cwd, env: options.env };
  const first = await run(command, call);
  if (first.ok) {
    return { ok: true, rerun: false, output: '' };
  }
  const again = await run(command, call);
  return { ok: again.ok, rerun: true, output: again.err || again.out };
}

/** Runs the optional deploy command in `dir`, then proves production. Returns the exit code. */
async function shipAndProve(
  run: Run,
  options: {
    config: Deploy;
    dir: string;
    repo: string;
    sha: string;
    ship: boolean;
    log: (line: string) => void;
    timing?: TimingOptions;
  },
) {
  const { config, dir, repo, sha, ship, log, timing } = options;
  /** Posts the red `status`, then asks the owner once about `failure`. Returns the exit code. */
  const failed = async (status: string, failure: string, output: string) => {
    log(failure);
    await postStatus(run, repo, sha, 'failure', status);
    const file = path.join(tmpdir(), `deploy-${sha}.md`);
    await writeFile(file, body(sha, config.url, failure, output));
    await ask(run, `Production failed after the deploy of ${sha.slice(0, 7)}`, file);
    return 1;
  };
  if (ship) {
    const shipped = await run(config.command, { cwd: dir });
    if (!shipped.ok) {
      const output = shipped.err || shipped.out;
      return failed('The deploy command failed.', `The deploy failed: ${output}`, output);
    }
  }
  const wrong = await reportsRevision(config, sha, timing?.pollMs);
  if (wrong) {
    return failed(
      'Production does not report the deployed commit.',
      `Production does not run the deployed commit: ${wrong}`,
      '',
    );
  }
  let rerun = false;
  if (config.verify && config.verify.length > 0) {
    const check = await runWithRetry(run, config.verify, {
      cwd: dir,
      env: { DEPLOY_URL: config.url, DEPLOY_SHA: sha },
    });
    if (!check.ok) {
      return failed(
        'The post-deploy verify command failed twice.',
        `The production verify command failed twice on ${config.url}.`,
        check.output,
      );
    }
    rerun ||= check.rerun;
  }
  const journeys = ['bun', 'tools/journeys/run.ts', '--production', config.url];
  const proved = await runWithRetry(run, journeys, { cwd: dir });
  if (!proved.ok) {
    return failed(
      'The core journeys failed twice on production.',
      `The production proof failed: ${config.url} failed its core journeys twice.`,
      proved.output,
    );
  }
  if (proved.rerun) {
    log('Production journey flake: it failed once and passed on the rerun.');
  }
  rerun ||= proved.rerun;
  await postStatus(
    run,
    repo,
    sha,
    'success',
    rerun ? `Proven on ${config.url} after one rerun.` : `Proven on ${config.url}.`,
  );
  return 0;
}

/** The `deploy:` that the clutch.yaml of `commit` names, or null. */
async function deployAt(run: Run, root: string, commit: string) {
  const file = await run(['git', '-C', root, 'show', `${commit}:clutch.yaml`]);
  return file.ok ? ((parse(file.out) as { deploy?: Deploy } | null)?.deploy ?? null) : null;
}

/** Fetches `origin/<default>` and runs `shipAndProve` in a detached worktree at its tip. */
async function runTip(
  root: string,
  run: Run,
  sha: string | undefined,
  log: (line: string) => void,
  ship: boolean,
  timing?: TimingOptions,
) {
  const repo = await must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  const state = stateDir(repo);
  const unlock = await lock(state, log);
  const dir = await mkdtemp(path.join(tmpdir(), 'clutch-deploy-'));
  try {
    const branch = await defaultBranch(run);
    const main = `refs/remotes/origin/${branch}`;
    await must(run, [
      'git',
      '-C',
      root,
      'fetch',
      '--quiet',
      'origin',
      `+refs/heads/${branch}:${main}`,
    ]);
    const tip = await must(run, ['git', '-C', root, 'rev-parse', '--verify', `${main}^{commit}`]);
    const config = await deployAt(run, root, tip);
    if (!config) {
      log('clutch.yaml names no `deploy:`. Nothing deployed.');
      return 0;
    }
    const commit =
      sha === undefined
        ? tip
        : await must(run, ['git', '-C', root, 'rev-parse', '--verify', `${sha}^{commit}`]);
    if (commit !== tip) {
      log(
        `${sha} is not the tip of origin/${branch} (${tip.slice(0, 7)}), so it is not deployed: it would roll back newer work. Deploy the tip with \`bun tools/deploy.ts deploy\`.`,
      );
      return 1;
    }
    // Exactly the commit: no uncommitted change of the checkout ships.
    await must(run, ['git', '-C', root, 'worktree', 'add', '--quiet', '--detach', dir, commit]);
    const installed = await run(['bun', 'install', '--frozen-lockfile', '--ignore-scripts'], {
      cwd: dir,
    });
    if (!installed.ok) {
      throw new Error(
        `bun install failed in the deploy worktree: ${installed.err || installed.out}`,
      );
    }
    return await shipAndProve(run, {
      config,
      dir,
      repo,
      sha: commit,
      ship,
      log,
      ...(timing === undefined ? {} : { timing }),
    });
  } finally {
    await run(['git', '-C', root, 'worktree', 'remove', '--force', dir]);
    await rm(dir, { recursive: true, force: true });
    await unlock();
  }
}

export function deploy(
  root: string,
  run: Run,
  sha: string | undefined,
  log: (line: string) => void,
  timing?: TimingOptions,
) {
  return runTip(root, run, sha, log, true, timing);
}

/** Proves an already-deployed `origin/main` tip without re-running `deploy.command`. */
export function verify(
  root: string,
  run: Run,
  sha: string | undefined,
  log: (line: string) => void,
  timing?: TimingOptions,
) {
  return runTip(root, run, sha, log, false, timing);
}

/** Runs a command, in `cwd` and with extra `env` when given. */
export const spawnRun: Run = async (command, options) => {
  const cwd = options?.cwd === undefined ? {} : { cwd: options.cwd };
  const env = options?.env === undefined ? {} : { env: { ...process.env, ...options.env } };
  const child = Bun.spawn(command, { ...cwd, ...env, stdout: 'pipe', stderr: 'pipe' });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { ok: code === 0, out, err };
};

if (import.meta.main) {
  const [action, sha] = process.argv.slice(2);
  const root = process.cwd();
  if (action === 'deploy') {
    process.exitCode = await deploy(root, spawnRun, sha, console.log);
  } else if (action === 'verify') {
    process.exitCode = await verify(root, spawnRun, sha, console.log);
  } else if (action === 'check') {
    const problem = deployProblem(root);
    if (problem) {
      console.error(problem);
      process.exitCode = 1;
    }
  } else {
    console.error('Usage: bun tools/deploy.ts deploy [<sha>] | verify [<sha>] | check');
    process.exitCode = 2;
  }
}

import path from 'node:path';
import { parseArgs } from 'node:util';

import { babysit } from '@tools/github/babysit-session';
import { markBranchDone, ready, recordForkPoint, sync } from '@tools/github/branch';
import { runCommand } from '@tools/github/command';
import { failures, renderFailures } from '@tools/github/failures';
import { prFindings, renderFindings, unanswered } from '@tools/github/findings';
import {
  defaultBranch,
  duration,
  must,
  prWithBase,
  prWithHead,
  realClock,
} from '@tools/github/github';
import type { Clock } from '@tools/github/github';
import { merge } from '@tools/github/merge';
import type { AfterMerge } from '@tools/github/merge';
import { ask } from '@tools/github/needs-owner';
import { prDoctor } from '@tools/github/pr-doctor';
import { revert } from '@tools/github/revert-pr';
import { stackAbove, stackChain } from '@tools/github/stack';
import type { Run } from '@tools/github/stack';
import { prStatus, renderStatus, waitForChecks } from '@tools/github/status';
import type { PrStatus } from '@tools/github/status';
import { linkPullRequest, stampTicket } from '@tools/github/ticket';
import { recordBody, recordVerification } from '@tools/github/verification-record';
import type { OpenOptions } from '@tools/github/verification-record';
import { conventionalProblem } from '@tools/hooks/commit-msg';
import { bumpOf, changesetDir, changesetText, packageName } from '@tools/release/changeset';
import { release } from '@tools/release/publish';
import { Option } from 'effect';

/**
 * The pull request commands that every project uses. They open each PR ready
 * for review, keep stacked PRs in one linear GitHub stack, and merge in order.
 * See .agents/skills/deliver/references/pull-requests.md.
 */
export const usage = [
  'Usage: bun run pr doctor [--fix]',
  '       bun run pr open --title TEXT --body-file FILE [--base BRANCH] [--force] [--unverified REASON]',
  '       bun run pr body <number> <file> [--unverified REASON]',
  '       bun run pr status <number> [--json]',
  '       bun run pr wait <number> [--timeout 30m] [--json]',
  '       bun run pr failures <number>',
  '       bun run pr findings <number> [--check]',
  '       bun run pr babysit <number> [--answers FILE [--pushed SHA] [--sync merge] | --stuck TEXT]',
  '       bun run pr sync <number | branch | issue or ticket id>',
  '       bun run pr ready <CL-id> <number>',
  '       bun run pr merge <number> [--owner] [--timeout 30m]',
  '       bun run pr revert <number>',
  '       bun run pr ask --title TEXT --body-file FILE',
].join('\n');

const root = path.resolve(import.meta.dir, '../..');

async function setBody(run: Run, pr: string, file: string) {
  await must(run, [
    'gh',
    'api',
    '--method',
    'PATCH',
    `repos/{owner}/{repo}/pulls/${pr}`,
    '--field',
    `body=@${file}`,
    '--silent',
  ]);
}

/**
 * The release of the default branch and the deploy of its tip, from the
 * checkout at `dir`. That checkout predates the merge, so the deploy reads
 * `deploy:` from the tip it fetches, not from `dir`. The deploy loads only
 * when a merge reaches it, so the other commands need none of its dependencies.
 */
const shipFrom = (dir: string): AfterMerge => ({
  release: () => release({ root: dir }),
  deploy: async (sha) => {
    const { deploy, spawnRun } = await import('@tools/deploy');
    return deploy(dir, spawnRun, sha, console.log);
  },
});

/** No release and no deploy, so a test that merges never publishes. Such a test passes its own steps. */
const noShip: AfterMerge = {
  release: () => Promise.reject(new Error('this run of pr merge has no release step')),
  deploy: () => Promise.reject(new Error('this run of pr merge has no deploy step')),
};

/** Writes a file at a path inside the repository. Tests pass a fake. */
export type Write = (file: string, text: string) => Promise<void>;

async function writeInRepo(file: string, text: string) {
  await Bun.write(path.join(root, file), text);
}

/**
 * Adds a changeset when the branch has none: its bump comes from the
 * conventional title, and its summary is the title. Then commits it.
 */
async function ensureChangeset(
  run: Run,
  write: Write,
  base: string,
  branch: string,
  title: string,
) {
  const added = await must(run, [
    'git',
    'diff',
    '--name-only',
    '--diff-filter=A',
    `origin/${base}...HEAD`,
    '--',
    changesetDir,
  ]);
  if (
    added.split('\n').some((file) => file.endsWith('.md') && path.basename(file) !== 'README.md')
  ) {
    return;
  }
  const file = `${changesetDir}/${branch.replaceAll(/[^\w-]+/gu, '-')}.md`;
  const bump = bumpOf(title);
  await write(file, changesetText(await packageName(root), bump, title));
  await must(run, ['git', 'add', file]);
  await must(run, [
    'git',
    'commit',
    '--quiet',
    '--message',
    `chore(changeset): add a ${bump} changeset for this PR`,
    // Only the changeset. Anything else that is staged stays staged.
    '--',
    file,
  ]);
}

/** Opens a new PR as the user, with their `gh` login. */
async function createPr(
  run: Run,
  pr: { branch: string; base: string; title: string; bodyFile: string },
) {
  const { branch, base, title, bodyFile } = pr;
  await must(run, [
    'gh',
    'pr',
    'create',
    '--base',
    base,
    '--head',
    branch,
    '--title',
    title,
    '--body-file',
    bodyFile,
  ]);
  return prWithHead(run, branch);
}

async function open(run: Run, options: OpenOptions, write: Write) {
  const { title, 'body-file': bodyFile } = options;
  if (!title || !bodyFile) {
    throw new Error(`open needs --title and --body-file.\n${usage}`);
  }
  const problem = conventionalProblem(title);
  if (problem) {
    throw new Error(`The PR title must be a conventional commit. ${problem}`);
  }
  const trunk = await defaultBranch(run);
  const branch = await must(run, ['git', 'branch', '--show-current']);
  const base = options.base ?? trunk;
  if (!branch || branch === trunk) {
    throw new Error(
      `Switch to the branch for this PR. The current branch is ${branch || 'detached'}.`,
    );
  }
  await recordVerification(run, root, {
    base,
    bodyFile,
    ...(options.unverified === undefined ? {} : { reason: options.unverified }),
    gate: true,
  });
  const ticket = await stampTicket(run, branch, path.resolve(root, bodyFile));
  await ensureChangeset(run, write, base, branch, title);
  // The PR's link is known only once the PR exists, so a first open marks the issue done without it.
  const existing = await prWithHead(run, branch);
  // Before the push: a merge can come as soon as the checks pass, so the head must already say done.
  await markBranchDone(run, root, branch, existing?.url);
  // After a rebase the branch needs a forced push. The lease refuses it when someone else pushed.
  const push = [
    'git',
    'push',
    '--set-upstream',
    ...(options.force ? ['--force-with-lease'] : []),
    'origin',
    'HEAD',
  ];
  const pushed = await run(push, { inherit: true });
  if (!pushed.ok) {
    throw new Error(
      options.force
        ? 'The push failed. Read the git output above.'
        : 'The push failed. Read the git output above. When a check failed, fix it. After a rebase of your own branch, run open again with --force.',
    );
  }
  let opened = existing;
  if (existing) {
    await setBody(run, String(existing.number), bodyFile);
  } else {
    opened = await createPr(run, { branch, base, title, bodyFile });
  }
  if (!opened) {
    throw new Error(`GitHub has no open PR for ${branch} after the create.`);
  }
  await linkPullRequest(run, ticket, opened.url);
  if (base === trunk) {
    if (opened.isDraft) {
      await must(run, ['gh', 'pr', 'ready', String(opened.number)]);
    }
  } else {
    await recordForkPoint(run, branch, base);
    const below = await stackChain(base, trunk, (head) => prWithHead(run, head));
    // A PR in the middle keeps the PRs above it in the stack.
    const above = await stackAbove(branch, (head) => prWithBase(run, head));
    await must(
      run,
      ['gh', 'stack', 'link', ...[...below, opened.number, ...above].map(String), '--open'],
      { inherit: true },
    );
  }
  console.log(opened.url);
  return 0;
}

/** A required position after command arity validation. */
function argument(commandArgs: Array<string>, index: number) {
  return Option.getOrThrow(Option.fromUndefinedOr(commandArgs[index]));
}

/** Runs `bun run pr <command>`. Returns the exit code. */
export async function runPr(
  args: Array<string>,
  run: Run,
  write: Write = writeInRepo,
  clock: Clock = realClock,
  after: AfterMerge = noShip,
): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      fix: { type: 'boolean' },
      title: { type: 'string' },
      'body-file': { type: 'string' },
      force: { type: 'boolean' },
      base: { type: 'string' },
      json: { type: 'boolean' },
      timeout: { type: 'string' },
      help: { type: 'boolean' },
      check: { type: 'boolean' },
      owner: { type: 'boolean' },
      answers: { type: 'string' },
      pushed: { type: 'string' },
      sync: { type: 'string' },
      stuck: { type: 'string' },
      unverified: { type: 'string' },
    },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }
  const timeout = (fallback: string) => duration(values.timeout ?? fallback);
  const waits = (fallback: string) => ({ timeout: timeout(fallback), interval: 15_000 });
  const print = (status: object) =>
    console.log(values.json ? JSON.stringify(status) : renderStatus(status as PrStatus));
  /** Each command, with the count of arguments it takes. */
  const commands: Record<string, [number, (rest: Array<string>) => Promise<number>]> = {
    doctor: [0, () => prDoctor(run, root, values.fix === true)],
    open: [0, () => open(run, values, write)],
    body: [
      2,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        const file = argument(commandArgs, 1);
        await recordBody(run, root, {
          number,
          bodyFile: file,
          ...(values.unverified === undefined ? {} : { reason: values.unverified }),
        });
        await setBody(run, number, file);
        return 0;
      },
    ],
    status: [
      1,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        print(await prStatus(run, number));
        return 0;
      },
    ],
    wait: [
      1,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        const [branch, sha] = await Promise.all([
          run(['git', 'branch', '--show-current']),
          run(['git', 'rev-parse', 'HEAD']),
        ]);
        const local =
          branch.out.trim() && sha.out.trim()
            ? { branch: branch.out.trim(), sha: sha.out.trim() }
            : undefined;
        const options = {
          timeout: timeout('30m'),
          interval: 20_000,
          ...(local === undefined ? {} : { local }),
        };
        const { status, code } = await waitForChecks(run, number, clock, options);
        print({ ...status, timedOut: code === 2 });
        if (code === 2) {
          console.log('Timed out with checks still pending.');
        }
        return code;
      },
    ],
    failures: [
      1,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        const status = await prStatus(run, number);
        const repo = await must(run, [
          'gh',
          'repo',
          'view',
          '--json',
          'nameWithOwner',
          '--jq',
          '.nameWithOwner',
        ]);
        console.log(renderFailures(await failures(status.checks, { repo, sha: status.head })));
        return 0;
      },
    ],
    findings: [
      1,
      async (commandArgs) => {
        const number = argument(commandArgs, 0);
        const found = await prFindings(run, number);
        console.log(renderFindings(found));
        return values.check === true && unanswered(found).length > 0 ? 1 : 0;
      },
    ],
    babysit: [
      1,
      (commandArgs) =>
        babysit(run, argument(commandArgs, 0), {
          ...values,
          now: new Date(clock.now()).toISOString(),
        }),
    ],
    sync: [
      1,
      (commandArgs) =>
        sync(run, root, argument(commandArgs, 0), (options) => open(run, options, write)),
    ],
    ready: [
      2,
      (commandArgs) => ready(run, root, argument(commandArgs, 0), argument(commandArgs, 1)),
    ],
    merge: [
      1,
      (commandArgs) =>
        merge(run, argument(commandArgs, 0), clock, waits('30m'), {
          owner: values.owner === true,
          after,
        }),
    ],
    revert: [1, (commandArgs) => revert(run, argument(commandArgs, 0))],
    ask: [0, () => ask(run, values.title, values['body-file'])],
  };
  const [command = '', ...rest] = positionals;
  const entry = Object.hasOwn(commands, command) ? commands[command] : undefined;
  if (!entry || entry[0] !== rest.length) {
    throw new Error(usage);
  }
  return await entry[1](rest);
}

if (import.meta.main) {
  try {
    process.exit(
      await runPr(process.argv.slice(2), runCommand, writeInRepo, realClock, shipFrom(root)),
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
